
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app import security
from app.db import connection
from app.internal import (
    daily_window,
    unit_query,
    validate_requested_slots,
)
from app.main import app
from app.payments import expire_unpaid
from app.public import PartnerError
from app.seed import seed


TZ = ZoneInfo("Asia/Jakarta")
SECRET = "test-only-secret-at-least-32-characters"
PASSWORD = "test-password-123"


# ============================================================
# TEST FIXTURES AND HELPERS
# ============================================================

@pytest.fixture
def client(tmp_path, monkeypatch):
    path = tmp_path / "test.sqlite3"

    monkeypatch.setenv("COURTSLOT_DB_PATH", str(path))
    monkeypatch.setenv("COURTSLOT_TOKEN_SECRET", SECRET)
    monkeypatch.setenv("PAYMENT_MODE", "sandbox")

    seed(path)

    with TestClient(app) as c:
        yield c


def login(c, email="tester@example.test"):
    r = c.post(
        "/api/v1/auth/register",
        json={
            "name": "Tester",
            "email": email,
            "password": PASSWORD,
        },
    )

    assert r.status_code == 201, r.text
    user = r.json()

    r = c.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": PASSWORD,
        },
    )

    assert r.status_code == 200, r.text
    data = r.json()

    headers = {
        "Authorization": "Bearer " + data["access_token"]
    }

    return user, data, headers


def future_start():
    day = datetime.now(TZ).date() + timedelta(days=3)

    while day.weekday() == 6:
        day += timedelta(days=1)

    return datetime.fromisoformat(
        f"{day}T07:00:00+07:00"
    )


def book(c, headers):
    r = c.post(
        "/api/v1/reservations",
        headers=headers,
        json={
            "unit_id": "unit-gor-basket-1",
            "start": future_start().isoformat(),
            "slot_count": 1,
            "party_size": 1,
        },
    )

    assert r.status_code == 201, r.text

    return r.json()


# ============================================================
# 1. SECURITY UNIT TESTING
# ============================================================

def test_password_hash_and_verification():
    a = security.hash_password(PASSWORD)
    b = security.hash_password(PASSWORD)

    # Random salt must generate different hashes.
    assert a != b
    assert PASSWORD not in a

    assert security.verify_password(PASSWORD, a)
    assert not security.verify_password("wrong", a)
    assert not security.verify_password(
        PASSWORD, "invalid-hash"
    )


def test_token_signature_and_expiry(monkeypatch):
    monkeypatch.setenv(
        "COURTSLOT_TOKEN_SECRET", SECRET
    )

    monkeypatch.setattr(
        security.time, "time", lambda: 1000
    )

    token = security.create_token("usr-test")

    assert security.current_user(
        "Bearer " + token
    ) == "usr-test"

    # Modify signature to simulate token tampering.
    header, payload, sig = token.split(".")

    altered = (
        "A" if sig[0] != "A" else "B"
    ) + sig[1:]

    with pytest.raises(PartnerError) as e:
        security.current_user(
            f"Bearer {header}.{payload}.{altered}"
        )

    assert e.value.status == 401

    # Exact expiration boundary.
    monkeypatch.setattr(
        security.time,
        "time",
        lambda: 1000 + security.TOKEN_SECONDS,
    )

    with pytest.raises(PartnerError) as e:
        security.current_user("Bearer " + token)

    assert e.value.status == 401


def test_missing_token_secret(monkeypatch):
    monkeypatch.setenv(
        "COURTSLOT_TOKEN_SECRET", "short"
    )

    with pytest.raises(PartnerError) as e:
        security.create_token("usr-test")

    assert e.value.status == 503


# ============================================================
# 2. AUTHENTICATION AND SESSION CONTRACT
# ============================================================

def test_login_and_session_contract(client):
    user, data, headers = login(client)

    assert data["user"] == user

    # Verify that sensitive fields are not exposed.
    assert set(data["user"]) == {
        "id",
        "name",
        "email",
    }

    assert (
        data["expires_in"]
        == security.TOKEN_SECONDS
    )

    assert data["token_type"] == "bearer"

    r = client.get(
        "/api/v1/auth/me",
        headers=headers,
    )

    assert r.status_code == 200
    assert r.json() == user


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic abc"},
        {"Authorization": "Bearer invalid"},
    ],
)
def test_session_rejects_invalid_auth(
    client, headers
):
    r = client.get(
        "/api/v1/auth/me",
        headers=headers,
    )

    assert r.status_code == 401
    assert (
        r.json()["error"]["code"]
        == "UNAUTHORIZED"
    )


def test_session_rejects_unknown_and_expired_user(
    client,
):
    token = security.create_token("missing-user")

    r = client.get(
        "/api/v1/auth/me",
        headers={
            "Authorization": "Bearer " + token
        },
    )

    assert r.status_code == 401

    # Sign a token with an expiry in the past.
    from unittest.mock import patch

    with patch.object(
        security.time, "time", return_value=1
    ):
        token = security.create_token("missing-user")

    r = client.get(
        "/api/v1/auth/me",
        headers={
            "Authorization": "Bearer " + token
        },
    )

    assert r.status_code == 401


# ============================================================
# 3. RESERVATION METADATA AND PAYMENT CONTRACT
# ============================================================

