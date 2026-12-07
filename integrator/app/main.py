import asyncio
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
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


async def _localloop(gateway, event_location, city, start, end, event_id):
    requests = [_capture(gateway, "localloop", "/api/public/events",
                         {"location": event_location or city, "starts_from": start.isoformat(), "starts_before": end.isoformat()})]
    if event_id is not None:
        requests.append(_capture(gateway, "localloop", f"/api/public/events/{event_id}"))
    results = await asyncio.gather(*requests)
    listing, list_error = results[0]
    detail, detail_error = results[1] if event_id is not None else (None, None)
    payloads = []
    failed = [error for error in (list_error, detail_error) if error]
    if listing and isinstance(listing.data, dict) and isinstance(listing.data.get("items"), list):
        items = listing.data["items"]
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
    if not isinstance(facility, dict) or not facility.get("name"):
        return events
    import re
    normalized_name = re.sub(r"[^a-z0-9]", "", facility["name"].casefold())
    output = []
    for event in events:
        item = dict(event)
        location = item.get("location")
        normalized_location = re.sub(r"[^a-z0-9]", "", location.casefold()) if isinstance(location, str) else ""
        if normalized_name and normalized_name in normalized_location:
            item["facility_match"] = {"facility_id": facility["id"], "label": "lokasi tertulis menyebut fasilitas ini"}
        else:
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
            _localloop(gateway, event_location, city, start, end, event_id),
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
            "window": {"start": start.isoformat(), "end": end.isoformat()},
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

    return app


app = create_app()
