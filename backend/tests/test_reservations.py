import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.db import connection, initialize
from app.main import app
from app.seed import seed

FACILITY = "fac-bandung-taman"
UNIT = "unit-bandung-pavilion-1"
PARTNER = {"X-API-Key": "test-aeriva"}


@pytest.fixture
def api(tmp_path, monkeypatch):
    path = tmp_path / "data.sqlite3"
    monkeypatch.setenv("COURTSLOT_DB_PATH", str(path))
    monkeypatch.setenv("COURTSLOT_AERIVA_API_KEY", "test-aeriva")
    monkeypatch.setenv("COURTSLOT_LOCALLOOP_API_KEY", "test-localloop")
    monkeypatch.setenv("COURTSLOT_TOKEN_SECRET", "test-secret-with-at-least-thirty-two-characters")
    seed(path)
    with TestClient(app) as client:
        yield client, path


def account(client, email):
    response = client.post("/api/v1/auth/register", json={"name": "Warga Demo", "email": email, "password": "password-demo-123"})
    assert response.status_code == 201
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "password-demo-123"})
    assert login.status_code == 200
    return {"Authorization": "Bearer " + login.json()["access_token"]}


def future_start():
    return (datetime.now(ZoneInfo("Asia/Jakarta")).date() + timedelta(days=2)).isoformat() + "T07:00:00+07:00"


def partner_slot(client, start, facility=FACILITY):
    end = (datetime.fromisoformat(start) + timedelta(hours=1)).isoformat()
    response = client.get(f"/api/public/facilities/{facility}/availability", headers=PARTNER, params={"start": start, "end": end})
    assert response.status_code == 200
    return response.json()


