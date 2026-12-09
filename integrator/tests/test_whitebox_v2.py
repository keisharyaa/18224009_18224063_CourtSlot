
import asyncio

import httpx
import pytest

from app.config import Settings
from app.gateway import (
    PartnerGateway,
    PartnerUnavailable,
)
from app.main import create_app


# ============================================================
# TEST HELPERS
# ============================================================

def settings(mode="real", ttl=60):
    return Settings(
        "https://core.test",
        "core-key",
        "https://aeriva.test",
        "a-key",
        "https://events.test",
        "l-key",
        integration_mode=mode,
        request_timeout_seconds=1,
        cache_ttl_seconds=ttl,
    )


def execute(handler, operation, config=None):
    async def run():
        gateway = PartnerGateway(
            config or settings(),
            transport=httpx.MockTransport(handler),
        )

        try:
            return await operation(gateway)
        finally:
            await gateway.close()

    return asyncio.run(run())


# ============================================================
# 1. CACHE CONTROL
# ============================================================

@pytest.mark.parametrize(
    "headers, expected",
    [
        ({"Cache-Control": "no-store"}, 0),
        ({"Cache-Control": "no-cache"}, 0),
        (
            {
                "Cache-Control": "max-age=20",
                "Age": "5",
            },
            15,
        ),
        ({"Cache-Control": "max-age=999"}, 60),
        ({"Cache-Control": "max-age=bad"}, 60),
        ({"Age": "999"}, 0),
    ],
)
def test_cache_ttl_branches(headers, expected):
    async def operation(g):
        response = httpx.Response(
            200, headers=headers
        )

        assert g._cache_ttl(response) == expected

    execute(
        lambda _: httpx.Response(200),
        operation,
    )


def test_no_store_bypasses_cache():
    calls = []

    def handler(req):
        calls.append(req)

        assert req.headers["X-API-Key"] == "a-key"

        return httpx.Response(
            200,
            json={"value": len(calls)},
            headers={"Cache-Control": "no-store"},
        )

    async def operation(g):
        a = await g.get_json("aeriva", "/test")
        b = await g.get_json("aeriva", "/test")

        assert a.data == {"value": 1}
        assert b.data == {"value": 2}

        assert not a.cached
        assert not b.cached

    execute(handler, operation)

    assert len(calls) == 2


# ============================================================
# 2. RATE LIMIT AND RETRY
# ============================================================

def test_retry_after_rate_limit():
    calls = []

    def handler(req):
        calls.append(req)

        if len(calls) == 1:
            return httpx.Response(
                429,
                headers={"Retry-After": "0"},
            )

        return httpx.Response(
            200,
            json={"ok": True},
        )

    async def operation(g):
        payload = await g.get_json(
            "aeriva", "/test"
        )

        assert payload.data == {"ok": True}

    execute(handler, operation)

    # Initial request and one retry.
    assert len(calls) == 2


# ============================================================
# 3. UPSTREAM ERROR HANDLING
# ============================================================

@pytest.mark.parametrize(
    "case, code, count",
    [
        ("timeout", "UPSTREAM_TIMEOUT", 2),
        ("bad_json", "INVALID_UPSTREAM_RESPONSE", 1),
        ("http_401", "UPSTREAM_ERROR", 1),
    ],
)
def test_upstream_error_branches(
    case, code, count
):
    calls = []

    def handler(req):
        calls.append(req)

        if case == "timeout":
            raise httpx.ReadTimeout(
                "simulated",
                request=req,
            )

        if case == "bad_json":
            return httpx.Response(
                200,
                text="not-json",
            )

        return httpx.Response(401)

    async def operation(g):
        with pytest.raises(PartnerUnavailable) as e:
            await g.get_json(
                "aeriva", "/test"
            )

        assert e.value.code == code

    execute(handler, operation)

    assert len(calls) == count


def test_missing_credentials_never_calls_network():
    config = Settings(
        "",
        "",
        "",
        "",
        "",
        "",
        integration_mode="real",
    )

    def handler(_):
        pytest.fail(
            "Network must not be called"
        )

    async def operation(g):
        with pytest.raises(PartnerUnavailable) as e:
            await g.get_json(
                "aeriva", "/test"
            )

        assert e.value.code == "NOT_CONFIGURED"

    execute(handler, operation, config)


# ============================================================
# 4. MOBILE API CONTRACT VERIFICATION
# ============================================================

@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/home",
        "/api/v1/events",
        "/api/v1/events/{event_id}",
    ],
)
def test_mobile_routes_contract(path):
    app = create_app(
        lambda: PartnerGateway(
            settings("mock")
        )
    )

    paths = app.openapi()["paths"]

    assert (
        path in paths
        and "get" in paths[path]
    ), f"Missing mobile contract: GET {path}"


