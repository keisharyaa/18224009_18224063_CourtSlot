import asyncio
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta,  timezone
from typing import Any
from urllib.parse import quote

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings
from .gateway import PartnerGateway, PartnerUnavailable, Payload


def _status(state: str, *, payloads: list[Payload] | None = None, code: str | None = None, message: str | None = None):
    payloads = payloads or []
    if state != "not_covered" and any(payload.stale for payload in payloads):
        state = "stale"
    elif state == "available":
        state = "ok"
    elif state not in {"not_covered", "stale"}:
        state = "unavailable"
    return {
        "status": state,
        "cached": any(payload.cached for payload in payloads),
        "stale": any(payload.stale for payload in payloads),
        "updated_at": max((payload.fetched_at for payload in payloads), default=None),
        "error_code": code,
        "message": message,
    }


async def _capture(gateway: PartnerGateway, source: str, path: str, params: dict[str, Any] | None = None):
    try:
        return await gateway.get_json(source, path, params), None
    except PartnerUnavailable as error:
        return None, error


async def _courtslot(gateway, facility_id, city, start, end):
    safe_facility_id = quote(facility_id, safe="") if facility_id else None
    requests = [_capture(gateway, "courtslot", "/api/public/facilities", {"city": city})]
    if safe_facility_id:
        requests.extend([
            _capture(gateway, "courtslot", f"/api/public/facilities/{safe_facility_id}"),
            _capture(gateway, "courtslot", f"/api/public/facilities/{safe_facility_id}/availability",
                     {"start": start.isoformat(), "end": end.isoformat()}),
        ])
    results = await asyncio.gather(*requests)
    catalog, catalog_error = results[0]
    detail, detail_error = results[1] if safe_facility_id else (None, None)
    available, availability_error = results[2] if safe_facility_id else (None, None)

    payloads = []
    failed = [error for error in (catalog_error, detail_error, availability_error) if error]
    if catalog and isinstance(catalog.data, dict) and isinstance(catalog.data.get("items"), list):
        items = catalog.data["items"]
        payloads.append(catalog)
    else:
        items = []
        if catalog:
            failed.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons katalog CourtSlot tidak valid."))
    selected = None
    if detail and isinstance(detail.data, dict):
        selected = detail.data
        payloads.append(detail)
    elif detail:
        failed.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons detail CourtSlot tidak valid."))
    availability_data = None
    if available and isinstance(available.data, dict) and isinstance(available.data.get("slots"), list):
        availability_data = available.data
        payloads.append(available)
    elif available:
        failed.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons availability CourtSlot tidak valid."))

    if failed:
        first = failed[0]
        status = _status("unavailable", payloads=payloads,
                         code=first.code, message=first.message)
    else:
        status = _status("available", payloads=payloads)
    return {
        "status": status,
        "facilities": {"items": items, "selected": selected},
        "availability": availability_data,
        "selected": selected,
    }


async def _localloop(gateway, event_location, city, start, end, event_id, overlap_only=False):
    # LocalLoop applies starts_from to the event start, so an event already in
    # progress would otherwise disappear from a reservation's overlap window.
    query = {"location": event_location or city, "starts_before": end.isoformat()}
    if gateway.settings.integration_mode == "mock":
        query["starts_from"] = start.isoformat()
    requests = [_capture(gateway, "localloop", "/api/public/events", query)]
    if event_id is not None:
        requests.append(_capture(gateway, "localloop", f"/api/public/events/{event_id}"))
    results = await asyncio.gather(*requests)
    listing, list_error = results[0]
    detail, detail_error = results[1] if event_id is not None else (None, None)
    payloads = []
    failed = [error for error in (list_error, detail_error) if error]
    if listing and isinstance(listing.data, dict) and isinstance(listing.data.get("items"), list):
        items = listing.data["items"]
        if gateway.settings.integration_mode == "real" and overlap_only:
            def overlaps(event):
                try:
                    event_start = datetime.fromisoformat(event["starts_at"].replace("Z", "+00:00"))
                    event_end = datetime.fromisoformat(event["ends_at"].replace("Z", "+00:00"))
                    return event_start.tzinfo is not None and event_end.tzinfo is not None and event_start < end and event_end > start
                except (AttributeError, KeyError, TypeError, ValueError):
                    return False
            items = [event for event in items if isinstance(event, dict) and overlaps(event)]
        payloads.append(listing)
    else:
        items = []
        if listing:
            failed.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons katalog LocalLoop tidak valid."))
    selected = None
    if detail and isinstance(detail.data, dict):
        selected = detail.data
        payloads.append(detail)
    elif detail:
        failed.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons detail LocalLoop tidak valid."))
    if failed:
        first = failed[0]
        status = _status("unavailable", payloads=payloads,
                         code=first.code, message=first.message)
    else:
        status = _status("available", payloads=payloads)
    return {"status": status, "events": {"items": items, "selected": selected}}


