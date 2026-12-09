import asyncio
import time
from datetime import datetime

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.gateway import PartnerGateway, Payload
from app.main import create_app, _localloop


def test_real_visit_plan_keeps_events_started_before_reservation_window():
    window_start = datetime.fromisoformat("2026-12-12T07:00:00+07:00")
    window_end = datetime.fromisoformat("2026-12-12T08:00:00+07:00")

    def partner(request):
        assert request.url.params.get("starts_from") is None
        assert request.url.params.get("starts_before") == window_end.isoformat()
        return httpx.Response(200, json={"items": [
            {"id": 16, "title": "Acara beririsan", "starts_at": "2026-12-11T23:00:00Z", "ends_at": "2026-12-12T03:00:00Z", "location": "Lokasi dari LocalLoop"},
            {"id": 17, "title": "Acara sebelumnya", "starts_at": "2026-12-11T20:00:00Z", "ends_at": "2026-12-11T22:00:00Z", "location": "Lokasi lain"},
        ]})

    async def check():
        config = settings()
        gateway = PartnerGateway(config, transport=httpx.MockTransport(partner))
        try:
            result = await _localloop(gateway, None, None, window_start, window_end, None, overlap_only=True)
            assert [event["id"] for event in result["events"]["items"]] == [16]
        finally:
            await gateway.close()

    asyncio.run(check())


WINDOW = {
    "start": "2026-12-05T07:00:00+07:00",
    "end": "2026-12-05T09:00:00+07:00",
}
FACILITY = {
    "id": "fac-demo-field",
    "name": "Lapangan Demo",
    "type": "sports_field",
    "address": "Alamat contoh",
    "location": {"lat": -6.9, "lon": 107.6},
    "status": "open",
    "detail_url": None,
    "updated_at": "2026-12-04T18:00:00+07:00",
}
EVENT = {
    "id": 7,
    "title": "Kegiatan Komunitas",
    "capacity": 40,
    "waitlist_enabled": False,
    "status": "published",
    "category": "Community",
    "description": "Kegiatan publik contoh",
    "event_format": "in_person",
    "starts_at": WINDOW["start"],
    "ends_at": WINDOW["end"],
    "location": "Bandung, West Java",
}


def settings():
    return Settings(
        courtslot_base_url="https://courtslot.mock",
        courtslot_api_key="mock-courtslot-key",
        aeriva_base_url="https://aeriva.mock",
        aeriva_api_key="mock-aeriva-key",
        localloop_base_url="https://localloop.mock",
        localloop_api_key="mock-localloop-key",
        request_timeout_seconds=1,
        cache_ttl_seconds=300,
    )


def request_url(path: str, **extra):
    from urllib.parse import urlencode
    return f"/api/v1/visit-plan?{urlencode({**WINDOW, **extra})}" if path == "plan" else path


def test_visit_plan_aggregates_partner_data_and_confirms_coordinates():
    calls = []

    def partner(request):
        calls.append(request)
        host = request.url.host
        if host == "courtslot.mock":
            assert request.headers["X-API-Key"] == "mock-courtslot-key"
            if request.url.path == "/api/public/facilities":
                return httpx.Response(200, json={"items": [FACILITY], "next_cursor": None})
            if request.url.path == "/api/public/facilities/fac-demo-field":
                return httpx.Response(200, json=FACILITY)
            if request.url.path.endswith("/availability"):
                return httpx.Response(200, json={"facility_id": FACILITY["id"], "slots": [
                    {"unit_id": "unit-demo", "start": WINDOW["start"], "end": "2026-12-05T08:00:00+07:00", "status": "available", "remaining_capacity": 2},
                ], "updated_at": FACILITY["updated_at"]})
        if host == "localloop.mock":
            assert request.headers["X-API-Key"] == "mock-localloop-key"
            if request.url.path == "/api/public/events":
                return httpx.Response(200, json={"items": [EVENT]})
            if request.url.path == "/api/public/events/7":
                return httpx.Response(200, json=EVENT)
        if host == "aeriva.mock":
            assert request.headers["X-API-Key"] == "mock-aeriva-key"
            if request.url.path.endswith("/assessment"):
                return httpx.Response(200, json={"data_status": "partial", "periods": [{"start": WINDOW["start"], "end": WINDOW["end"], "assessment_status": "insufficient_data", "caution_level": None, "indicators": []}]})
            if request.url.path.endswith("/recommendations"):
                return httpx.Response(200, json={"status": "insufficient_data", "recommended_period": None})
        return httpx.Response(404, json={"error": "unexpected mock request"})

    transport = httpx.MockTransport(partner)
    app = create_app(lambda: PartnerGateway(settings(), transport=transport))
    with TestClient(app) as client:
        response = client.get(request_url("plan", facility_id="fac-demo-field", event_id=7, lat=-6.91, lon=107.61))
    assert response.status_code == 200
    body = response.json()
    assert body["sources"]["courtslot"]["status"] == "ok"
    assert body["sources"]["localloop"]["status"] == "ok"
    assert body["sources"]["aeriva"]["status"] == "ok"
    assert body["availability"]["slots"][0]["remaining_capacity"] == 2
    assert body["events"]["items"][0]["location"] == "Bandung, West Java"
    assert body["events"]["selected"]["id"] == 7
    assert body["environment"]["location"]["selected_from"] == "user_confirmed"
    assert len([call for call in calls if call.url.host == "aeriva.mock"]) == 2
    assert all("authorization" not in call.headers for call in calls)