# ============================================================
# 5. INTEGRATOR MOBILE RESPONSE CONTRACT
# ============================================================

from fastapi.testclient import TestClient


def test_home_summary_response():

    app = create_app(
        lambda: PartnerGateway(settings("mock"))
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/home")

        assert r.status_code == 200, r.text

        data = r.json()

        assert data["integration_mode"] == "mock"
        assert data["city"]
        assert "start" in data["window"]
        assert "end" in data["window"]

        assert data["sources"]["aeriva"]["status"] == "ok"
        assert data["sources"]["localloop"]["status"] == "ok"

        assert isinstance(data["environment"], dict)
        assert isinstance(data["events"], list)

        assert (
            data["environment"]["location"]["selected_from"]
            == "pilot_city_reference"
        )

        assert (
            data["environment"]["assessment"]["data_status"]
            == "partial"
        )


def test_event_catalog_response():

    app = create_app(
        lambda: PartnerGateway(settings("mock"))
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events")

        assert r.status_code == 200, r.text

        data = r.json()

        assert data["integration_mode"] == "mock"
        assert data["source"]["status"] == "ok"
        assert isinstance(data["items"], list)

        assert len(data["items"]) > 0

        event = data["items"][0]

        assert event["id"] == 7001
        assert event["status"] == "published"
        assert event["title"]


def test_event_detail_response():

    app = create_app(
        lambda: PartnerGateway(settings("mock"))
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events/7001")

        assert r.status_code == 200, r.text

        data = r.json()

        assert data["integration_mode"] == "mock"
        assert data["source"]["status"] == "ok"

        assert data["event"]["id"] == 7001
        assert data["event"]["title"]


def test_missing_event_returns_404():

    app = create_app(
        lambda: PartnerGateway(settings("mock"))
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events/999999")

        assert r.status_code == 404


def test_invalid_event_id():

    app = create_app(
        lambda: PartnerGateway(settings("mock"))
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events/0")

        assert r.status_code == 400


def test_empty_event_catalog_is_not_service_failure():

    def handler(request):
        return httpx.Response(
            200,
            json={"items": []},
        )

    app = create_app(
        lambda: PartnerGateway(
            settings("real"),
            transport=httpx.MockTransport(handler),
        )
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events")

        assert r.status_code == 200

        data = r.json()

        assert data["integration_mode"] == "real"
        assert data["source"]["status"] == "ok"
        assert data["items"] == []


def test_event_catalog_forwards_partner_filters():

    calls = []

    def handler(request):

        calls.append(request)

        assert request.url.path == "/api/public/events"

        assert request.headers["X-API-Key"] == "l-key"

        assert request.url.params["category"] == "Workshop"
        assert request.url.params["location"] == "Bandung"

        return httpx.Response(
            200,
            json={"items": []},
        )

    app = create_app(
        lambda: PartnerGateway(
            settings("real"),
            transport=httpx.MockTransport(handler),
        )
    )

    with TestClient(app) as client:

        r = client.get(
            "/api/v1/events",
            params={
                "category": "Workshop",
                "location": "Bandung",
            },
        )

        assert r.status_code == 200
        assert r.json()["source"]["status"] == "ok"

    assert len(calls) == 1


def test_malformed_event_catalog():

    def handler(request):
        return httpx.Response(
            200,
            json={"unexpected": "invalid"},
        )

    app = create_app(
        lambda: PartnerGateway(
            settings("real"),
            transport=httpx.MockTransport(handler),
        )
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/events")

        assert r.status_code == 200

        data = r.json()

        assert data["source"]["status"] == "unavailable"

        assert (
            data["source"]["error_code"]
            == "INVALID_UPSTREAM_RESPONSE"
        )

        assert data["items"] == []


def test_home_preserves_events_when_aeriva_unavailable():

    def handler(request):

        if request.url.host == "aeriva.test":
            return httpx.Response(
                503,
                json={
                    "error": {
                        "code": "SOURCE_UNAVAILABLE"
                    }
                },
            )

        if request.url.host == "events.test":
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": 1,
                            "title": "Community Event",
                            "status": "published",
                        }
                    ]
                },
            )

        pytest.fail("Unexpected partner request")

    app = create_app(
        lambda: PartnerGateway(
            settings("real"),
            transport=httpx.MockTransport(handler),
        )
    )

    with TestClient(app) as client:

        r = client.get("/api/v1/home")

        assert r.status_code == 200

        data = r.json()

        assert (
            data["sources"]["aeriva"]["status"]
            == "unavailable"
        )

        assert (
            data["sources"]["localloop"]["status"]
            == "ok"
        )

        assert len(data["events"]) == 1

        assert data["events"][0]["id"] == 1

