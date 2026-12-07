"""Sandbox payment holds and idempotent expiry handling."""
import json
from datetime import datetime, timezone


def utc_now_text() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def expire_unpaid(db, now: datetime | None = None) -> list[str]:
    """Expire due holds once and release their reservation items."""
    current = now or datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    timestamp = current.astimezone(timezone.utc).isoformat(timespec="seconds")
    rows = db.execute(
        """SELECT p.id,p.reservation_id,r.unit_id,u.facility_id FROM payments p
           JOIN reservations r ON r.id=p.reservation_id
           JOIN bookable_units u ON u.id=r.unit_id
           WHERE p.status='PENDING' AND p.expires_at<=? AND r.status='PENDING_PAYMENT'""",
        (timestamp,),
    ).fetchall()
    expired = []
    for row in rows:
        changed = db.execute(
            "UPDATE payments SET status='EXPIRED' WHERE id=? AND status='PENDING'",
            (row["id"],),
        ).rowcount
        if not changed:
            continue
        db.execute(
            "UPDATE reservations SET status='EXPIRED_UNPAID',updated_at=? WHERE id=? AND status='PENDING_PAYMENT'",
            (timestamp, row["reservation_id"]),
        )
        db.execute(
            "UPDATE reservation_items SET exclusive_slot_key=NULL WHERE reservation_id=?",
            (row["reservation_id"],),
        )
        db.execute("UPDATE facilities SET updated_at=? WHERE id=?", (timestamp, row["facility_id"]))
        db.execute(
            """INSERT INTO audit_events
               (actor_id,event_type,entity_type,entity_id,details_json,occurred_at)
               VALUES (NULL,'payment.hold_expired','reservation',?,?,?)""",
            (row["reservation_id"], json.dumps({"payment_id": row["id"]}, separators=(",", ":")), timestamp),
        )
        expired.append(row["reservation_id"])
    return expired