async def _aeriva(gateway, lat, lon, start, end, location_source):
    params = {"lat": lat, "lon": lon, "start": start.isoformat(), "end": end.isoformat()}
    assessment_result, recommendation_result = await asyncio.gather(
        _capture(gateway, "aeriva", "/api/v1/environment/assessment", params),
        _capture(gateway, "aeriva", "/api/v1/environment/recommendations", params),
    )
    assessment, assessment_error = assessment_result
    recommendations, recommendations_error = recommendation_result
    payloads = [payload for payload in (assessment, recommendations) if payload]
    failures = [error for error in (assessment_error, recommendations_error) if error]
    assessment_data = assessment.data if assessment and isinstance(assessment.data, dict) else None
    recommendation_data = recommendations.data if recommendations and isinstance(recommendations.data, dict) else None

    valid_assessment = (assessment_data is not None
                        and assessment_data.get("data_status") in {"available", "partial", "unavailable"}
                        and isinstance(assessment_data.get("periods"), list))
    valid_recommendations = (recommendation_data is not None
                             and recommendation_data.get("status") in {"available", "insufficient_data"})
    if (assessment and not valid_assessment) or (recommendations and not valid_recommendations):
        failures.append(PartnerUnavailable("INVALID_UPSTREAM_RESPONSE", "Respons AERIVA tidak memenuhi field kontrak wajib."))

    covered_periods = []
    if valid_assessment:
        for period in assessment_data["periods"]:
            try:
                period_start = datetime.fromisoformat(period["start"].replace("Z", "+00:00"))
                period_end = datetime.fromisoformat(period["end"].replace("Z", "+00:00"))
            except (KeyError, TypeError, ValueError):
                continue
            if period_start < end and period_end > start:
                covered_periods.append(period)

    environment = {"location": {"lat": lat, "lon": lon, "selected_from": location_source},
                   "assessment": assessment_data, "recommendations": recommendation_data}
    outside_forecast = bool(failures) and all(error.code == "OUT_OF_FORECAST_RANGE" for error in failures)
    no_assessment_data = valid_assessment and assessment_data.get("data_status") == "unavailable"
    if (valid_assessment and not no_assessment_data and not covered_periods) or outside_forecast:
        status = _status("not_covered", payloads=payloads, code="NOT_COVERED",
                         message="AERIVA tidak menyediakan prakiraan untuk rentang waktu ini; tidak ada peringatan atau rekomendasi ditampilkan.")
        environment = {"location": environment["location"], "assessment": None, "recommendations": None}
    elif no_assessment_data:
        status = _status("unavailable", payloads=payloads, code="NO_ASSESSMENT_DATA",
                         message="AERIVA tidak memiliki data lingkungan untuk periode ini; kondisi tidak dianggap aman.")
        environment = {"location": environment["location"], "assessment": None, "recommendations": None}
    elif failures:
        first = failures[0]
        status = _status("unavailable", payloads=payloads, code=first.code, message=first.message)
        if not valid_assessment:
            environment["assessment"] = None
        if not valid_recommendations:
            environment["recommendations"] = None
    else:
        status = _status("available", payloads=payloads)
        if assessment_data is not None:
            environment["assessment"] = {**assessment_data, "periods": covered_periods}
        if recommendation_data is not None and recommendation_data.get("status") != "available":
            environment["recommendations"] = {**recommendation_data, "recommended_period": None}
    return {"status": status, "environment": environment}


