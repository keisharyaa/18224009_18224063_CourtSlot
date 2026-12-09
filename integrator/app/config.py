from dataclasses import dataclass
import os


def _number(name: str, default: float, minimum: float, maximum: float) -> float:
    try:
        value = float(os.getenv(name, default))
    except (TypeError, ValueError):
        return default
    return min(maximum, max(minimum, value))


@dataclass(frozen=True)
class Settings:
    courtslot_base_url: str
    courtslot_api_key: str
    aeriva_base_url: str
    aeriva_api_key: str
    localloop_base_url: str
    localloop_api_key: str
    integration_mode: str = "real"
    request_timeout_seconds: float = 10.0
    cache_ttl_seconds: float = 300.0

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            courtslot_base_url=(os.getenv("COURTSLOT_PARTNER_BASE_URL", "").strip() or os.getenv("COURTSLOT_BASE_URL", "").strip() or "https://courtslot.stei.fun").rstrip("/"),
            courtslot_api_key=os.getenv("COURTSLOT_PARTNER_API_KEY", os.getenv("COURTSLOT_API_KEY", "")).strip(),
            aeriva_base_url=(os.getenv("AERIVA_BASE_URL", "").strip() or "https://apayapapaya.stei.site").rstrip("/"),
            aeriva_api_key=os.getenv("AERIVA_API_KEY", "").strip(),
            localloop_base_url=(os.getenv("LOCALLOOP_BASE_URL", "").strip() or "https://localloop.stei.fun").rstrip("/"),
            localloop_api_key=os.getenv("LOCALLOOP_API_KEY", "").strip(),
            integration_mode=os.getenv("INTEGRATION_MODE", "mock").strip().lower()
                if os.getenv("INTEGRATION_MODE", "mock").strip().lower() in {"mock", "real"} else "mock",
            request_timeout_seconds=_number("INTEGRATOR_REQUEST_TIMEOUT_SECONDS", 10.0, 0.1, 10.0),
            cache_ttl_seconds=_number("INTEGRATOR_CACHE_TTL_SECONDS", 300.0, 0.0, 300.0),
        )
