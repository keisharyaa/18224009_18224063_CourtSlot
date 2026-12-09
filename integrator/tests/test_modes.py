import asyncio
from datetime import datetime

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.gateway import PartnerGateway
from app.main import _aeriva, create_app


def test_explicit_mock_mode_needs_no_partner_credentials():
    config = Settings(
        courtslot_base_url="", courtslot_api_key="", aeriva_base_url="", aeriva_api_key="",
        localloop_base_url="", localloop_api_key="", integration_mode="mock",
        request_timeout_seconds=1, cache_ttl_seconds=30,
    )
    app = create_app(lambda: PartnerGateway(config))
    with TestClient(app) as client:
        result = client.get("/api/v1/visit-plan", params={
            "start": "2026-12-05T07:00:00+07:00", "end": "2026-12-05T08:00:00+07:00",
            "city": "Bandung", "facility_id": "fac-bandung-mock-park", "lat": -6.9175, "lon": 107.6191,
        })
    assert result.status_code == 200
    body = result.json()
    assert body["sources"]["courtslot"]["status"] == "ok"
    assert body["sources"]["aeriva"]["status"] == "ok"
    assert body["sources"]["localloop"]["status"] == "ok"
    assert body["environment"]["assessment"]["periods"][0]["caution_level"] is None
    assert body["events"]["items"][0]["location_context"] == "Kegiatan di kota ini pada tanggal tersebut"


def test_aeriva_outside_coverage_returns_no_warning_or_recommendation():
    def response(request):
        if request.url.path.endswith("/assessment"):
            return httpx.Response(200, json={"data_status": "available", "periods": [{
                "start": "2030-01-01T00:00:00+07:00", "end": "2030-01-01T01:00:00+07:00",
                "assessment_status": "available", "caution_level": "good", "indicators": [],
            }]})
        return httpx.Response(200, json={"status": "available", "recommended_period": {
            "start": "2030-01-01T00:00:00+07:00", "end": "2030-01-01T01:00:00+07:00", "caution_level": "good",
        }})

    config = Settings("https://courtslot.mock", "key-c", "https://aeriva.mock", "key-a",
                      "https://localloop.mock", "key-l", request_timeout_seconds=1)

    async def run():
        gateway = PartnerGateway(config, transport=httpx.MockTransport(response))
        try:
            return await _aeriva(gateway, -6.9, 107.6,
                                 datetime.fromisoformat("2026-12-05T07:00:00+07:00"),
                                 datetime.fromisoformat("2026-12-05T08:00:00+07:00"), "selected_courtslot_facility")
        finally:
            await gateway.close()

    result = asyncio.run(run())
    assert result["status"]["status"] == "not_covered"
    assert result["environment"]["assessment"] is None
    assert result["environment"]["recommendations"] is None


def test_all_sources_unavailable_still_returns_http_200():
    config = Settings("https://courtslot.mock", "key-c", "https://aeriva.mock", "key-a",
                      "https://localloop.mock", "key-l", request_timeout_seconds=1)
    app = create_app(lambda: PartnerGateway(config, transport=httpx.MockTransport(lambda _: httpx.Response(503))))
    with TestClient(app) as client:
        response = client.get("/api/v1/visit-plan", params={
            "start": "2026-12-05T07:00:00+07:00", "end": "2026-12-05T08:00:00+07:00",
            "facility_id": "fac-bandung-mock-park", "lat": -6.9, "lon": 107.6,
        })
    assert response.status_code == 200
    assert {source["status"] for source in response.json()["sources"].values()} == {"unavailable"}


def test_real_mode_uses_contract_target_bases_when_urls_are_not_overridden(monkeypatch):
    from app.config import Settings

    for name in (
        "COURTSLOT_PARTNER_BASE_URL", "COURTSLOT_BASE_URL", "COURTSLOT_PARTNER_API_KEY",
        "AERIVA_BASE_URL", "AERIVA_API_KEY", "LOCALLOOP_BASE_URL", "LOCALLOOP_API_KEY",
    ):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("INTEGRATION_MODE", "real")
    config = Settings.from_env()
    assert config.integration_mode == "real"
    assert config.courtslot_base_url == "https://courtslot.stei.fun"
    assert config.aeriva_base_url == "https://apayapapaya.stei.site"
    assert config.localloop_base_url == "https://localloop.stei.fun"


def test_aeriva_forecast_range_error_maps_to_not_covered():
    config = Settings("https://courtslot.mock", "key-c", "https://aeriva.mock", "key-a",
                      "https://localloop.mock", "key-l", request_timeout_seconds=1)

    def partner(request):
        if request.url.host == "aeriva.mock":
            return httpx.Response(422, json={"error": {
                "code": "OUT_OF_FORECAST_RANGE", "message": "Forecast range is not covered.",
            }})
        return httpx.Response(200, json={"items": []})

    app = create_app(lambda: PartnerGateway(config, transport=httpx.MockTransport(partner)))
    with TestClient(app) as client:
        response = client.get("/api/v1/visit-plan", params={
            "start": "2030-01-05T07:00:00+07:00", "end": "2030-01-05T08:00:00+07:00",
            "lat": -6.9, "lon": 107.6,
        })
    assert response.status_code == 200
    body = response.json()
    assert body["sources"]["aeriva"]["status"] == "not_covered"
    assert body["environment"]["assessment"] is None
    assert body["environment"]["recommendations"] is None


def test_localloop_uses_selected_city_as_textual_location_filter():
    config = Settings("https://courtslot.mock", "key-c", "https://aeriva.mock", "key-a",
                      "https://localloop.mock", "key-l", request_timeout_seconds=1)
    locations = []

    def partner(request):
        if request.url.host == "localloop.mock":
            locations.append(request.url.params.get("location"))
            return httpx.Response(200, json={"items": []})
        return httpx.Response(200, json={"items": [], "next_cursor": None})

    app = create_app(lambda: PartnerGateway(config, transport=httpx.MockTransport(partner)))
    with TestClient(app) as client:
        response = client.get("/api/v1/visit-plan", params={
            "start": "2026-12-05T07:00:00+07:00", "end": "2026-12-05T08:00:00+07:00", "city": "Bandung",
        })
    assert response.status_code == 200
    assert locations == ["Bandung"]
