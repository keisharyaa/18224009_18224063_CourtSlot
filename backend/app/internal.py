"""Citizen API and transactional reservation rules."""
import json
import os
import sqlite3
import uuid
from calendar import monthrange
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from .db import connection
from .payments import expire_unpaid, utc_now_text
from .public import PartnerError, facility
from .security import TOKEN_SECONDS, create_token, current_user, hash_password, verify_password

router = APIRouter(prefix="/api/v1", tags=["mobile"])
JAKARTA = ZoneInfo("Asia/Jakarta")
QUOTA_CATEGORIES = ("OLAHRAGA", "TAMAN_GEDUNG", "RUANG_BACA")


def now_local():
    return datetime.now(JAKARTA).isoformat(timespec="seconds")


def reject(status, code, message):
    raise PartnerError(status, code, message)


def utc_text(value):
    return value.astimezone(timezone.utc).isoformat(timespec="seconds")


def local_day_time(day: date, value: str, zone: str) -> datetime:
    hour, minute = map(int, value.split(":"))
    return datetime.combine(day, time(hour, minute), ZoneInfo(zone))


def audit(db, actor_id, event_type, entity_type, entity_id, details, timestamp):
    db.execute(
        "INSERT INTO audit_events (actor_id,event_type,entity_type,entity_id,details_json,occurred_at) VALUES (?,?,?,?,?,?)",
        (actor_id, event_type, entity_type, entity_id, json.dumps(details, separators=(",", ":")), timestamp),
    )


def occupancy(db, unit_id, start_utc, exclude_id=None):
    query = """SELECT COALESCE(sum(i.party_size),0) FROM reservation_items i
        JOIN reservations r ON r.id=i.reservation_id
        WHERE i.unit_id=? AND i.start_utc=? AND r.status IN ('CONFIRMED','PENDING_PAYMENT')"""
    args = [unit_id, start_utc]
    if exclude_id is not None:
        query += " AND r.id != ?"
        args.append(exclude_id)
    return db.execute(query, args).fetchone()[0]


def policy_for(db, unit_id):
    return db.execute("SELECT * FROM unit_booking_policies WHERE unit_id=?", (unit_id,)).fetchone()


def check_booking_policy(db, unit, user_id, local_start, exclude_reservation_id=None):
    holiday = db.execute(
        "SELECT reason FROM unit_booking_holidays WHERE unit_id=? AND holiday_date=?",
        (unit["id"], local_start.date().isoformat()),
    ).fetchone()
    if holiday is not None:
        reject(409, "BOOKING_CLOSED", holiday["reason"] or "Unit tutup pada tanggal tersebut.")
    policy = policy_for(db, unit["id"])
    if policy is None:
        return
    today = datetime.now(ZoneInfo(unit["timezone"])).date()
    if policy["max_advance_days"] is not None and local_start.date() > today + timedelta(days=policy["max_advance_days"]):
        reject(409, "BOOKING_WINDOW_EXCEEDED", "Tanggal berada di luar jendela pemesanan unit.")
    min_start = policy["min_start_minutes"]
    if local_start <= datetime.now(ZoneInfo(unit["timezone"])) + timedelta(minutes=min_start):
        reject(409, "BOOKING_TOO_CLOSE", f"Reservasi harus dibuat minimal {min_start} menit sebelum mulai.")
    category = unit["quota_category"]
    if policy["max_active_per_week"] is not None and category:
        monday = local_start.date() - timedelta(days=local_start.date().weekday())
        zone = ZoneInfo(unit["timezone"])
        week_start = datetime.combine(monday, time.min, zone).astimezone(timezone.utc)
        week_end = datetime.combine(monday + timedelta(days=7), time.min, zone).astimezone(timezone.utc)
        query = """SELECT count(DISTINCT r.id) FROM reservations r
            JOIN bookable_units u ON u.id=r.unit_id
            WHERE r.user_id=? AND u.quota_category=? AND r.status IN ('CONFIRMED','PENDING_PAYMENT')
              AND r.start_utc>=? AND r.start_utc<?"""
        args = [user_id, category, utc_text(week_start), utc_text(week_end)]
        if exclude_reservation_id is not None:
            query += " AND r.id != ?"
            args.append(exclude_reservation_id)
        used = db.execute(query, args).fetchone()[0]
        if used >= policy["max_active_per_week"]:
            reject(409, "WEEKLY_QUOTA_EXCEEDED", f"Kuota kategori {category} minggu ini sudah tercapai.")


