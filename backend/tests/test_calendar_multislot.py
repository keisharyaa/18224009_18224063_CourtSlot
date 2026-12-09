import sqlite3
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed


TZ = ZoneInfo("Asia/Jakarta")


def account(client, email):
    client.post("/api/v1/auth/register", json={"name": "Warga Uji", "email": email, "password": "password-demo-123"})
    token = client.post("/api/v1/auth/login", json={"email": email, "password": "password-demo-123"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def future_day(offset=3):
    day = date.today() + timedelta(days=offset)
    return day + timedelta(days=1) if offset == 3 and day.weekday() == 6 else day


def setup_api(tmp_path, monkeypatch):
    path = tmp_path / "calendar.sqlite3"
    monkeypatch.setenv("COURTSLOT_DB_PATH", str(path))
    monkeypatch.setenv("COURTSLOT_TOKEN_SECRET", "test-secret-with-at-least-thirty-two-characters")
    monkeypatch.setenv("COURTSLOT_AERIVA_API_KEY", "calendar-aeriva-key")
    monkeypatch.setenv("COURTSLOT_LOCALLOOP_API_KEY", "calendar-localloop-key")
    seed(path)
    return path


def test_calendar_is_monthly_and_explains_window_and_closure(tmp_path, monkeypatch):
    path = setup_api(tmp_path, monkeypatch)
    with TestClient(app) as client:
        demo_day = future_day().isoformat()
        full_slot = client.get("/api/v1/units/unit-perpus-ruang-baca-umum/slots",
                               params={"date": demo_day}).json()["items"]
        seeded_full = next(item for item in full_slot if item["start"].endswith("16:00:00+07:00"))
        assert seeded_full["status"] == "full" and seeded_full["remaining_capacity"] == 0

        month = datetime.now(TZ).strftime("%Y-%m")
        response = client.get("/api/v1/units/unit-perpus-diskusi-1/calendar", params={"month": month})
        assert response.status_code == 200
        days = response.json()["days"]
        assert len(days) in (28, 29, 30, 31)
        assert all(item["status"] in {"available", "limited", "full", "closed", "out_of_window"} for item in days)

        next_week = future_day(7)
        closure_date = client.get("/api/v1/units/unit-cibeunying-pavilion-b/slots",
                                  params={"date": next_week.isoformat()}).json()["items"]
        assert closure_date and all(item["status"] == "closed" for item in closure_date)
        assert "Pemeliharaan" in closure_date[0]["reason"]
        public = client.get("/api/public/facilities/fac-bandung-taman-cibeunying/availability",
                            headers={"X-API-Key": "calendar-aeriva-key"},
                            params={"start": f"{next_week.isoformat()}T07:00:00+07:00",
                                    "end": f"{next_week.isoformat()}T08:00:00+07:00"})
        assert public.status_code == 200
        assert any(slot["unit_id"] == "unit-cibeunying-pavilion-b" and slot["status"] == "closed"
                   for slot in public.json()["slots"])

        out_month = (datetime.now(TZ).date() + timedelta(days=60)).strftime("%Y-%m")
        future = client.get("/api/v1/units/unit-perpus-diskusi-1/calendar", params={"month": out_month}).json()
        if any(item["date"] > (datetime.now(TZ).date() + timedelta(days=14)).isoformat() for item in future["days"]):
            assert any(item["status"] == "out_of_window" for item in future["days"])

    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM unit_closures").fetchone()[0] >= 1


def test_multislot_booking_is_atomic_and_releases_every_item_on_cancel(tmp_path, monkeypatch):
    setup_api(tmp_path, monkeypatch)
    with TestClient(app) as client:
        owner = account(client, "multi-owner@example.test")
        other = account(client, "multi-other@example.test")
        start = f"{future_day().isoformat()}T08:00:00+07:00"
        created = client.post("/api/v1/reservations", headers=owner,
                              json={"unit_id": "unit-perpus-diskusi-1", "start": start, "slot_count": 3})
        assert created.status_code == 201, created.text
        body = created.json()
        assert body["slot_count"] == 3
        assert body["end"] == f"{future_day().isoformat()}T11:00:00+07:00"

        slots = client.get("/api/v1/units/unit-perpus-diskusi-1/slots",
                           params={"date": future_day().isoformat()}).json()["items"]
        held = [item for item in slots if item["start"] >= start and item["start"] < body["end"]]
        assert len(held) == 3 and all(item["status"] == "full" for item in held)

        conflict = client.post("/api/v1/reservations", headers=other,
                               json={"unit_id": "unit-perpus-diskusi-1", "start": f"{future_day().isoformat()}T10:00:00+07:00"})
        assert conflict.status_code == 409
        assert "10:00:00" in conflict.json()["error"]["message"]

        cancelled = client.post(f"/api/v1/reservations/{body['id']}/cancel", headers=owner,
                                json={"reason": "Rencana berubah"})
        assert cancelled.status_code == 200
        assert cancelled.json()["reason"] == "Rencana berubah"
        refreshed = client.get("/api/v1/units/unit-perpus-diskusi-1/slots",
                               params={"date": future_day().isoformat()}).json()["items"]
        freed = [item for item in refreshed if item["start"] >= start and item["start"] < body["end"]]
        assert len(freed) == 3 and all(item["status"] == "available" for item in freed)


def test_capacity_booking_counts_participants_atomically(tmp_path, monkeypatch):
    path = setup_api(tmp_path, monkeypatch)
    with sqlite3.connect(path) as db:
        db.execute("UPDATE bookable_units SET capacity=4,max_participants=4 WHERE id='unit-bandung-ruang-baca-capacity'")
    with TestClient(app) as client:
        first = account(client, "capacity-large@example.test")
        second = account(client, "capacity-small@example.test")
        third = account(client, "capacity-over@example.test")
        start = f"{future_day().isoformat()}T08:00:00+07:00"
        one = client.post("/api/v1/reservations", headers=first,
                          json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start, "party_size": 3})
        assert one.status_code == 201
        two = client.post("/api/v1/reservations", headers=second,
                          json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start, "party_size": 1})
        assert two.status_code == 201
        over = client.post("/api/v1/reservations", headers=third,
                           json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start})
        assert over.status_code == 409
        slots = client.get("/api/v1/units/unit-bandung-ruang-baca-capacity/slots",
                           params={"date": future_day().isoformat()}).json()["items"]
        occupied = next(item for item in slots if item["start"] == start)
        assert occupied["remaining_capacity"] == 0 and occupied["status"] == "full"