def _annotate_event_locations(events, facility):
    output = []
    for event in events:
        item = dict(event)
        item["location_context"] = "Kegiatan di kota ini pada tanggal tersebut"
        output.append(item)
    return output


def create_app(gateway_factory=None):
    factory = gateway_factory or (lambda: PartnerGateway(Settings.from_env()))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.gateway = factory()
        yield
        await app.state.gateway.close()

    app = FastAPI(
        title="CourtSlot Rencana Kunjungan API",
        version="0.1.0",
        description="Read-only aggregator for CourtSlot availability, AERIVA conditions, and LocalLoop public events. It never books or receives citizen identity.",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            origin.strip() for origin in os.getenv(
                "INTEGRATOR_CORS_ORIGINS",
                "http://localhost:8081,http://127.0.0.1:8081,http://localhost:19006,http://127.0.0.1:19006",
            ).split(",") if origin.strip()
        ],
        allow_methods=["GET"],
        allow_headers=["Accept", "Content-Type"],
    )

    @app.get("/api/health", tags=["system"])
    async def health():
        return {"status": "ok"}

    @app.get("/api/v1/visit-plan", tags=["visit planning"])
    async def visit_plan(
        start: datetime,
        end: datetime,
        facility_id: str | None = None,
        unit_id: str | None = None,
        city: str | None = Query(default=None, max_length=100),
        event_location: str | None = Query(default=None, max_length=100),
        event_id: int | None = Query(default=None, gt=0),
        lat: float | None = Query(default=None, ge=-90, le=90),
        lon: float | None = Query(default=None, ge=-180, le=180),
    ):
        if start.utcoffset() is None or end.utcoffset() is None or end <= start or end - start > timedelta(days=31):
            raise HTTPException(status_code=400, detail="start/end harus berzona dan membentuk rentang maksimal 31 hari.")
        if (lat is None) != (lon is None):
            raise HTTPException(status_code=400, detail="lat dan lon harus dikirim bersama.")

        gateway = app.state.gateway
        core, events = await asyncio.gather(
            _courtslot(gateway, facility_id, city, start, end),
            _localloop(gateway, event_location, city, start, end, event_id, overlap_only=True),
        )
        location_source = "user_confirmed"
        environment_location = (lat, lon) if lat is not None and lon is not None else None
        if environment_location is None and core["selected"]:
            location = core["selected"].get("location") if isinstance(core["selected"], dict) else None
            if isinstance(location, dict) and location.get("lat") is not None and location.get("lon") is not None:
                environment_location = (location["lat"], location["lon"])
                location_source = "selected_courtslot_facility"

        if environment_location is None:
            environment = {
                "status": _status("unavailable", code="LOCATION_REQUIRED", message="Pilih fasilitas atau konfirmasi koordinat untuk meminta assessment."),
                "environment": None,
            }
        else:
            environment = await _aeriva(gateway, *environment_location, start, end, location_source)

        if unit_id and core["availability"] is not None:
            core["availability"]["slots"] = [slot for slot in core["availability"]["slots"] if slot.get("unit_id") == unit_id]
        event_items = _annotate_event_locations(events["events"]["items"], core["selected"])
        selected_event = events["events"]["selected"]
        if selected_event:
            selected_event = _annotate_event_locations([selected_event], core["selected"])[0]

        return {
            "integration_mode": gateway.settings.integration_mode,
            "window": {
                "start": start.isoformat(),
                "end": end.isoformat(),
            },
            "sources": {
                "courtslot": core["status"],
                "aeriva": environment["status"],
                "localloop": events["status"],
            },
            "facilities": core["facilities"],
            "availability": core["availability"],
            "environment": environment["environment"],
            "events": {"items": event_items, "selected": selected_event},
        }

    @app.get("/api/v1/home", tags=["home"])
    async def home_summary():

        gateway = app.state.gateway

        city = os.getenv(
            "PILOT_CITY", "Bandung"
        ).strip() or "Bandung"

        lat = float(
            os.getenv("PILOT_LAT", "-6.9175")
        )

        lon = float(
            os.getenv("PILOT_LON", "107.6191")
        )

        now = datetime.now(timezone.utc)

        # AERIVA uses hourly forecast periods.
        start = now.replace(
            minute=0,
            second=0,
            microsecond=0,
        )

        end = start + timedelta(hours=2)

        # Home shows upcoming events only.
        events_end = now + timedelta(days=7)

        environment, events = await asyncio.gather(
            _aeriva(
                gateway,
                lat,
                lon,
                start,
                end,
                "pilot_city_reference",
            ),
            _localloop(
                gateway,
                city,
                city,
                now,
                events_end,
                None,
            ),
        )

        return {
            "integration_mode":
                gateway.settings.integration_mode,

            "city": city,

            "window": {
                "start": start.isoformat(),
                "end": end.isoformat(),
            },

            "sources": {
                "aeriva": environment["status"],
                "localloop": events["status"],
            },

            "environment":
                environment["environment"],

            "events":
                events["events"]["items"],
        }


    @app.get("/api/v1/events", tags=["events"])
    async def list_events(
        q: str | None = Query(
            default=None, max_length=100
        ),

        category: str | None = Query(
            default=None, max_length=64
        ),

        event_format: str | None = Query(
            default=None,
            pattern="^(in_person|online)$",
        ),

        location: str | None = Query(
            default=None, max_length=100
        ),

        starts_from: datetime | None = None,
        starts_before: datetime | None = None,
    ):

        gateway = app.state.gateway

        for value in (starts_from, starts_before):
            if value is not None and value.utcoffset() is None:
                raise HTTPException(
                    status_code=400,
                    detail="Parameter waktu harus berzona.",
                )

        if (
            starts_from is not None
            and starts_before is not None
            and starts_before <= starts_from
        ):
            raise HTTPException(
                status_code=400,
                detail="Rentang waktu event tidak valid.",
            )

        params = {
            "q": q,
            "category": category,
            "event_format": event_format,
            "location": location,
            "starts_from": (
                starts_from.isoformat()
                if starts_from else None
            ),
            "starts_before": (
                starts_before.isoformat()
                if starts_before else None
            ),
        }

        params = {
            key: value
            for key, value in params.items()
            if value is not None
        }

        payload, error = await _capture(
            gateway,
            "localloop",
            "/api/public/events",
            params,
        )

        items = []

        if error:
            source = _status(
                "unavailable",
                code=error.code,
                message=error.message,
            )

        elif (
            payload is not None
            and isinstance(payload.data, dict)
            and isinstance(
                payload.data.get("items"), list
            )
            and all(
                isinstance(item, dict)
                and type(item.get("id")) is int
                and isinstance(item.get("title"), str)
                for item in payload.data["items"]
            )
        ):
            items = payload.data["items"]

            source = _status(
                "available",
                payloads=[payload],
            )

        else:
            source = _status(
                "unavailable",
                code="INVALID_UPSTREAM_RESPONSE",
                message=(
                    "Respons katalog LocalLoop "
                    "tidak memenuhi kontrak."
                ),
            )

        return {
            "integration_mode":
                gateway.settings.integration_mode,

            "source": source,

            "items": items,
        }


    @app.get(
        "/api/v1/events/{event_id}",
        tags=["events"],
    )
    async def event_detail(event_id: int):

        if event_id < 1:
            raise HTTPException(
                status_code=400,
                detail="Event ID tidak valid.",
            )

        gateway = app.state.gateway

        payload, error = await _capture(
            gateway,
            "localloop",
            f"/api/public/events/{event_id}",
        )

        event = None

        if error:
            if error.code == "NOT_FOUND":
                raise HTTPException(
                    status_code=404,
                    detail="Event tidak ditemukan.",
                )

            source = _status(
                "unavailable",
                code=error.code,
                message=error.message,
            )

        elif (
            payload is not None
            and isinstance(payload.data, dict)
            and payload.data.get("id") == event_id
            and isinstance(
                payload.data.get("title"), str
            )
        ):
            event = payload.data

            source = _status(
                "available",
                payloads=[payload],
            )

        else:
            source = _status(
                "unavailable",
                code="INVALID_UPSTREAM_RESPONSE",
                message=(
                    "Respons detail LocalLoop "
                    "tidak memenuhi kontrak."
                ),
            )

        return {
            "integration_mode":
                gateway.settings.integration_mode,

            "source": source,

            "event": event,
        }
    
    return app

app = create_app()