def daily_window(unit, day):
    hours = json.loads(unit["operating_hours_json"] or "{}")
    schedule = hours.get(day.strftime("%a").lower())
    if schedule is None:
        return None
    opens = max(unit["opens_at"], schedule.get("opens", unit["opens_at"]))
    closes = min(unit["closes_at"], schedule.get("closes", unit["closes_at"]))
    if opens >= closes:
        return None
    return local_day_time(day, opens, unit["timezone"]), local_day_time(day, closes, unit["timezone"])


def closed_reason(db, unit, day, start, end):
    holiday = db.execute("SELECT reason FROM unit_booking_holidays WHERE unit_id=? AND holiday_date=?",
                         (unit["id"], day.isoformat())).fetchone()
    if holiday:
        return holiday["reason"] or "Hari libur"
    for closure in db.execute("SELECT starts_at,ends_at,reason FROM unit_closures WHERE unit_id=? AND closure_date=?",
                              (unit["id"], day.isoformat())):
        if closure["starts_at"] is None or (start.strftime("%H:%M") < closure["ends_at"] and end.strftime("%H:%M") > closure["starts_at"]):
            return closure["reason"] or "Penutupan pemeliharaan"
    if unit["facility_status"] != "open":
        return "Fasilitas ditutup resmi"
    return None


def current_items(db, unit, day, *, user_id=None):
    window = daily_window(unit, day)
    if window is None:
        return []
    opening, closing = window
    items = []
    point = opening
    while point + timedelta(minutes=unit["slot_minutes"]) <= closing:
        end = point + timedelta(minutes=unit["slot_minutes"])
        start_utc = utc_text(point)
        reserved = occupancy(db, unit["id"], start_utc)
        remaining = max(0, unit["capacity"] - reserved)
        closure_reason = closed_reason(db, unit, day, point, end)
        policy = policy_for(db, unit["id"])
        reason = closure_reason
        can_book = True
        if closure_reason:
            status = "closed"
            can_book = False
        elif policy and policy["max_advance_days"] is not None and day > datetime.now(ZoneInfo(unit["timezone"])).date() + timedelta(days=policy["max_advance_days"]):
            status, can_book, reason = "available", False, f"Belum dibuka: maksimal H-{policy['max_advance_days']}"
        elif point <= datetime.now(ZoneInfo(unit["timezone"])) + timedelta(minutes=policy["min_start_minutes"] if policy else 0):
            status, can_book, reason = "available", False, "Terlalu dekat dengan waktu mulai"
        elif remaining <= 0:
            status, can_book, reason = "full", False, "Kuota slot habis"
        else:
            status, reason = "available", None
        items.append({
            "start": point.isoformat(timespec="seconds"),
            "end": end.isoformat(timespec="seconds"),
            "status": status,
            "remaining_capacity": 0 if status == "closed" else remaining,
            "bookable": can_book,
            "reason": reason,
            "price_amount": unit["fee_amount"],
            "fee_basis": unit["fee_basis"],
        })
        point = end
    return items


def unit_query(db, unit_id):
    return db.execute("""SELECT u.*,f.status AS facility_status,f.name AS facility_name,
        f.operating_hours_json FROM bookable_units u JOIN facilities f ON f.id=u.facility_id WHERE u.id=?""",
        (unit_id,)).fetchone()


