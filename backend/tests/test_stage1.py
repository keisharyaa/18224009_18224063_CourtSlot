import sqlite3

from fastapi.testclient import TestClient

from app.db import initialize
from app.main import app
from app.seed import seed


def test_schema_and_seed_survive_restart(tmp_path):
    path = tmp_path / "data" / "court.sqlite3"
    seed(path)
    seed(path)
    initialize(path)
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 5
        assert db.execute("SELECT count(*) FROM facilities").fetchone()[0] >= 12
        assert db.execute("SELECT count(*) FROM bookable_units").fetchone()[0] >= 35
        assert db.execute("SELECT count(*) FROM bookable_units WHERE booking_model = 'EXCLUSIVE_SLOT' AND slot_minutes = 60 AND capacity = 1 AND timezone = 'Asia/Jakarta'").fetchone()[0] >= 3
        assert db.execute("SELECT booking_model,capacity FROM bookable_units WHERE id = 'unit-bandung-ruang-baca-capacity'").fetchone() == ("CAPACITY_BASED", 8)
        assert db.execute("SELECT count(*) FROM sqlite_master WHERE type='index' AND name='one_exclusive_item_per_slot'").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='payments'").fetchone()[0] == 1
        assert db.execute("SELECT payment_hold_minutes FROM unit_booking_policies WHERE unit_id='unit-bandung-pavilion-1'").fetchone()[0] == 15


def test_seed_catalog_has_coordinates_policy_categories_and_rich_unit_data(tmp_path):
    path = tmp_path / "catalog.sqlite3"
    seed(path)
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM facilities WHERE lat IS NOT NULL AND lon IS NOT NULL AND agency<>'' AND district<>'' AND description<>'' AND image_url<>''").fetchone()[0] >= 12
        types = {row[0] for row in db.execute("SELECT DISTINCT type FROM facilities")}
        assert types <= {"park", "sports_field", "library"}
        categories = {row[0] for row in db.execute("SELECT DISTINCT quota_category FROM bookable_units WHERE quota_category IS NOT NULL")}
        assert categories == {"OLAHRAGA", "TAMAN_GEDUNG", "RUANG_BACA"}
        assert db.execute("SELECT count(*) FROM bookable_units WHERE fee_basis='PER_SLOT' AND fee_amount>0").fetchone()[0] > 0
        assert db.execute("SELECT count(*) FROM bookable_units WHERE fee_basis='PER_PERSON' AND fee_amount>0").fetchone()[0] > 0
        assert db.execute("SELECT count(*) FROM facilities WHERE status='closed'").fetchone()[0] >= 1
        assert db.execute("SELECT count(*) FROM unit_booking_holidays").fetchone()[0] >= 1
        assert db.execute("SELECT count(*) FROM unit_closures").fetchone()[0] >= 1


def test_health_and_openapi(tmp_path, monkeypatch):
    monkeypatch.setenv("COURTSLOT_DB_PATH", str(tmp_path / "court.sqlite3"))
    with TestClient(app) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        assert client.get("/api/docs").status_code == 200
        assert client.get("/api/redoc").status_code == 200
        spec = client.get("/api/openapi.json").json()
        assert "/api/health" in spec["paths"]
        assert "/api/public/facilities" in spec["paths"]
