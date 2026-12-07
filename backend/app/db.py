import sqlite3
from contextlib import contextmanager
from pathlib import Path

from .config import database_path


SCHEMA_VERSION = 5


@contextmanager
def connection(path: Path | None = None):
    target = path or database_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(target, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.execute("PRAGMA busy_timeout = 10000")
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def initialize(path: Path | None = None) -> None:
    with connection(path) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version > SCHEMA_VERSION:
            raise RuntimeError(f"Database version {version} is newer than application version {SCHEMA_VERSION}")
        if version == 0:
            db.executescript("""
                CREATE TABLE facilities (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    type TEXT NOT NULL,
                    city TEXT NOT NULL,
                    address TEXT NOT NULL,
                    lat REAL,
                    lon REAL,
                    status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
                    updated_at TEXT NOT NULL,
                    CHECK ((lat IS NULL AND lon IS NULL) OR (lat BETWEEN -90 AND 90 AND lon BETWEEN -180 AND 180))
                );
                CREATE TABLE bookable_units (
                    id TEXT PRIMARY KEY,
                    facility_id TEXT NOT NULL REFERENCES facilities(id),
                    name TEXT NOT NULL,
                    booking_model TEXT NOT NULL CHECK (booking_model = 'EXCLUSIVE_SLOT'),
                    slot_minutes INTEGER NOT NULL CHECK (slot_minutes = 60),
                    capacity INTEGER NOT NULL CHECK (capacity = 1),
                    opens_at TEXT NOT NULL,
                    closes_at TEXT NOT NULL,
                    timezone TEXT NOT NULL,
                    CHECK (opens_at < closes_at)
                );
                CREATE INDEX idx_units_facility ON bookable_units(facility_id);
                PRAGMA user_version = 1;
            """)
            version = 1
        if version == 1:
            db.executescript("""
                BEGIN IMMEDIATE;
                CREATE TABLE users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE reservations (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL REFERENCES users(id),
                    unit_id TEXT NOT NULL REFERENCES bookable_units(id),
                    start_utc TEXT NOT NULL,
                    end_utc TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (status IN ('CONFIRMED','CANCELLED_BY_USER')),
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE UNIQUE INDEX one_active_reservation_per_slot
                    ON reservations(unit_id, start_utc) WHERE status='CONFIRMED';
                CREATE INDEX reservations_owner ON reservations(user_id, start_utc);
                PRAGMA user_version = 2;
                COMMIT;
            """)
            version = 2
        if version == 2:
            db.execute("PRAGMA foreign_keys = OFF")
            db.executescript("""
                BEGIN IMMEDIATE;
                CREATE TABLE bookable_units_v3 (
                    id TEXT PRIMARY KEY,
                    facility_id TEXT NOT NULL REFERENCES facilities(id),
                    name TEXT NOT NULL,
                    booking_model TEXT NOT NULL CHECK (booking_model IN ('EXCLUSIVE_SLOT','CAPACITY_BASED')),
                    slot_minutes INTEGER NOT NULL CHECK (slot_minutes > 0),
                    capacity INTEGER NOT NULL CHECK (capacity > 0),
                    opens_at TEXT NOT NULL,
                    closes_at TEXT NOT NULL,
                    timezone TEXT NOT NULL,
                    CHECK (opens_at < closes_at),
                    CHECK (booking_model != 'EXCLUSIVE_SLOT' OR capacity = 1)
                );
                INSERT INTO bookable_units_v3
                    (id,facility_id,name,booking_model,slot_minutes,capacity,opens_at,closes_at,timezone)
                    SELECT id,facility_id,name,booking_model,slot_minutes,capacity,opens_at,closes_at,timezone
                    FROM bookable_units;
                DROP TABLE bookable_units;
                ALTER TABLE bookable_units_v3 RENAME TO bookable_units;
                CREATE INDEX idx_units_facility ON bookable_units(facility_id);
                DROP INDEX IF EXISTS one_active_reservation_per_slot;
                CREATE INDEX reservations_slot_status ON reservations(unit_id,start_utc,status);
                CREATE TABLE unit_booking_policies (
                    unit_id TEXT PRIMARY KEY REFERENCES bookable_units(id) ON DELETE CASCADE,
                    max_advance_days INTEGER CHECK (max_advance_days IS NULL OR max_advance_days >= 0),
                    max_active_per_week INTEGER CHECK (max_active_per_week IS NULL OR max_active_per_week > 0)
                );
                CREATE TABLE unit_booking_holidays (
                    unit_id TEXT NOT NULL REFERENCES bookable_units(id) ON DELETE CASCADE,
                    holiday_date TEXT NOT NULL,
                    reason TEXT NOT NULL DEFAULT '',
                    PRIMARY KEY (unit_id, holiday_date)
                );
                CREATE TABLE audit_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    actor_id TEXT,
                    event_type TEXT NOT NULL,
                    entity_type TEXT NOT NULL,
                    entity_id TEXT NOT NULL,
                    details_json TEXT NOT NULL,
                    occurred_at TEXT NOT NULL
                );
                CREATE INDEX audit_events_entity ON audit_events(entity_type,entity_id,id);
                PRAGMA user_version = 3;
                COMMIT;
            """)
            db.execute("PRAGMA foreign_keys = ON")
            violations = db.execute("PRAGMA foreign_key_check").fetchall()
            if violations:
                raise RuntimeError("Database migration produced foreign-key violations")
            version = 3
        if version == 3:
            db.executescript("""
                BEGIN IMMEDIATE;
                ALTER TABLE facilities ADD COLUMN agency TEXT NOT NULL DEFAULT 'Instansi Kota Pilot';
                ALTER TABLE facilities ADD COLUMN district TEXT NOT NULL DEFAULT '';
                ALTER TABLE facilities ADD COLUMN contact TEXT NOT NULL DEFAULT '';
                ALTER TABLE facilities ADD COLUMN description TEXT NOT NULL DEFAULT '';
                ALTER TABLE facilities ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
                ALTER TABLE facilities ADD COLUMN operating_hours_json TEXT NOT NULL DEFAULT '{}';

                ALTER TABLE bookable_units ADD COLUMN description TEXT NOT NULL DEFAULT '';
                ALTER TABLE bookable_units ADD COLUMN max_participants INTEGER NOT NULL DEFAULT 1 CHECK (max_participants > 0);
                ALTER TABLE bookable_units ADD COLUMN max_slots_per_reservation INTEGER NOT NULL DEFAULT 1 CHECK (max_slots_per_reservation > 0);
                ALTER TABLE bookable_units ADD COLUMN max_duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (max_duration_minutes > 0);
                ALTER TABLE bookable_units ADD COLUMN quota_category TEXT CHECK (quota_category IS NULL OR quota_category IN ('OLAHRAGA','TAMAN_GEDUNG','RUANG_BACA'));
                ALTER TABLE bookable_units ADD COLUMN fee_amount INTEGER NOT NULL DEFAULT 0 CHECK (fee_amount >= 0);
                ALTER TABLE bookable_units ADD COLUMN fee_basis TEXT NOT NULL DEFAULT 'FREE' CHECK (fee_basis IN ('FREE','PER_SLOT','PER_PERSON'));
                ALTER TABLE bookable_units ADD COLUMN fee_exemption_label TEXT;

                ALTER TABLE unit_booking_policies ADD COLUMN min_start_minutes INTEGER NOT NULL DEFAULT 0 CHECK (min_start_minutes >= 0);
                ALTER TABLE unit_booking_policies ADD COLUMN max_reschedules INTEGER NOT NULL DEFAULT 2 CHECK (max_reschedules >= 0);
                ALTER TABLE unit_booking_policies ADD COLUMN cancellation_free_minutes INTEGER NOT NULL DEFAULT 120 CHECK (cancellation_free_minutes >= 0);

                ALTER TABLE reservations ADD COLUMN slot_count INTEGER NOT NULL DEFAULT 1 CHECK (slot_count > 0);
                ALTER TABLE reservations ADD COLUMN party_size INTEGER NOT NULL DEFAULT 1 CHECK (party_size > 0);
                ALTER TABLE reservations ADD COLUMN source TEXT NOT NULL DEFAULT 'APP' CHECK (source IN ('APP','STAFF'));
                ALTER TABLE reservations ADD COLUMN reschedule_count INTEGER NOT NULL DEFAULT 0 CHECK (reschedule_count >= 0);
                ALTER TABLE reservations ADD COLUMN cancel_reason TEXT;

                CREATE TABLE reservation_items (
                    id TEXT PRIMARY KEY,
                    reservation_id TEXT NOT NULL REFERENCES reservations(id),
                    unit_id TEXT NOT NULL REFERENCES bookable_units(id),
                    start_utc TEXT NOT NULL,
                    end_utc TEXT NOT NULL,
                    party_size INTEGER NOT NULL CHECK (party_size > 0),
                    exclusive_slot_key TEXT
                );
                INSERT INTO reservation_items (id,reservation_id,unit_id,start_utc,end_utc,party_size,exclusive_slot_key)
                    SELECT 'item-' || r.id,r.id,r.unit_id,r.start_utc,r.end_utc,r.party_size,
                           CASE WHEN r.status='CONFIRMED' AND u.booking_model='EXCLUSIVE_SLOT' THEN r.unit_id || ':' || r.start_utc ELSE NULL END
                    FROM reservations r JOIN bookable_units u ON u.id=r.unit_id;
                CREATE INDEX reservation_items_slot ON reservation_items(unit_id,start_utc,reservation_id);
                CREATE UNIQUE INDEX one_exclusive_item_per_slot ON reservation_items(exclusive_slot_key) WHERE exclusive_slot_key IS NOT NULL;

                CREATE TABLE unit_closures (
                    id TEXT PRIMARY KEY,
                    unit_id TEXT NOT NULL REFERENCES bookable_units(id) ON DELETE CASCADE,
                    closure_date TEXT NOT NULL,
                    starts_at TEXT,
                    ends_at TEXT,
                    reason TEXT NOT NULL,
                    CHECK ((starts_at IS NULL AND ends_at IS NULL) OR (starts_at < ends_at))
                );
                CREATE INDEX unit_closures_date ON unit_closures(unit_id,closure_date);

                CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events
                    BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
                CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events
                    BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
                PRAGMA user_version = 4;
                COMMIT;
            """)
            violations = db.execute("PRAGMA foreign_key_check").fetchall()
            if violations:
                raise RuntimeError("Database migration produced foreign-key violations")
            version = 4
        if version == 4:
            db.execute("PRAGMA foreign_keys = OFF")
            db.executescript("""
                BEGIN IMMEDIATE;
                CREATE TABLE reservations_v5 (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL REFERENCES users(id),
                    unit_id TEXT NOT NULL REFERENCES bookable_units(id),
                    start_utc TEXT NOT NULL,
                    end_utc TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (status IN (
                        'CONFIRMED','PENDING_PAYMENT','EXPIRED_UNPAID','CHECKED_IN','COMPLETED','NO_SHOW',
                        'CANCELLED_BY_USER','CANCELLED_BY_STAFF','CANCELLED_BY_CLOSURE'
                    )),
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    slot_count INTEGER NOT NULL CHECK (slot_count > 0),
                    party_size INTEGER NOT NULL CHECK (party_size > 0),
                    source TEXT NOT NULL CHECK (source IN ('APP','STAFF')),
                    reschedule_count INTEGER NOT NULL CHECK (reschedule_count >= 0),
                    cancel_reason TEXT,
                    total_fee INTEGER NOT NULL DEFAULT 0 CHECK (total_fee >= 0),
                    refund_required INTEGER NOT NULL DEFAULT 0 CHECK (refund_required IN (0,1))
                );
                INSERT INTO reservations_v5
                    (id,user_id,unit_id,start_utc,end_utc,status,created_at,updated_at,slot_count,party_size,source,
                     reschedule_count,cancel_reason,total_fee,refund_required)
                    SELECT id,user_id,unit_id,start_utc,end_utc,status,created_at,updated_at,slot_count,party_size,source,
                           reschedule_count,cancel_reason,0,0 FROM reservations;
                DROP TABLE reservations;
                ALTER TABLE reservations_v5 RENAME TO reservations;
                CREATE INDEX reservations_owner ON reservations(user_id,start_utc);
                CREATE INDEX reservations_slot_status ON reservations(unit_id,start_utc,status);
                ALTER TABLE unit_booking_policies ADD COLUMN payment_hold_minutes INTEGER NOT NULL DEFAULT 15
                    CHECK (payment_hold_minutes > 0);
                CREATE TABLE payments (
                    id TEXT PRIMARY KEY,
                    reservation_id TEXT NOT NULL UNIQUE REFERENCES reservations(id),
                    amount INTEGER NOT NULL CHECK (amount > 0),
                    status TEXT NOT NULL CHECK (status IN ('PENDING','PAID','EXPIRED','FAILED','CANCELLED')),
                    channel TEXT NOT NULL CHECK (channel = 'SANDBOX'),
                    reference_code TEXT NOT NULL UNIQUE,
                    created_at TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    paid_at TEXT
                );
                CREATE INDEX payments_status_expiry ON payments(status,expires_at);
                PRAGMA user_version = 5;
                COMMIT;
            """)
            db.execute("PRAGMA foreign_keys = ON")
            violations = db.execute("PRAGMA foreign_key_check").fetchall()
            if violations:
                raise RuntimeError("Database migration produced foreign-key violations")