def validate_requested_slots(db, unit, start, slot_count, party_size, exclude_id=None, check_quota=True, user_id=None):
    if start.utcoffset() is None:
        reject(400, "INVALID_REQUEST", "Waktu harus menyertakan zona waktu.")
    if start <= datetime.now(timezone.utc):
        reject(400, "INVALID_REQUEST", "Slot harus berada di masa depan.")
    if unit["facility_status"] != "open":
        reject(409, "SLOT_UNAVAILABLE", "Fasilitas ditutup resmi.")
    if slot_count < 1 or slot_count > unit["max_slots_per_reservation"]:
        reject(400, "INVALID_REQUEST", f"Maksimal {unit['max_slots_per_reservation']} slot per reservasi.")
    if slot_count * unit["slot_minutes"] > unit["max_duration_minutes"]:
        reject(400, "INVALID_REQUEST", "Durasi melewati batas maksimum unit.")
    if party_size < 1 or party_size > unit["max_participants"]:
        reject(400, "INVALID_REQUEST", f"Jumlah peserta harus 1 sampai {unit['max_participants']}.")
    local_start = start.astimezone(ZoneInfo(unit["timezone"]))
    window = daily_window(unit, local_start.date())
    if window is None:
        reject(409, "BOOKING_CLOSED", "Unit tidak beroperasi pada tanggal tersebut.")
    opening, closing = window
    if local_start < opening or local_start + timedelta(minutes=slot_count * unit["slot_minutes"]) > closing or (local_start - opening).total_seconds() % (unit["slot_minutes"] * 60):
        reject(400, "INVALID_REQUEST", "Slot harus berurutan dan berada di jam operasional.")
    if check_quota and user_id:
        check_booking_policy(db, unit, user_id, local_start, exclude_id)
    conflicts = []
    slots = []
    for index in range(slot_count):
        slot_start = local_start + timedelta(minutes=index * unit["slot_minutes"])
        slot_end = slot_start + timedelta(minutes=unit["slot_minutes"])
        closure = closed_reason(db, unit, slot_start.date(), slot_start, slot_end)
        if closure:
            conflicts.append({"start": slot_start.isoformat(timespec="seconds"), "reason": closure})
            continue
        if index > 0 and check_quota and user_id:
            check_booking_policy(db, unit, user_id, slot_start, exclude_id)
        reserved = occupancy(db, unit["id"], utc_text(slot_start), exclude_id)
        remaining = unit["capacity"] - reserved
        needed = 1 if unit["booking_model"] == "EXCLUSIVE_SLOT" else party_size
        if remaining < needed:
            conflicts.append({"start": slot_start.isoformat(timespec="seconds"), "reason": "slot sudah penuh"})
        slots.append((slot_start, slot_end))
    if conflicts:
        details = ", ".join(f"{item['start']} ({item['reason']})" for item in conflicts)
        reject(409, "SLOT_UNAVAILABLE", f"Slot bentrok: {details}")
    return local_start, slots


def store_items(db, reservation_id, unit, slots, party_size):
    for slot_start, slot_end in slots:
        item_id = "item-" + uuid.uuid4().hex
        exclusive_key = f"{unit['id']}:{utc_text(slot_start)}" if unit["booking_model"] == "EXCLUSIVE_SLOT" else None
        db.execute("""INSERT INTO reservation_items
            (id,reservation_id,unit_id,start_utc,end_utc,party_size,exclusive_slot_key)
            VALUES (?,?,?,?,?,?,?)""",
            (item_id, reservation_id, unit["id"], utc_text(slot_start), utc_text(slot_end), party_size, exclusive_key))


def internal_facility(row, units=None):
    result = facility(row)
    result.update({"agency": row["agency"], "district": row["district"], "contact": row["contact"],
                   "description": row["description"], "image_url": row["image_url"],
                   "operating_hours": json.loads(row["operating_hours_json"] or "{}")})
    if units is not None:
        result["units"] = [dict(unit) for unit in units]
    return result


