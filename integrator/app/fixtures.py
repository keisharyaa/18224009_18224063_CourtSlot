"""Contract-shaped fixtures for the explicitly selected mock integration mode."""
from datetime import datetime, timedelta


FACILITY = {
    "id": "fac-bandung-mock-park",
    "name": "Taman Contoh Kota Pilot",
    "type": "park",
    "address": "Area Kota Pilot, Bandung",
    "location": {"lat": -6.9175, "lon": 107.6191},
    "status": "open",
    "detail_url": None,
    "updated_at": "2026-12-04T18:00:00+07:00",
}


def mock_response(request):
    path = request.url.path
    if path == "/api/public/facilities":
        return {"items": [FACILITY], "next_cursor": None}
    if path == f"/api/public/facilities/{FACILITY['id']}":
        return FACILITY
    if path.endswith("/availability"):
        start = request.url.params.get("start")
        if not start:
            return {"facility_id": FACILITY["id"], "slots": [], "updated_at": FACILITY["updated_at"]}
        start_dt = datetime.fromisoformat(start.replace("Z", "+00:00"))
        end_dt = start_dt + timedelta(hours=1)
        return {"facility_id": FACILITY["id"], "slots": [{
            "unit_id": "unit-bandung-mock-pavilion",
            "start": start_dt.isoformat(),
            "end": end_dt.isoformat(),
            "status": "available",
            "remaining_capacity": 1,
        }], "updated_at": FACILITY["updated_at"]}
    if path == "/api/v1/environment/assessment":
        return {"location": FACILITY["location"], "timezone": "Asia/Jakarta",
                "generated_at": FACILITY["updated_at"], "data_status": "partial",
                "periods": [{"start": request.url.params.get("start"),
                             "end": request.url.params.get("end"),
                             "assessment_status": "insufficient_data", "caution_level": None,
                             "indicators": []}]}
    if path == "/api/v1/environment/recommendations":
        return {"location": FACILITY["location"],
                "window": {"start": request.url.params.get("start"), "end": request.url.params.get("end")},
                "status": "insufficient_data", "recommended_period": None, "reasons": [],
                "message": "Fixture mock: data lingkungan belum cukup untuk rekomendasi.",
                "generated_at": FACILITY["updated_at"]}
    if path == "/api/public/events":
        starts = request.url.params.get("starts_from")
        event = {
            "id": 7001,
            "title": "Kegiatan Komunitas Kota Pilot",
            "capacity": 40,
            "waitlist_enabled": False,
            "status": "published",
            "category": "Community",
            "description": "Fixture data uji LocalLoop.",
            "event_format": "in_person",
            "starts_at": starts,
            "ends_at": request.url.params.get("starts_before"),
            "location": "Bandung, Jawa Barat",
        }
        return {"items": [event]}
    if path == "/api/events/7001" or path == "/api/public/events/7001":
        return {"id": 7001, "title": "Kegiatan Komunitas Kota Pilot", "capacity": 40,
                "waitlist_enabled": False, "status": "published", "category": "Community",
                "description": "Fixture data uji LocalLoop.", "event_format": "in_person",
                "starts_at": None, "ends_at": None, "location": "Bandung, Jawa Barat"}
    return None