def test_reservation_metadata_and_payment_clock(
    client,
):
    _, _, headers = login(client)
    r = book(client, headers)

    response = client.get(
        "/api/v1/reservations/me",
        headers=headers,
    )

    rows = response.json()["items"]

    saved = next(
        x for x in rows if x["id"] == r["id"]
    )

    # Newly introduced response fields.
    for key in (
        "facility_id",
        "facility_name",
        "unit_id",
        "unit_name",
        "created_at",
        "start",
        "end",
        "status",
        "total_fee",
    ):
        assert r[key] == saved[key]

    assert r["facility_name"]
    assert r["unit_name"]

    assert (
        datetime.fromisoformat(
            r["created_at"]
        ).utcoffset()
        is not None
    )

    p = client.get(
        f"/api/v1/reservations/{r['id']}/payment",
        headers=headers,
    )

    assert p.status_code == 200, p.text

    data = p.json()

    server = datetime.fromisoformat(
        data["server_time"]
    )

    expiry = datetime.fromisoformat(
        data["expires_at"]
    )

    # Server time must use UTC.
    assert server.utcoffset() == timedelta(0)

    assert abs(
        (
            datetime.now(timezone.utc) - server
        ).total_seconds()
    ) < 10

    assert expiry > server
    assert data["amount"] == r["total_fee"]

    assert (
        data["reservation_status"]
        == "PENDING_PAYMENT"
    )


# ============================================================
# 4. PAYMENT EXPIRY AND TRANSACTION STATE
# ============================================================

def test_payment_expiry_direct_and_idempotent(
    client,
):
    _, _, headers = login(client)
    r = book(client, headers)

    rid = r["id"]
    pid = r["payment"]["id"]

    now = datetime.now(timezone.utc).replace(
        microsecond=0
    )

    with connection() as db:
        db.execute(
            "UPDATE payments SET expires_at=? "
            "WHERE id=?",
            (now.isoformat(), pid),
        )

        # Before expiry: payment must remain active.
        assert expire_unpaid(
            db, now - timedelta(seconds=1)
        ) == []

        # Exact expiry boundary.
        assert expire_unpaid(db, now) == [rid]

        # Repeated execution must be idempotent.
        assert expire_unpaid(
            db, now + timedelta(seconds=1)
        ) == []

        payment = db.execute(
            "SELECT status FROM payments WHERE id=?",
            (pid,),
        ).fetchone()[0]

        assert payment == "EXPIRED"

        reservation = db.execute(
            "SELECT status FROM reservations "
            "WHERE id=?",
            (rid,),
        ).fetchone()[0]

        assert reservation == "EXPIRED_UNPAID"

        locked = db.execute(
            "SELECT count(*) FROM reservation_items "
            "WHERE reservation_id=? "
            "AND exclusive_slot_key IS NOT NULL",
            (rid,),
        ).fetchone()[0]

        assert locked == 0

        audit_count = db.execute(
            "SELECT count(*) FROM audit_events "
            "WHERE entity_id=? "
            "AND event_type='payment.hold_expired'",
            (rid,),
        ).fetchone()[0]

        assert audit_count == 1

    response = client.post(
        f"/api/v1/payments/{pid}/confirm",
        headers=headers,
    )

    assert response.status_code == 409


def test_payment_mode_disabled_and_no_booking(
    client, monkeypatch
):
    _, _, headers = login(client)

    monkeypatch.setenv(
        "PAYMENT_MODE", "disabled"
    )

    r = client.post(
        "/api/v1/reservations",
        headers=headers,
        json={
            "unit_id": "unit-gor-basket-1",
            "start": future_start().isoformat(),
        },
    )

    assert r.status_code == 503

    assert (
        r.json()["error"]["code"]
        == "PAYMENT_MODE_UNAVAILABLE"
    )

    # A rejected transaction must not create a booking.
    response = client.get(
        "/api/v1/reservations/me",
        headers=headers,
    )

    assert response.json()["items"] == []


# ============================================================
# 5. INTERNAL BOOKING VALIDATION
# ============================================================

@pytest.mark.parametrize(
    "case",
    [
        "naive",
        "past",
        "zero_slots",
        "too_many",
        "too_many_people",
        "off_grid",
    ],
)
def test_slot_validation_internal(client, case):
    start = future_start()
    count = 1
    people = 1

    with connection() as db:
        unit = unit_query(
            db, "unit-gor-basket-1"
        )

        if case == "naive":
            start = start.replace(tzinfo=None)

        if case == "past":
            start = datetime.now(TZ) - timedelta(
                days=1
            )

        if case == "zero_slots":
            count = 0

        if case == "too_many":
            count = (
                unit["max_slots_per_reservation"] + 1
            )

        if case == "too_many_people":
            people = unit["max_participants"] + 1

        if case == "off_grid":
            start += timedelta(minutes=1)

        with pytest.raises(PartnerError) as e:
            validate_requested_slots(
                db,
                unit,
                start,
                count,
                people,
                check_quota=False,
            )

        assert e.value.status == 400


def test_daily_window_and_valid_slot(client):
    start = future_start()

    with connection() as db:
        unit = unit_query(
            db, "unit-gor-basket-1"
        )

        opening, closing = daily_window(
            unit, start.date()
        )

        assert opening <= start < closing

        local, slots = validate_requested_slots(
            db,
            unit,
            start,
            1,
            1,
            check_quota=False,
        )

        assert local == start

        assert slots == [
            (
                start,
                start + timedelta(
                    minutes=unit["slot_minutes"]
                ),
            )
        ]
