import sqlite3
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed


TZ = ZoneInfo("Asia/Jakarta")


def auth(client, email):
    client.post("/api/v1/auth/register", json={
        "name": "Warga Simulasi", "email": email, "password": "password-demo-123",
    })
    token = client.post("/api/v1/auth/login", json={
        "email": email, "password": "password-demo-123",
    }).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def setup(tmp_path, monkeypatch):
    path = tmp_path / "payments.sqlite3"
    monkeypatch.setenv("COURTSLOT_DB_PATH", str(path))
    monkeypatch.setenv("COURTSLOT_TOKEN_SECRET", "test-secret-with-at-least-thirty-two-characters")
    monkeypatch.setenv("COURTSLOT_AERIVA_API_KEY", "payment-aeriva-key")
    monkeypatch.setenv("COURTSLOT_LOCALLOOP_API_KEY", "payment-localloop-key")
    monkeypatch.setenv("PAYMENT_MODE", "sandbox")
    seed(path)
    return path


def test_paid_booking_is_held_then_confirmed_idempotently_and_cancellation_marks_refund(tmp_path, monkeypatch):
    path = setup(tmp_path, monkeypatch)
    day = datetime.now(TZ).date() + timedelta(days=3)
    while day.weekday() == 6:
        day += timedelta(days=1)
    start = f"{day.isoformat()}T07:00:00+07:00"
    with TestClient(app) as client:
        owner = auth(client, "pay-owner@example.test")
        other = auth(client, "pay-other@example.test")
        booking = client.post("/api/v1/reservations", headers=owner, json={
            "unit_id": "unit-gor-basket-1", "start": start,
        })
        assert booking.status_code == 201, booking.text
        body = booking.json()
        assert body["status"] == "PENDING_PAYMENT"
        assert body["total_fee"] == 15_000
        assert body["payment"]["status"] == "PENDING"
        reservation_id = body["id"]
        payment_id = body["payment"]["id"]

        payment = client.get(f"/api/v1/reservations/{reservation_id}/payment", headers=owner)
        assert payment.status_code == 200
        assert payment.json()["label"] == "Mode simulasi, tidak ada uang yang diproses"
        assert client.get(f"/api/v1/reservations/{reservation_id}/payment", headers=other).status_code == 404

        slots = client.get("/api/v1/units/unit-gor-basket-1/slots", params={"date": day.isoformat()}).json()["items"]
        assert all(item["status"] == "full" for item in slots if start <= item["start"] < body["end"])
        public_slots = client.get("/api/public/facilities/fac-bandung-lapangan/availability",
                                  headers={"X-API-Key": "payment-aeriva-key"},
                                  params={"start": start, "end": body["end"]}).json()["slots"]
        assert next(item for item in public_slots if item["unit_id"] == "unit-gor-basket-1")["status"] == "full"

        confirmed = client.post(f"/api/v1/payments/{payment_id}/confirm", headers=owner)
        assert confirmed.status_code == 200
        assert confirmed.json()["status"] == "PAID"
        assert confirmed.json()["reservation_status"] == "CONFIRMED"
        assert client.post(f"/api/v1/payments/{payment_id}/confirm", headers=owner).json()["status"] == "PAID"

        cancelled = client.post(f"/api/v1/reservations/{reservation_id}/cancel", headers=owner,
                                json={"reason": "Tidak jadi hadir"})
        assert cancelled.status_code == 200
        assert cancelled.json()["refund_required"] is True
        assert "di luar aplikasi" in cancelled.json()["refund_note"]


def test_expired_payment_releases_exclusive_slot_idempotently(tmp_path, monkeypatch):
    path = setup(tmp_path, monkeypatch)
    day = datetime.now(TZ).date() + timedelta(days=3)
    while day.weekday() == 6:
        day += timedelta(days=1)
    start = f"{day.isoformat()}T07:00:00+07:00"
    with TestClient(app) as client:
        owner = auth(client, "pay-expiry@example.test")
        booking = client.post("/api/v1/reservations", headers=owner, json={
            "unit_id": "unit-gor-basket-1", "start": start,
        }).json()
        payment_id = booking["payment"]["id"]
        with sqlite3.connect(path) as db:
            db.execute("UPDATE payments SET expires_at=? WHERE id=?",
                       ((datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat(timespec="seconds"), payment_id))

        payment = client.get(f"/api/v1/reservations/{booking['id']}/payment", headers=owner).json()
        assert payment["status"] == "EXPIRED"
        assert payment["reservation_status"] == "EXPIRED_UNPAID"
        retry = client.post(f"/api/v1/payments/{payment_id}/confirm", headers=owner)
        assert retry.status_code == 409
        slots = client.get("/api/v1/units/unit-gor-basket-1/slots", params={"date": day.isoformat()}).json()["items"]
        assert next(item for item in slots if item["start"] == start)["status"] == "available"
        public_slots = client.get("/api/public/facilities/fac-bandung-lapangan/availability",
                                  headers={"X-API-Key": "payment-aeriva-key"},
                                  params={"start": start, "end": booking["end"]}).json()["slots"]
        assert next(item for item in public_slots if item["unit_id"] == "unit-gor-basket-1")["status"] == "available"
        assert client.get(f"/api/v1/reservations/{booking['id']}/payment", headers=owner).json()["status"] == "EXPIRED"