def test_migrate_filled_v1_database(tmp_path):
    path = tmp_path / "old.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE facilities (id TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL,city TEXT NOT NULL,
                address TEXT NOT NULL,lat REAL,lon REAL,status TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE TABLE bookable_units (id TEXT PRIMARY KEY,facility_id TEXT NOT NULL REFERENCES facilities(id),
                name TEXT NOT NULL,booking_model TEXT NOT NULL CHECK(booking_model='EXCLUSIVE_SLOT'),
                slot_minutes INTEGER NOT NULL CHECK(slot_minutes=60),capacity INTEGER NOT NULL CHECK(capacity=1),
                opens_at TEXT NOT NULL,closes_at TEXT NOT NULL,timezone TEXT NOT NULL);
            INSERT INTO facilities VALUES ('fac-old','Fasilitas Lama','park','Bandung','Alamat lama',-6.9,107.6,'open','2026-01-01T00:00:00+00:00');
            INSERT INTO bookable_units VALUES ('unit-old','fac-old','Unit Lama','EXCLUSIVE_SLOT',60,1,'07:00','18:00','Asia/Jakarta');
            PRAGMA user_version=1;
        """)
    initialize(path)
    initialize(path)
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 5
        assert db.execute("SELECT name FROM facilities WHERE id='fac-old'").fetchone() == ("Fasilitas Lama",)
        assert db.execute("SELECT name FROM bookable_units WHERE id='unit-old'").fetchone() == ("Unit Lama",)
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_migrate_populated_v3_preserves_rows_and_restores_exclusive_index(tmp_path):
    path = tmp_path / "v3.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE facilities (id TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL,city TEXT NOT NULL,address TEXT NOT NULL,
                lat REAL,lon REAL,status TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE TABLE bookable_units (id TEXT PRIMARY KEY,facility_id TEXT NOT NULL REFERENCES facilities(id),name TEXT NOT NULL,
                booking_model TEXT NOT NULL CHECK(booking_model IN ('EXCLUSIVE_SLOT','CAPACITY_BASED')),slot_minutes INTEGER NOT NULL CHECK(slot_minutes>0),
                capacity INTEGER NOT NULL CHECK(capacity>0),opens_at TEXT NOT NULL,closes_at TEXT NOT NULL,timezone TEXT NOT NULL,
                CHECK(opens_at<closes_at),CHECK(booking_model!='EXCLUSIVE_SLOT' OR capacity=1));
            CREATE INDEX idx_units_facility ON bookable_units(facility_id);
            CREATE TABLE users (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at TEXT NOT NULL);
            CREATE TABLE reservations (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),unit_id TEXT NOT NULL REFERENCES bookable_units(id),
                start_utc TEXT NOT NULL,end_utc TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('CONFIRMED','CANCELLED_BY_USER')),
                created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE INDEX reservations_owner ON reservations(user_id,start_utc);
            CREATE INDEX reservations_slot_status ON reservations(unit_id,start_utc,status);
            CREATE TABLE unit_booking_policies (unit_id TEXT PRIMARY KEY REFERENCES bookable_units(id) ON DELETE CASCADE,
                max_advance_days INTEGER,max_active_per_week INTEGER);
            CREATE TABLE unit_booking_holidays (unit_id TEXT NOT NULL REFERENCES bookable_units(id) ON DELETE CASCADE,
                holiday_date TEXT NOT NULL,reason TEXT NOT NULL DEFAULT '',PRIMARY KEY(unit_id,holiday_date));
            CREATE TABLE audit_events (id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id TEXT,event_type TEXT NOT NULL,
                entity_type TEXT NOT NULL,entity_id TEXT NOT NULL,details_json TEXT NOT NULL,occurred_at TEXT NOT NULL);
            INSERT INTO facilities VALUES ('fac-v3','V3','sports_field','Bandung','Alamat',-6.9,107.6,'open','2026-01-01T00:00:00+00:00');
            INSERT INTO bookable_units VALUES ('unit-v3','fac-v3','Lapangan','EXCLUSIVE_SLOT',60,1,'07:00','18:00','Asia/Jakarta');
            INSERT INTO users VALUES ('usr-v3','Warga','v3@example.test','hash','2026-01-01T00:00:00+00:00');
            INSERT INTO reservations VALUES ('res-v3','usr-v3','unit-v3','2026-12-10T00:00:00+00:00','2026-12-10T01:00:00+00:00',
                'CONFIRMED','2026-01-01T00:00:00+00:00','2026-01-01T00:00:00+00:00');
            INSERT INTO unit_booking_policies VALUES ('unit-v3',14,2);
            INSERT INTO unit_booking_holidays VALUES ('unit-v3','2026-12-20','libur v3');
            PRAGMA user_version=3;
        """)
    initialize(path)
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 5
        assert db.execute("SELECT count(*) FROM reservations WHERE id='res-v3'").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM reservation_items WHERE reservation_id='res-v3'").fetchone()[0] == 1
        assert db.execute("SELECT max_advance_days,max_active_per_week FROM unit_booking_policies WHERE unit_id='unit-v3'").fetchone() == (14, 2)
        assert db.execute("SELECT exclusive_slot_key FROM reservation_items WHERE reservation_id='res-v3'").fetchone()[0] is not None
        assert db.execute("SELECT reason FROM unit_booking_holidays WHERE unit_id='unit-v3'").fetchone() == ("libur v3",)
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_migrate_v2_preserves_existing_reservations(tmp_path):
    path = tmp_path / "v2.sqlite3"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE facilities (id TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL,city TEXT NOT NULL,
                address TEXT NOT NULL,lat REAL,lon REAL,status TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE TABLE bookable_units (id TEXT PRIMARY KEY,facility_id TEXT NOT NULL REFERENCES facilities(id),
                name TEXT NOT NULL,booking_model TEXT NOT NULL CHECK(booking_model='EXCLUSIVE_SLOT'),
                slot_minutes INTEGER NOT NULL CHECK(slot_minutes=60),capacity INTEGER NOT NULL CHECK(capacity=1),
                opens_at TEXT NOT NULL,closes_at TEXT NOT NULL,timezone TEXT NOT NULL);
            CREATE TABLE users (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at TEXT NOT NULL);
            CREATE TABLE reservations (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),unit_id TEXT NOT NULL REFERENCES bookable_units(id),
                start_utc TEXT NOT NULL,end_utc TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('CONFIRMED','CANCELLED_BY_USER')),
                created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
            CREATE UNIQUE INDEX one_active_reservation_per_slot ON reservations(unit_id,start_utc) WHERE status='CONFIRMED';
            CREATE INDEX reservations_owner ON reservations(user_id,start_utc);
            INSERT INTO facilities VALUES ('fac-old','Fasilitas Lama','park','Bandung','Alamat lama',-6.9,107.6,'open','2026-01-01T00:00:00+00:00');
            INSERT INTO bookable_units VALUES ('unit-old','fac-old','Unit Lama','EXCLUSIVE_SLOT',60,1,'07:00','18:00','Asia/Jakarta');
            INSERT INTO users VALUES ('usr-migration','Migration','migration@example.test','hash','2026-01-01T00:00:00+00:00');
            INSERT INTO reservations VALUES ('res-migration','usr-migration','unit-old','2026-12-05T00:00:00+00:00','2026-12-05T01:00:00+00:00',
                'CONFIRMED','2026-01-01T00:00:00+00:00','2026-01-01T00:00:00+00:00');
            PRAGMA user_version=2;
        """)
    initialize(path)
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 5
        assert db.execute("SELECT unit_id,start_utc,status FROM reservations WHERE id='res-migration'").fetchone() == (
            "unit-old", "2026-12-05T00:00:00+00:00", "CONFIRMED")
        assert db.execute("SELECT count(*) FROM reservation_items WHERE reservation_id='res-migration'").fetchone()[0] == 1
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_auth_owner_cancel_and_partner_snapshot(api):
    client, path = api
    owner = account(client, "owner@example.test")
    other = account(client, "other@example.test")
    assert client.post("/api/v1/auth/login", json={"email": "owner@example.test", "password": "wrong"}).status_code == 401
    assert client.get("/api/v1/reservations/me").status_code == 401
    assert len(client.get("/api/v1/facilities").json()["items"]) >= 12
    assert UNIT in [unit["id"] for unit in client.get(f"/api/v1/facilities/{FACILITY}").json()["units"]]
    start = future_start()
    date = start[:10]
    assert client.get(f"/api/v1/units/{UNIT}/slots", params={"date": date}).json()["items"][0]["status"] == "available"
    with connection(path) as db:
        db.execute(
            "UPDATE facilities SET updated_at=? WHERE id=?",
            ("2000-01-01T00:00:00+07:00", FACILITY),
        )
    before = partner_slot(client, start)
    booked = client.post("/api/v1/reservations", headers=owner, json={"unit_id": UNIT, "start": start})
    assert booked.status_code == 201
    rid = booked.json()["id"]
    assert partner_slot(client, start)["slots"][0]["status"] == "full"
    assert partner_slot(client, start)["slots"][0]["remaining_capacity"] == 0
    assert partner_slot(client, start)["updated_at"] != before["updated_at"]
    assert client.get(f"/api/v1/units/{UNIT}/slots", params={"date": date}).json()["items"][0]["status"] == "full"
    assert client.get("/api/v1/reservations/me", headers=other).json() == {"items": []}
    assert client.post(f"/api/v1/reservations/{rid}/cancel", headers=other).status_code == 404
    assert len(client.get("/api/v1/reservations/me", headers=owner).json()["items"]) == 1
    assert client.post(f"/api/v1/reservations/{rid}/cancel", headers=owner).json()["status"] == "CANCELLED_BY_USER"
    assert partner_slot(client, start)["slots"][0]["status"] == "available"
    assert partner_slot(client, start)["slots"][0]["remaining_capacity"] == 1
    assert client.post(f"/api/v1/reservations/{rid}/cancel", headers=owner).status_code == 409
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT password_hash FROM users WHERE email='owner@example.test'").fetchone()[0] != "password-demo-123"


def test_concurrent_booking_exactly_one_and_invalid_time(api):
    client, path = api
    user_a = account(client, "a@example.test")
    user_b = account(client, "b@example.test")
    start = future_start()
    assert client.post("/api/v1/reservations", headers=user_a, json={"unit_id": UNIT, "start": start[:10] + "T06:00:00+07:00"}).status_code == 400
    assert client.post("/api/v1/reservations", headers=user_a, json={"unit_id": UNIT, "start": start.replace("+07:00", "")}).status_code == 400
    def attempt(headers):
        result = client.post("/api/v1/reservations", headers=headers, json={"unit_id": UNIT, "start": start})
        return result.status_code, result.json()
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, (user_a, user_b)))
    assert sorted(status for status, _ in results) == [201, 409]
    assert next(body for status, body in results if status == 409)["error"]["code"] == "SLOT_UNAVAILABLE"
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM reservations WHERE unit_id=? AND start_utc=? AND status='CONFIRMED'",
                          (UNIT, datetime.fromisoformat(start).astimezone(ZoneInfo('UTC')).isoformat(timespec='seconds'))).fetchone()[0] == 1


def test_capacity_booking_is_atomic_and_partner_capacity_is_aggregate(api):
    client, path = api
    users = [account(client, f"capacity-{index}@example.test") for index in range(3)]
    day = (datetime.now(ZoneInfo("Asia/Jakarta")).date() + timedelta(days=2)).isoformat()
    start = f"{day}T08:00:00+07:00"
    with sqlite3.connect(path) as db:
        db.execute("UPDATE bookable_units SET capacity=4,max_participants=4 WHERE id='unit-bandung-ruang-baca-capacity'")

    def attempt(headers):
        response = client.post("/api/v1/reservations", headers=headers,
                               json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start, "party_size": 2})
        return response.status_code, response.json()

    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(attempt, users))
    assert sorted(status for status, _ in results) == [201, 201, 409]
    assert next(body for status, body in results if status == 409)["error"]["code"] == "SLOT_UNAVAILABLE"
    slot = partner_slot(client, start, "fac-bandung-perpustakaan")
    capacity_slot = next(item for item in slot["slots"] if item["unit_id"] == "unit-bandung-ruang-baca-capacity")
    assert capacity_slot["status"] == "full"
    assert capacity_slot["remaining_capacity"] == 0
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM reservations WHERE unit_id='unit-bandung-ruang-baca-capacity' AND status='CONFIRMED'").fetchone()[0] == 2


def test_reschedule_failure_preserves_old_reservation_and_success_is_audited(api):
    client, path = api
    owner = account(client, "reschedule-owner@example.test")
    other = account(client, "reschedule-other@example.test")
    start = future_start()
    day = start[:10]
    old = client.post("/api/v1/reservations", headers=owner, json={"unit_id": UNIT, "start": start}).json()
    occupied = client.post("/api/v1/reservations", headers=other,
                           json={"unit_id": UNIT, "start": f"{day}T08:00:00+07:00"})
    assert occupied.status_code == 201

    failed = client.post(f"/api/v1/reservations/{old['id']}/reschedule", headers=owner,
                         json={"unit_id": UNIT, "start": f"{day}T08:00:00+07:00"})
    assert failed.status_code == 409
    assert failed.json()["error"]["code"] == "SLOT_UNAVAILABLE"
    current = client.get("/api/v1/reservations/me", headers=owner).json()["items"][0]
    assert current["id"] == old["id"] and current["start"] == start

    moved = client.post(f"/api/v1/reservations/{old['id']}/reschedule", headers=owner,
                        json={"unit_id": UNIT, "start": f"{day}T09:00:00+07:00"})
    assert moved.status_code == 200
    assert moved.json()["start"] == f"{day}T09:00:00+07:00"
    with sqlite3.connect(path) as db:
        events = db.execute("SELECT event_type FROM audit_events WHERE entity_id=? ORDER BY id", (old["id"],)).fetchall()
        assert [event[0] for event in events] == ["reservation.booked", "reservation.rescheduled"]
        assert db.execute("SELECT start_utc FROM reservations WHERE id=?", (old["id"],)).fetchone()[0].startswith(day + "T02:00:00")


def test_unit_booking_policy_window_quota_and_holidays(api):
    client, path = api
    owner = account(client, "policy-owner@example.test")
    day = (datetime.now(ZoneInfo("Asia/Jakarta")).date() + timedelta(days=2)).isoformat()
    start = f"{day}T08:00:00+07:00"
    with sqlite3.connect(path) as db:
        db.execute("UPDATE unit_booking_policies SET max_advance_days=1,max_active_per_week=1 WHERE unit_id=?",
                   ("unit-bandung-ruang-baca-capacity",))

    outside_window = client.post("/api/v1/reservations", headers=owner,
                                 json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start})
    assert outside_window.status_code == 409
    assert outside_window.json()["error"]["code"] == "BOOKING_WINDOW_EXCEEDED"

    with sqlite3.connect(path) as db:
        db.execute("UPDATE unit_booking_policies SET max_advance_days=30 WHERE unit_id=?",
                   ("unit-bandung-ruang-baca-capacity",))
        db.execute("INSERT INTO unit_booking_holidays (unit_id,holiday_date,reason) VALUES (?,?,?)",
                   ("unit-bandung-ruang-baca-capacity", day, "hari libur uji"))
    holiday = client.post("/api/v1/reservations", headers=owner,
                          json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start})
    assert holiday.status_code == 409
    assert holiday.json()["error"]["code"] == "BOOKING_CLOSED"

    with sqlite3.connect(path) as db:
        db.execute("DELETE FROM unit_booking_holidays WHERE unit_id=? AND holiday_date=?",
                   ("unit-bandung-ruang-baca-capacity", day))
    booked = client.post("/api/v1/reservations", headers=owner,
                         json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": start})
    assert booked.status_code == 201
    over_quota = client.post("/api/v1/reservations", headers=owner,
                             json={"unit_id": "unit-bandung-ruang-baca-capacity", "start": f"{day}T09:00:00+07:00"})
    assert over_quota.status_code == 409
    assert over_quota.json()["error"]["code"] == "WEEKLY_QUOTA_EXCEEDED"