class Register(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class Login(BaseModel):
    email: str
    password: str


class Booking(BaseModel):
    unit_id: str
    start: datetime
    slot_count: int = Field(default=1, ge=1, le=24)
    party_size: int = Field(default=1, ge=1, le=1000)


class Cancellation(BaseModel):
    reason: str = Field(default="", max_length=500)


@router.post("/auth/register", status_code=201)
def register(body: Register):
    email = body.email.strip().lower()
    if "@" not in email or not email.split("@")[-1].count("."):
        reject(400, "INVALID_REQUEST", "Email tidak valid.")
    user_id = "usr-" + uuid.uuid4().hex
    try:
        with connection() as db:
            db.execute("INSERT INTO users VALUES (?,?,?,?,?)", (user_id, body.name.strip(), email, hash_password(body.password), now_local()))
    except sqlite3.IntegrityError:
        reject(409, "EMAIL_IN_USE", "Email sudah terdaftar.")
    return {"id": user_id, "name": body.name.strip(), "email": email}


@router.post("/auth/login")
def login(body: Login):
    with connection() as db:
        row = db.execute("SELECT * FROM users WHERE email=?", (body.email.strip().lower(),)).fetchone()
    if row is None or not verify_password(body.password, row["password_hash"]):
        reject(401, "INVALID_CREDENTIALS", "Email atau password salah.")
    return {
        "access_token": create_token(row["id"]),
        "token_type": "bearer",
        "expires_in": TOKEN_SECONDS,
        "user": {"id": row["id"], "name": row["name"], "email": row["email"]},
    }


@router.get("/auth/me")
def session_user(user_id: str = Depends(current_user)):
    with connection() as db:
        row = db.execute("SELECT id,name,email FROM users WHERE id=?", (user_id,)).fetchone()
    if row is None:
        reject(401, "UNAUTHORIZED", "Sesi tidak valid atau kedaluwarsa.")
    return {"id": row["id"], "name": row["name"], "email": row["email"]}


@router.get("/facilities")
def facilities():
    with connection() as db:
        rows = db.execute("SELECT * FROM facilities ORDER BY name").fetchall()
    return {"items": [internal_facility(row) for row in rows]}


@router.get("/facilities/{facility_id}")
def detail(facility_id: str):
    with connection() as db:
        row = db.execute("SELECT * FROM facilities WHERE id=?", (facility_id,)).fetchone()
        units = db.execute("""SELECT id,name,slot_minutes,booking_model,capacity,description,max_participants,
            max_slots_per_reservation,max_duration_minutes,quota_category,fee_amount,fee_basis,fee_exemption_label
            FROM bookable_units WHERE facility_id=? ORDER BY name""", (facility_id,)).fetchall()
    if row is None:
        reject(404, "NOT_FOUND", "Fasilitas tidak ditemukan.")
    return internal_facility(row, units)


@router.get("/units/{unit_id}/slots")
def slots(unit_id: str, date: date):
    with connection() as db:
        unit = unit_query(db, unit_id)
        if unit is None:
            reject(404, "NOT_FOUND", "Unit tidak ditemukan.")
        expire_unpaid(db)
        items = current_items(db, unit, date)
    return {"items": items}


@router.get("/units/{unit_id}/calendar")
def calendar(unit_id: str, month: str):
    try:
        year, month_number = map(int, month.split("-"))
        if len(month) != 7 or month_number < 1 or month_number > 12:
            raise ValueError
        days = monthrange(year, month_number)[1]
    except (ValueError, TypeError):
        reject(400, "INVALID_REQUEST", "month harus berformat YYYY-MM.")
    with connection() as db:
        unit = unit_query(db, unit_id)
        if unit is None:
            reject(404, "NOT_FOUND", "Unit tidak ditemukan.")
        expire_unpaid(db)
        result = []
        for day_number in range(1, days + 1):
            day = date(year, month_number, day_number)
            day_slots = current_items(db, unit, day)
            available = sum(1 for slot in day_slots if slot["status"] == "available" and slot["bookable"])
            full = sum(1 for slot in day_slots if slot["status"] == "full")
            closed_count = sum(1 for slot in day_slots if slot["status"] == "closed")
            policy = policy_for(db, unit_id)
            today = datetime.now(ZoneInfo(unit["timezone"])).date()
            if not day_slots or closed_count == len(day_slots):
                status, reason = "closed", next((slot["reason"] for slot in day_slots if slot["reason"]), "Di luar jam operasional")
            elif policy and policy["max_advance_days"] is not None and day > today + timedelta(days=policy["max_advance_days"]):
                status, reason = "out_of_window", f"Belum dibuka: maksimal H-{policy['max_advance_days']}"
            elif available == 0 and full:
                status, reason = "full", "Semua slot telah penuh"
            elif available < len(day_slots):
                status, reason = "limited", "Sebagian slot penuh atau tidak dapat dipesan"
            else:
                status, reason = "available", None
            result.append({"date": day.isoformat(), "status": status, "available_slots": available,
                           "total_slots": len(day_slots), "reason": reason})
    return {"unit_id": unit_id, "month": month, "days": result}


def reservation_body(row):
    zone = ZoneInfo(row["timezone"])
    return {"id": row["id"], "facility_id": row["facility_id"], "facility_name": row["facility_name"],
            "unit_id": row["unit_id"], "unit_name": row["unit_name"],
            "start": datetime.fromisoformat(row["start_utc"]).astimezone(zone).isoformat(timespec="seconds"),
            "end": datetime.fromisoformat(row["end_utc"]).astimezone(zone).isoformat(timespec="seconds"),
            "status": row["status"], "slot_count": row["slot_count"], "party_size": row["party_size"],
            "created_at": row["created_at"],
            "total_fee": row["total_fee"], "refund_required": bool(row["refund_required"]),
            "source": row["source"], "reschedule_count": row["reschedule_count"],
            "reschedules_remaining": max(0, row["max_reschedules"] - row["reschedule_count"])}


@router.post("/reservations", status_code=201)
def book(body: Booking, user_id: str = Depends(current_user)):
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        expire_unpaid(db)
        db.commit()
        db.execute("BEGIN IMMEDIATE")
        unit = unit_query(db, body.unit_id)
        if unit is None:
            reject(404, "NOT_FOUND", "Unit tidak ditemukan.")
        local, item_slots = validate_requested_slots(db, unit, body.start, body.slot_count, body.party_size, user_id=user_id)
        reservation_id = "res-" + uuid.uuid4().hex
        timestamp = now_local()
        fee_basis = unit["fee_basis"]
        if fee_basis == "PER_SLOT":
            total_fee = unit["fee_amount"] * body.slot_count
        elif fee_basis == "PER_PERSON":
            total_fee = unit["fee_amount"] * body.party_size * body.slot_count
        else:
            total_fee = 0
        payment_mode = os.getenv("PAYMENT_MODE", "sandbox").strip().lower()
        if total_fee and payment_mode != "sandbox":
            reject(503, "PAYMENT_MODE_UNAVAILABLE", "Pembayaran simulasi sedang tidak diaktifkan.")
        status = "PENDING_PAYMENT" if total_fee else "CONFIRMED"
        db.execute("""INSERT INTO reservations
            (id,user_id,unit_id,start_utc,end_utc,status,created_at,updated_at,slot_count,party_size,source,reschedule_count,total_fee)
            VALUES (?,?,?,?,?,?,?,?,?,?, 'APP',0,?)""",
            (reservation_id, user_id, unit["id"], utc_text(item_slots[0][0]), utc_text(item_slots[-1][1]), status,
             timestamp, timestamp, body.slot_count, body.party_size, total_fee))
        try:
            store_items(db, reservation_id, unit, item_slots, body.party_size)
        except sqlite3.IntegrityError:
            reject(409, "SLOT_UNAVAILABLE", "Salah satu slot sudah dipesan.")
        payment = None
        if total_fee:
            policy = policy_for(db, unit["id"])
            hold_minutes = int(policy["payment_hold_minutes"] if policy else 15)
            expires_at = (datetime.now(timezone.utc) + timedelta(minutes=hold_minutes)).isoformat(timespec="seconds")
            payment_id = "pay-" + uuid.uuid4().hex
            reference_code = "SIM-" + uuid.uuid4().hex[:12].upper()
            db.execute("""INSERT INTO payments
                (id,reservation_id,amount,status,channel,reference_code,created_at,expires_at)
                VALUES (?,?,?,'PENDING','SANDBOX',?,?,?)""",
                (payment_id, reservation_id, total_fee, reference_code, timestamp, expires_at))
            payment = {"id": payment_id, "status": "PENDING", "channel": "SANDBOX",
                       "reference_code": reference_code, "expires_at": expires_at}
        db.execute("UPDATE facilities SET updated_at=? WHERE id=?", (timestamp, unit["facility_id"]))
        audit(db, user_id, "reservation.booked", "reservation", reservation_id,
              {"unit_id": unit["id"], "slot_count": body.slot_count, "party_size": body.party_size,
               "total_fee": total_fee, "status": status,
               "starts_utc": [utc_text(slot[0]) for slot in item_slots]}, timestamp)
    return {"id": reservation_id, "facility_id": unit["facility_id"], "facility_name": unit["facility_name"],
            "unit_id": unit["id"], "unit_name": unit["name"], "start": item_slots[0][0].isoformat(timespec="seconds"),
            "end": item_slots[-1][1].isoformat(timespec="seconds"), "status": status, "created_at": timestamp,
            "slot_count": body.slot_count, "party_size": body.party_size, "total_fee": total_fee, "payment": payment}


@router.get("/reservations/me")
def mine(user_id: str = Depends(current_user)):
    with connection() as db:
        expire_unpaid(db)
        rows = db.execute("""SELECT r.*,u.timezone,u.name AS unit_name,u.facility_id,
            COALESCE(p.max_reschedules,2) AS max_reschedules,f.name AS facility_name
            FROM reservations r JOIN bookable_units u ON u.id=r.unit_id JOIN facilities f ON f.id=u.facility_id
            LEFT JOIN unit_booking_policies p ON p.unit_id=u.id
            WHERE r.user_id=? ORDER BY r.start_utc DESC""", (user_id,)).fetchall()
    return {"items": [reservation_body(row) for row in rows]}


@router.get("/me/quota")
def my_quota(user_id: str = Depends(current_user)):
    now = datetime.now(JAKARTA)
    monday = now.date() - timedelta(days=now.weekday())
    start = utc_text(datetime.combine(monday, time.min, JAKARTA))
    end = utc_text(datetime.combine(monday + timedelta(days=7), time.min, JAKARTA))
    result = []
    with connection() as db:
        expire_unpaid(db)
        for category in QUOTA_CATEGORIES:
            limits = db.execute("""SELECT max_active_per_week FROM unit_booking_policies p
                JOIN bookable_units u ON u.id=p.unit_id WHERE u.quota_category=? AND p.max_active_per_week IS NOT NULL""",
                (category,)).fetchall()
            limit = min((row[0] for row in limits), default=None)
            used = db.execute("""SELECT count(DISTINCT r.id) FROM reservations r
                JOIN bookable_units u ON u.id=r.unit_id WHERE r.user_id=? AND u.quota_category=?
                AND r.status IN ('CONFIRMED','PENDING_PAYMENT') AND r.start_utc>=? AND r.start_utc<?""",
                (user_id, category, start, end)).fetchone()[0]
            result.append({"category": category, "used": used, "limit": limit,
                           "remaining": None if limit is None else max(0, limit - used)})
    return {"week_start": monday.isoformat(), "categories": result}


@router.post("/reservations/{reservation_id}/cancel")
def cancel(reservation_id: str, body: Cancellation | None = None, user_id: str = Depends(current_user)):
    reason = body.reason.strip() if body else ""
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        expire_unpaid(db)
        db.commit()
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("""SELECT r.*,u.facility_id FROM reservations r JOIN bookable_units u ON u.id=r.unit_id
            WHERE r.id=? AND r.user_id=?""", (reservation_id, user_id)).fetchone()
        if row is None:
            reject(404, "NOT_FOUND", "Reservasi tidak ditemukan.")
        if row["status"] not in {"CONFIRMED", "PENDING_PAYMENT"} or datetime.fromisoformat(row["start_utc"]) <= datetime.now(timezone.utc):
            reject(409, "CANNOT_CANCEL", "Reservasi tidak dapat dibatalkan.")
        payment = db.execute("SELECT * FROM payments WHERE reservation_id=?", (reservation_id,)).fetchone()
        refund_required = bool(payment and payment["status"] == "PAID")
        timestamp = now_local()
        previous_status = row["status"]
        db.execute("UPDATE reservations SET status='CANCELLED_BY_USER',cancel_reason=?,refund_required=?,updated_at=? WHERE id=?",
                   (reason, int(refund_required), timestamp, reservation_id))
        if payment and payment["status"] == "PENDING":
            db.execute("UPDATE payments SET status='CANCELLED' WHERE id=?", (payment["id"],))
        db.execute("UPDATE reservation_items SET exclusive_slot_key=NULL WHERE reservation_id=?", (reservation_id,))
        db.execute("UPDATE facilities SET updated_at=? WHERE id=?", (timestamp, row["facility_id"]))
        refund_note = "Pengembalian diproses instansi melalui kanal resmi di luar aplikasi." if refund_required else None
        audit(db, user_id, "reservation.cancelled", "reservation", reservation_id,
              {"previous_status": previous_status, "reason": reason, "refund_required": refund_required,
               "refund_note": refund_note}, timestamp)
    return {"id": reservation_id, "status": "CANCELLED_BY_USER", "reason": reason,
            "refund_required": refund_required, "refund_note": refund_note}


@router.post("/reservations/{reservation_id}/reschedule")
def reschedule(reservation_id: str, body: Booking, user_id: str = Depends(current_user)):
    if body.start.utcoffset() is None:
        reject(400, "INVALID_REQUEST", "Waktu harus menyertakan zona waktu.")
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        expire_unpaid(db)
        db.commit()
        db.execute("BEGIN IMMEDIATE")
        previous = db.execute("""SELECT r.*,u.facility_id AS previous_facility_id,COALESCE(p.max_reschedules,2) AS max_reschedules
            FROM reservations r JOIN bookable_units u ON u.id=r.unit_id
            LEFT JOIN unit_booking_policies p ON p.unit_id=u.id WHERE r.id=? AND r.user_id=?""",
            (reservation_id, user_id)).fetchone()
        if previous is None:
            reject(404, "NOT_FOUND", "Reservasi tidak ditemukan.")
        if previous["status"] != "CONFIRMED" or datetime.fromisoformat(previous["start_utc"]) <= datetime.now(timezone.utc):
            reject(409, "CANNOT_RESCHEDULE", "Reservasi tidak dapat diubah.")
        if previous["reschedule_count"] >= previous["max_reschedules"]:
            reject(409, "RESCHEDULE_LIMIT_REACHED", "Batas pemindahan jadwal telah tercapai.")
        if body.unit_id != previous["unit_id"]:
            reject(400, "INVALID_REQUEST", "Pemindahan jadwal hanya dapat dilakukan pada unit yang sama.")
        unit = unit_query(db, body.unit_id)
        if unit is None:
            reject(404, "NOT_FOUND", "Unit tidak ditemukan.")
        payment = db.execute("SELECT status,amount FROM payments WHERE reservation_id=?", (reservation_id,)).fetchone()
        if unit["fee_basis"] == "PER_SLOT":
            revised_fee = unit["fee_amount"] * body.slot_count
        elif unit["fee_basis"] == "PER_PERSON":
            revised_fee = unit["fee_amount"] * body.party_size * body.slot_count
        else:
            revised_fee = 0
        if payment and payment["status"] == "PAID" and revised_fee != payment["amount"]:
            reject(409, "PAYMENT_REPRICE_REQUIRED", "Biaya jadwal baru berbeda; jadwal berbayar tidak diubah tanpa pembayaran ulang resmi.")
        if not payment and revised_fee:
            reject(409, "PAYMENT_REQUIRED", "Jadwal tujuan berbayar; buat reservasi baru untuk memulai pembayaran simulasi.")
        local, item_slots = validate_requested_slots(db, unit, body.start, body.slot_count, body.party_size,
                                                     exclude_id=reservation_id, user_id=user_id)
        timestamp = now_local()
        db.execute("DELETE FROM reservation_items WHERE reservation_id=?", (reservation_id,))
        try:
            store_items(db, reservation_id, unit, item_slots, body.party_size)
        except sqlite3.IntegrityError:
            reject(409, "SLOT_UNAVAILABLE", "Salah satu slot sudah dipesan.")
        db.execute("""UPDATE reservations SET start_utc=?,end_utc=?,slot_count=?,party_size=?,
            reschedule_count=reschedule_count+1,updated_at=? WHERE id=?""",
            (utc_text(item_slots[0][0]), utc_text(item_slots[-1][1]), body.slot_count, body.party_size, timestamp, reservation_id))
        db.execute("UPDATE facilities SET updated_at=? WHERE id=?", (timestamp, unit["facility_id"]))
        audit(db, user_id, "reservation.rescheduled", "reservation", reservation_id,
              {"previous_start_utc": previous["start_utc"], "starts_utc": [utc_text(slot[0]) for slot in item_slots]}, timestamp)
    return {"id": reservation_id, "unit_id": unit["id"], "start": local.isoformat(timespec="seconds"),
            "end": item_slots[-1][1].isoformat(timespec="seconds"), "status": "CONFIRMED",
            "slot_count": body.slot_count, "reschedules_remaining": max(0, previous["max_reschedules"] - previous["reschedule_count"] - 1)}


@router.get("/reservations/{reservation_id}/payment")
def get_reservation_payment(reservation_id: str, user_id: str = Depends(current_user)):
    with connection() as db:
        expire_unpaid(db)
        row = db.execute("""SELECT p.*,r.status AS reservation_status FROM payments p
            JOIN reservations r ON r.id=p.reservation_id
            WHERE p.reservation_id=? AND r.user_id=?""", (reservation_id, user_id)).fetchone()
    if row is None:
        reject(404, "NOT_FOUND", "Pembayaran tidak ditemukan untuk reservasi ini.")
    return {"id": row["id"], "reservation_id": reservation_id, "amount": row["amount"],
            "status": row["status"], "channel": row["channel"], "reference_code": row["reference_code"],
            "created_at": row["created_at"], "expires_at": row["expires_at"], "paid_at": row["paid_at"],
            "server_time": utc_now_text(),
            "reservation_status": row["reservation_status"],
            "label": "Mode simulasi, tidak ada uang yang diproses"}


@router.post("/payments/{payment_id}/confirm")
def confirm_sandbox_payment(payment_id: str, user_id: str = Depends(current_user)):
    if os.getenv("PAYMENT_MODE", "sandbox").strip().lower() != "sandbox":
        reject(503, "PAYMENT_MODE_UNAVAILABLE", "Konfirmasi simulasi pembayaran sedang dinonaktifkan.")
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        expire_unpaid(db)
        db.commit()
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("""SELECT p.*,r.user_id,r.status AS reservation_status FROM payments p
            JOIN reservations r ON r.id=p.reservation_id WHERE p.id=? AND r.user_id=?""",
            (payment_id, user_id)).fetchone()
        if row is None:
            reject(404, "NOT_FOUND", "Pembayaran tidak ditemukan.")
        if row["status"] == "PAID":
            return {"payment_id": payment_id, "status": "PAID", "reservation_id": row["reservation_id"],
                    "reservation_status": row["reservation_status"], "amount": row["amount"],
                    "label": "Mode simulasi, tidak ada uang yang diproses"}
        if row["status"] != "PENDING" or row["reservation_status"] != "PENDING_PAYMENT":
            reject(409, "PAYMENT_NOT_PENDING", "Pembayaran tidak lagi menunggu konfirmasi.")
        timestamp_utc = utc_now_text()
        if row["expires_at"] <= timestamp_utc:
            expire_unpaid(db)
            reject(409, "PAYMENT_EXPIRED", "Waktu tahan slot habis. Buat reservasi baru untuk memilih slot lain.")
        paid_at = now_local()
        db.execute("UPDATE payments SET status='PAID',paid_at=? WHERE id=? AND status='PENDING'", (paid_at, payment_id))
        db.execute("UPDATE reservations SET status='CONFIRMED',updated_at=? WHERE id=? AND status='PENDING_PAYMENT'",
                   (paid_at, row["reservation_id"]))
        audit(db, user_id, "payment.sandbox_confirmed", "payment", payment_id,
              {"reservation_id": row["reservation_id"], "amount": row["amount"], "channel": "SANDBOX"}, paid_at)
    return {"payment_id": payment_id, "status": "PAID", "reservation_id": row["reservation_id"],
            "reservation_status": "CONFIRMED", "amount": row["amount"],
            "label": "Mode simulasi, tidak ada uang yang diproses"}