def test_partner_failure_is_partial_and_does_not_hide_booking_availability():
    def partner(request):
        if request.url.host == "aeriva.mock":
            return httpx.Response(503, json={"error": "offline"})
        if request.url.host == "courtslot.mock" and request.url.path == "/api/public/facilities":
            return httpx.Response(200, json={"items": [FACILITY], "next_cursor": None})
        if request.url.host == "courtslot.mock" and request.url.path.endswith("/availability"):
            return httpx.Response(200, json={"facility_id": FACILITY["id"], "slots": [], "updated_at": FACILITY["updated_at"]})
        if request.url.host == "localloop.mock":
            return httpx.Response(200, json={"items": [EVENT]})
        return httpx.Response(200, json=FACILITY)

    app = create_app(lambda: PartnerGateway(settings(), transport=httpx.MockTransport(partner)))
    with TestClient(app) as client:
        response = client.get(request_url("plan", facility_id="fac-demo-field", lat=-6.91, lon=107.61))
    assert response.status_code == 200
    body = response.json()
    assert body["sources"]["aeriva"]["status"] == "unavailable"
    assert body["sources"]["courtslot"]["status"] == "ok"
    assert body["availability"] is not None
    assert body["events"]["items"][0]["id"] == 7
    assert body["environment"]["assessment"] is None


def test_event_text_never_generates_coordinates_or_claims_proximity():
    requests = []

    def partner(request):
        requests.append(request)
        if request.url.host == "localloop.mock":
            return httpx.Response(200, json={"items": [EVENT]})
        if request.url.host == "courtslot.mock":
            return httpx.Response(200, json={"items": [FACILITY], "next_cursor": None})
        raise AssertionError("AERIVA must not be called without confirmed coordinates")

    app = create_app(lambda: PartnerGateway(settings(), transport=httpx.MockTransport(partner)))
    with TestClient(app) as client:
        response = client.get(request_url("plan", event_location="Bandung"))
    body = response.json()
    assert response.status_code == 200
    assert body["sources"]["aeriva"]["status"] == "unavailable"
    assert body["environment"] is None
    assert body["sources"]["aeriva"]["message"]
    assert body["events"]["items"][0]["location"] == "Bandung, West Java"
    assert not any(request.url.host == "aeriva.mock" for request in requests)


def test_get_retries_once_then_uses_short_lived_cache():
    attempts = 0

    def partner(_request):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(503)
        return httpx.Response(200, json={"items": []})

    async def run():
        gateway = PartnerGateway(settings(), transport=httpx.MockTransport(partner))
        try:
            first = await gateway.get_json("courtslot", "/api/public/facilities")
            second = await gateway.get_json("courtslot", "/api/public/facilities")
            return first, second
        finally:
            await gateway.close()

    first, second = asyncio.run(run())
    assert attempts == 2
    assert first.data == second.data == {"items": []}
    assert second.cached is True


def test_stale_cache_is_returned_with_explicit_stale_marker():
    attempts = 0

    def partner(_request):
        nonlocal attempts
        attempts += 1
        return httpx.Response(503)

    async def run():
        gateway = PartnerGateway(settings(), transport=httpx.MockTransport(partner))
        key = ("courtslot", "https://courtslot.mock/api/public/facilities", ())
        gateway._cache[key] = (time.monotonic() - 1, Payload({"items": [FACILITY]}, "2026-12-04T18:00:00+00:00"))
        try:
            return await gateway.get_json("courtslot", "/api/public/facilities")
        finally:
            await gateway.close()

    payload = asyncio.run(run())
    assert attempts == 2
    assert payload.data == {"items": [FACILITY]}
    assert payload.cached is True and payload.stale is True