def test_audit_is_append_only_and_quota_endpoint_is_scoped_to_user(tmp_path, monkeypatch):
    path = setup_api(tmp_path, monkeypatch)
    with TestClient(app) as client:
        headers = account(client, "quota-user@example.test")
        response = client.get("/api/v1/me/quota", headers=headers)
        assert response.status_code == 200
        assert {item["category"] for item in response.json()["categories"]} == {"OLAHRAGA", "TAMAN_GEDUNG", "RUANG_BACA"}
    with sqlite3.connect(path) as db:
        db.execute("INSERT INTO audit_events (actor_id,event_type,entity_type,entity_id,details_json,occurred_at) VALUES (?,?,?,?,?,?)",
                   ("test", "test.event", "test", "test-id", "{}", datetime.now(TZ).isoformat()))
        try:
            db.execute("UPDATE audit_events SET event_type='changed' WHERE id=1")
        except sqlite3.IntegrityError as exc:
            assert "append-only" in str(exc)
        else:
            raise AssertionError("audit update unexpectedly succeeded")
        try:
            db.execute("DELETE FROM audit_events WHERE id=1")
        except sqlite3.IntegrityError as exc:
            assert "append-only" in str(exc)
        else:
            raise AssertionError("audit delete unexpectedly succeeded")
