import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import time
from typing import Any

import httpx

from .config import Settings
from .fixtures import mock_response

logger = logging.getLogger("courtslot.integrator")


@dataclass
class Payload:
    data: Any
    fetched_at: str
    cached: bool = False
    stale: bool = False


class PartnerUnavailable(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message


class PartnerGateway:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None):
        self.settings = settings
        if transport is None and settings.integration_mode == "mock":
            transport = httpx.MockTransport(self._mock_request)
        self._client = httpx.AsyncClient(transport=transport, timeout=settings.request_timeout_seconds)
        self._cache: dict[tuple, tuple[float, Payload]] = {}

    @staticmethod
    def _mock_request(request: httpx.Request) -> httpx.Response:
        payload = mock_response(request)
        if payload is None:
            return httpx.Response(404, json={"error": {"code": "NOT_FOUND", "message": "Fixture tidak tersedia."}})
        return httpx.Response(200, json=payload, headers={"Cache-Control": "max-age=60"})

    async def close(self):
        await self._client.aclose()

    def _cache_ttl(self, response: httpx.Response) -> float:
        ttl = self.settings.cache_ttl_seconds
        cache_control = response.headers.get("Cache-Control", "").lower()
        directives = [part.strip() for part in cache_control.split(",")]
        if "no-store" in directives or "no-cache" in directives:
            return 0.0
        for directive in directives:
            if directive.startswith("max-age="):
                try:
                    ttl = min(ttl, max(0.0, float(directive.split("=", 1)[1])))
                except ValueError:
                    pass
        expires = response.headers.get("Expires")
        if expires:
            try:
                expiry = parsedate_to_datetime(expires)
                if expiry.tzinfo is None:
                    expiry = expiry.replace(tzinfo=timezone.utc)
                ttl = min(ttl, max(0.0, (expiry - datetime.now(timezone.utc)).total_seconds()))
            except (TypeError, ValueError, OverflowError):
                pass
        age = response.headers.get("Age")
        if age:
            try:
                ttl = min(ttl, max(0.0, ttl - float(age)))
            except ValueError:
                pass
        return ttl

    def _source_config(self, source: str) -> tuple[str, str]:
        if self.settings.integration_mode == "mock":
            return f"https://{source}.mock", f"mock-{source}-key"
        if source == "courtslot":
            return self.settings.courtslot_base_url, self.settings.courtslot_api_key
        if source == "aeriva":
            return self.settings.aeriva_base_url, self.settings.aeriva_api_key
        return self.settings.localloop_base_url, self.settings.localloop_api_key

    async def get_json(self, source: str, path: str, params: dict[str, Any] | None = None) -> Payload:
        base_url, api_key = self._source_config(source)
        if not base_url or not api_key:
            logger.info("partner source=%s status=unavailable duration_ms=0", source)
            raise PartnerUnavailable("NOT_CONFIGURED", f"{source} belum dikonfigurasi.")

        url = f"{base_url}/{path.lstrip('/')}"
        request_params = {key: value for key, value in (params or {}).items() if value is not None}
        normalized_params = tuple(sorted((key, str(value)) for key, value in request_params.items()))
        cache_key = (source, url, normalized_params)
        cached = self._cache.get(cache_key)
        now = time.monotonic()
        if cached and cached[0] > now:
            value = cached[1]
            logger.info("partner source=%s status=cache duration_ms=0", source)
            return Payload(value.data, value.fetched_at, cached=True)

        headers = {"X-API-Key": api_key, "Accept": "application/json"}
        started = time.monotonic()
        last_code = "UPSTREAM_UNAVAILABLE"
        last_message = f"Sumber {source} tidak tersedia."
        for attempt in range(2):
            remaining = self.settings.request_timeout_seconds - (time.monotonic() - started)
            if remaining <= 0:
                break
            try:
                response = await asyncio.wait_for(
                    self._client.get(url, params=request_params, headers=headers, timeout=remaining),
                    timeout=remaining,
                )
                if response.status_code == 429 and attempt == 0:
                    retry_after = response.headers.get("Retry-After", "")
                    try:
                        delay = max(0.0, float(retry_after))
                    except ValueError:
                        delay = remaining
                    if delay < self.settings.request_timeout_seconds - (time.monotonic() - started):
                        await asyncio.sleep(delay)
                        continue
                if response.status_code in {502, 503, 504} and attempt == 0:
                    continue
                if response.status_code == 422:
                    try:
                        error_body = response.json()
                    except ValueError:
                        error_body = {}
                    nested = error_body.get("error", error_body) if isinstance(error_body, dict) else {}
                    upstream_code = nested.get("code") if isinstance(nested, dict) else None
                    if upstream_code == "OUT_OF_FORECAST_RANGE":
                        last_code = upstream_code
                        last_message = nested.get("message") or "Prakiraan tidak mencakup rentang waktu ini."
                        break
                    
                # A missing event is different from
                # an unavailable partner service.
                if (
                    source == "localloop"
                    and path.startswith("/api/public/events/")
                    and response.status_code == 404
                ):
                    self._cache.pop(cache_key, None)

                    raise PartnerUnavailable(
                        "NOT_FOUND",
                        "Event LocalLoop tidak ditemukan.",
                    )

                response.raise_for_status()
                data = response.json()
                payload = Payload(data, datetime.now(timezone.utc).isoformat(timespec="seconds"))
                ttl = self._cache_ttl(response)
                if ttl > 0:
                    self._cache[cache_key] = (time.monotonic() + ttl, payload)
                else:
                    self._cache.pop(cache_key, None)
                logger.info("partner source=%s status=ok duration_ms=%d", source, round((time.monotonic() - started) * 1000))
                return payload
            except (httpx.TimeoutException, httpx.TransportError, asyncio.TimeoutError):
                last_code = "UPSTREAM_TIMEOUT"
                last_message = f"Sumber {source} melewati batas waktu."
            except httpx.HTTPStatusError as exc:
                last_code = "UPSTREAM_ERROR"
                last_message = f"Sumber {source} mengembalikan HTTP {exc.response.status_code}."
                break
            except (ValueError, TypeError):
                last_code = "INVALID_UPSTREAM_RESPONSE"
                last_message = f"Respons {source} tidak dapat dibaca."
                break

        if cached:
            value = cached[1]
            logger.info("partner source=%s status=stale duration_ms=%d", source, round((time.monotonic() - started) * 1000))
            return Payload(value.data, value.fetched_at, cached=True, stale=True)
        logger.info("partner source=%s status=unavailable duration_ms=%d", source, round((time.monotonic() - started) * 1000))
        raise PartnerUnavailable(last_code, last_message)
