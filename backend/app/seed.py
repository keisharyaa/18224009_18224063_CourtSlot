import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from .db import connection, initialize
from .security import hash_password

TZ = "Asia/Jakarta"


def _hours(opens: str, closes: str, *, sunday_closed: bool = False) -> dict:
    schedule = {day: {"opens": opens, "closes": closes} for day in
                ("mon", "tue", "wed", "thu", "fri", "sat", "sun")}
    if sunday_closed:
        schedule["sun"] = None
    return schedule


# Synthetic pilot data. Public facility types deliberately stay within the
# values illustrated by the partner contract until its owner confirms the enum.
FACILITY_DATA = (
    ("fac-bandung-taman-cibeunying", "Taman Cibeunying", "park", "Bandung", "Jl. Taman Cibeunying, Bandung", -6.9008, 107.6204, "open", "Dinas Pertamanan", "Cibeunying", "022-0000-0101", "Taman kota dengan pavilion, area piknik, dan amfiteater.", _hours("06:00", "18:00")),
    ("fac-bandung-taman-selatan", "Taman Kota Selatan", "park", "Bandung", "Jl. Taman Selatan, Bandung", -6.9380, 107.6152, "open", "Dinas Pertamanan", "Lengkong", "022-0000-0102", "Ruang hijau untuk kegiatan warga dan yoga.", _hours("06:00", "18:00")),
    ("fac-bandung-lapangan", "GOR Kota Pilot Timur", "sports_field", "Bandung", "Jl. Cempaka No. 10, Bandung", -6.9175, 107.6191, "open", "Dinas Olahraga", "Batununggal", "022-0000-0103", "Gelanggang olahraga dengan lapangan multi-cabang.", _hours("06:00", "22:00")),
    ("fac-bandung-kolam", "Kolam Renang Kota", "sports_field", "Bandung", "Jl. Kolam Raya, Bandung", -6.9142, 107.6401, "open", "Dinas Olahraga", "Arcamanik", "022-0000-0104", "Kolam latihan dan rekreasi keluarga.", _hours("06:00", "20:00")),
    ("fac-bandung-arena-barat", "Arena Terbuka Barat", "sports_field", "Bandung", "Jl. Arena Barat, Bandung", -6.8954, 107.5751, "open", "Dinas Olahraga", "Sukajadi", "022-0000-0105", "Ruang olahraga luar ruang.", _hours("06:00", "20:00")),
    ("fac-bandung-perpustakaan", "Perpustakaan Kota Pusat", "library", "Bandung", "Jl. Melati No. 5, Bandung", -6.9147, 107.6098, "open", "Dinas Perpustakaan", "Sumur Bandung", "022-0000-0106", "Perpustakaan kota dengan ruang baca, komputer, anak, dan diskusi.", _hours("08:00", "20:00", sunday_closed=True)),
    ("fac-bandung-perpus-barat", "Perpustakaan Cabang Barat", "library", "Bandung", "Jl. Cabang Barat, Bandung", -6.8877, 107.5861, "open", "Dinas Perpustakaan", "Sukajadi", "022-0000-0107", "Perpustakaan cabang dan ruang diskusi.", _hours("08:00", "17:00", sunday_closed=True)),
    ("fac-bandung-gedung", "Gedung Serbaguna Kota", "park", "Bandung", "Jl. Gedung Kota, Bandung", -6.9211, 107.6103, "open", "Setda", "Sumur Bandung", "022-0000-0108", "Aula dan ruang rapat untuk kegiatan publik.", _hours("07:00", "22:00")),
    ("fac-bandung-balai", "Balai Warga Kecamatan Tengah", "park", "Bandung", "Jl. Kecamatan Tengah, Bandung", -6.9252, 107.6238, "open", "Kecamatan", "Regol", "022-0000-0109", "Ruang kegiatan dan musyawarah warga.", _hours("08:00", "21:00")),
    ("fac-bandung-kreatif", "Pusat Kreatif dan Budaya", "park", "Bandung", "Jl. Kreatif, Bandung", -6.9098, 107.6280, "open", "Dinas Kebudayaan", "Cibeunying", "022-0000-0110", "Studio seni, galeri, dan teater mini.", _hours("09:00", "21:00")),
    ("fac-bandung-coworking", "Co-working Publik Kota", "library", "Bandung", "Jl. Kominfo, Bandung", -6.9072, 107.6150, "open", "Dinas Kominfo/UMKM", "Cibeunying", "022-0000-0111", "Ruang kerja bersama dan studio podcast.", _hours("08:00", "21:00")),
    ("fac-bandung-kafe-taman", "Kafe Publik Taman Cibeunying", "park", "Bandung", "Area Taman Cibeunying, Bandung", -6.9010, 107.6208, "open", "Operator Mitra", "Cibeunying", "022-0000-0112", "Kafe publik di area taman (data uji).", _hours("07:00", "20:00")),
    ("fac-bandung-kafe-perpus", "Kafe Publik Perpustakaan Pusat", "library", "Bandung", "Area Perpustakaan Kota Pusat, Bandung", -6.9144, 107.6100, "open", "Operator Mitra", "Sumur Bandung", "022-0000-0113", "Kafe publik di area perpustakaan (data uji).", _hours("08:00", "19:00", sunday_closed=True)),
    ("fac-bandung-demo-closed", "Fasilitas Demo Ditutup", "park", "Bandung", "Jl. Demo, Bandung", -6.9301, 107.6021, "closed", "Dinas Pertamanan", "Regol", "022-0000-0114", "Fasilitas berstatus tutup untuk demonstrasi API.", _hours("07:00", "18:00")),
    # Keep the original demo facility identifier available to existing clients.
    ("fac-bandung-taman", "Taman Kenanga", "park", "Bandung", "Jl. Kenanga No. 3, Bandung", -6.9231, 107.6342, "open", "Dinas Pertamanan", "Cibeunying", "022-0000-0115", "Taman kota untuk kegiatan santai.", _hours("06:00", "18:00")),
)


def _unit(unit_id, facility_id, name, model="EXCLUSIVE_SLOT", capacity=1, opens="07:00", closes="21:00",
          quota="OLAHRAGA", max_people=1, max_slots=1, max_duration=60, fee=0, basis="FREE", description=""):
    if model == "EXCLUSIVE_SLOT":
        capacity = 1
    return (unit_id, facility_id, name, model, capacity, opens, closes, max_people, max_slots,
            max_duration, quota, fee, basis, description or f"Unit {name} untuk pemakaian publik.")


UNIT_DATA = (
    _unit("unit-cibeunying-pavilion-a", "fac-bandung-taman-cibeunying", "Pavilion A", quota="TAMAN_GEDUNG", fee=25000, basis="PER_SLOT"),
    _unit("unit-cibeunying-pavilion-b", "fac-bandung-taman-cibeunying", "Pavilion B", quota="TAMAN_GEDUNG"),
    _unit("unit-cibeunying-piknik", "fac-bandung-taman-cibeunying", "Area Piknik Utara", "CAPACITY_BASED", 40, "07:00", "17:00", "TAMAN_GEDUNG", 40),
    _unit("unit-cibeunying-amfiteater", "fac-bandung-taman-cibeunying", "Amfiteater", quota="TAMAN_GEDUNG", max_people=100, max_slots=4, max_duration=240, fee=100000, basis="PER_SLOT"),
    _unit("unit-taman-selatan-pendopo", "fac-bandung-taman-selatan", "Pendopo Seni", quota="TAMAN_GEDUNG", max_people=60, fee=40000, basis="PER_SLOT"),
    _unit("unit-taman-selatan-yoga", "fac-bandung-taman-selatan", "Area Yoga Pagi", "CAPACITY_BASED", 25, "06:00", "10:00", "OLAHRAGA", 25),
    _unit("unit-bandung-lapangan-1", "fac-bandung-lapangan", "Lapangan basket 1", quota="OLAHRAGA", fee=15000, basis="PER_SLOT"),
    *[_unit(f"unit-gor-basket-{i}", "fac-bandung-lapangan", f"Basket {i}", quota="OLAHRAGA", fee=15000, basis="PER_SLOT") for i in range(1, 3)],
    _unit("unit-gor-futsal", "fac-bandung-lapangan", "Futsal", quota="OLAHRAGA", max_people=14, fee=45000, basis="PER_SLOT"),
    *[_unit(f"unit-gor-badminton-{i}", "fac-bandung-lapangan", f"Badminton {i}", quota="OLAHRAGA", fee=10000, basis="PER_SLOT") for i in range(1, 4)],
    *[_unit(f"unit-gor-tenis-{i}", "fac-bandung-lapangan", f"Tenis {i}", quota="OLAHRAGA", fee=20000, basis="PER_SLOT") for i in range(1, 3)],
    _unit("unit-kolam-dewasa", "fac-bandung-kolam", "Kolam Dewasa", "CAPACITY_BASED", 40, "06:00", "20:00", "OLAHRAGA", 40, fee=5000, basis="PER_PERSON"),
    _unit("unit-kolam-anak", "fac-bandung-kolam", "Kolam Anak", "CAPACITY_BASED", 20, "07:00", "18:00", "OLAHRAGA", 20, fee=3000, basis="PER_PERSON"),
    _unit("unit-kolam-lintasan", "fac-bandung-kolam", "Lintasan Latihan", "CAPACITY_BASED", 8, "06:00", "10:00", "OLAHRAGA", 8, fee=7000, basis="PER_PERSON"),
    _unit("unit-arena-skatepark", "fac-bandung-arena-barat", "Skatepark", "CAPACITY_BASED", 25, "07:00", "19:00", "OLAHRAGA", 25),
    _unit("unit-arena-voli", "fac-bandung-arena-barat", "Voli Pasir", quota="OLAHRAGA", max_people=12),
    _unit("unit-perpus-ruang-baca-umum", "fac-bandung-perpustakaan", "Ruang Baca Umum", "CAPACITY_BASED", 40, "08:00", "20:00", "RUANG_BACA", 40),
    _unit("unit-perpus-komputer", "fac-bandung-perpustakaan", "Ruang Komputer", "CAPACITY_BASED", 15, "08:00", "20:00", "RUANG_BACA", 15),
    _unit("unit-perpus-anak", "fac-bandung-perpustakaan", "Ruang Anak", "CAPACITY_BASED", 20, "08:00", "18:00", "RUANG_BACA", 20),
    *[_unit(f"unit-perpus-diskusi-{i}", "fac-bandung-perpustakaan", f"Ruang Diskusi {i}", quota="RUANG_BACA", max_people=8, max_slots=3, max_duration=180) for i in range(1, 4)],
    _unit("unit-perpus-barat-baca", "fac-bandung-perpus-barat", "Ruang Baca", "CAPACITY_BASED", 24, "08:00", "17:00", "RUANG_BACA", 24),
    _unit("unit-perpus-barat-diskusi", "fac-bandung-perpus-barat", "Ruang Diskusi 1", quota="RUANG_BACA", max_people=8, max_slots=3, max_duration=180),
    _unit("unit-gedung-aula", "fac-bandung-gedung", "Aula Utama", quota="TAMAN_GEDUNG", max_people=300, max_slots=8, max_duration=480, fee=250000, basis="PER_SLOT"),
    *[_unit(f"unit-gedung-rapat-{letter.lower()}", "fac-bandung-gedung", f"Ruang Rapat {letter}", quota="TAMAN_GEDUNG", max_people=20, fee=25000, basis="PER_SLOT") for letter in ("A", "B")],
    _unit("unit-gedung-pelatihan", "fac-bandung-gedung", "Ruang Pelatihan", quota="TAMAN_GEDUNG", max_people=40, max_slots=6, max_duration=360, fee=75000, basis="PER_SLOT"),
    _unit("unit-balai-aula", "fac-bandung-balai", "Aula Balai Warga", quota="TAMAN_GEDUNG", max_people=80, max_slots=6, max_duration=360),
    _unit("unit-balai-musyawarah", "fac-bandung-balai", "Ruang Musyawarah", quota="TAMAN_GEDUNG", max_people=25, max_slots=4, max_duration=240),
    *[_unit(f"unit-kreatif-{slug}", "fac-bandung-kreatif", label, quota="TAMAN_GEDUNG", max_people=30, fee=20000, basis="PER_SLOT") for slug, label in (("tari", "Studio Tari"), ("musik", "Studio Musik"), ("galeri", "Galeri Pamer"), ("teater", "Teater Mini"))],
    _unit("unit-coworking-meja", "fac-bandung-coworking", "Meja Kerja Bersama", "CAPACITY_BASED", 30, "08:00", "21:00", None, 30),
    _unit("unit-coworking-podcast", "fac-bandung-coworking", "Studio Podcast", quota=None, max_people=8, fee=30000, basis="PER_SLOT"),
    _unit("unit-kafe-taman-indoor", "fac-bandung-kafe-taman", "Meja Indoor", "CAPACITY_BASED", 30, "07:00", "20:00", None, 30, fee=10000, basis="PER_PERSON"),
    _unit("unit-kafe-taman-teras", "fac-bandung-kafe-taman", "Teras", "CAPACITY_BASED", 20, "07:00", "20:00", None, 20),
    _unit("unit-kafe-perpus-meja", "fac-bandung-kafe-perpus", "Meja Kafe", "CAPACITY_BASED", 24, "08:00", "19:00", None, 24, fee=10000, basis="PER_PERSON"),
    _unit("unit-demo-closed", "fac-bandung-demo-closed", "Unit Demo Tutup", quota="TAMAN_GEDUNG"),
    _unit("unit-bandung-pavilion-1", "fac-bandung-taman", "Pavilion Legacy", quota="TAMAN_GEDUNG"),
    _unit("unit-bandung-ruang-baca-1", "fac-bandung-perpustakaan", "Ruang Baca 1", quota="RUANG_BACA"),
    _unit("unit-bandung-ruang-baca-capacity", "fac-bandung-perpustakaan", "Ruang Baca Bersama", "CAPACITY_BASED", 8, "08:00", "17:00", "RUANG_BACA", 8),
)


def seed(path: Path | None = None) -> None:
    initialize(path)
    now = datetime.now(ZoneInfo(TZ)).isoformat(timespec="seconds")
    with connection(path) as db:
        for row in FACILITY_DATA:
            (facility_id, name, facility_type, city, address, lat, lon, status, agency, district,
             contact, description, hours) = row
            db.execute("""INSERT OR IGNORE INTO facilities
                (id,name,type,city,address,lat,lon,status,updated_at,agency,district,contact,description,image_url,operating_hours_json)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (facility_id, name, facility_type, city, address, lat, lon, status, now, agency, district,
                 contact, description, f"https://placehold.co/800x480?text={facility_id}", json.dumps(hours, separators=(",", ":"))))
            db.execute("""UPDATE facilities SET agency=?,district=?,contact=?,description=?,image_url=?,operating_hours_json=?
                WHERE id=? AND description='' AND agency='Instansi Kota Pilot' AND district='' AND contact=''
                  AND image_url='' AND operating_hours_json='{}'""",
                (agency, district, contact, description, f"https://placehold.co/800x480?text={facility_id}",
                 json.dumps(hours, separators=(",", ":")), facility_id))

        for unit in UNIT_DATA:
            (unit_id, facility_id, name, model, capacity, opens, closes, max_people, max_slots,
             max_duration, quota, fee, basis, description) = unit
            db.execute("""INSERT OR IGNORE INTO bookable_units
                (id,facility_id,name,booking_model,slot_minutes,capacity,opens_at,closes_at,timezone,
                 description,max_participants,max_slots_per_reservation,max_duration_minutes,quota_category,
                 fee_amount,fee_basis,fee_exemption_label)
                VALUES (?,?,?,?,60,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (unit_id, facility_id, name, model, capacity, opens, closes, TZ, description, max_people,
                 max_slots, max_duration, quota, fee, basis, None))
            db.execute("""UPDATE bookable_units SET description=?,max_participants=?,max_slots_per_reservation=?,
                max_duration_minutes=?,quota_category=?,fee_amount=?,fee_basis=? WHERE id=? AND description=''
                  AND max_participants=1 AND max_slots_per_reservation=1 AND max_duration_minutes=60
                  AND quota_category IS NULL AND fee_amount=0 AND fee_basis='FREE' AND fee_exemption_label IS NULL""",
                (description, max_people, max_slots, max_duration, quota, fee, basis, unit_id))
            db.execute("""INSERT OR IGNORE INTO unit_booking_policies
                (unit_id,max_advance_days,max_active_per_week,min_start_minutes,max_reschedules,cancellation_free_minutes)
                VALUES (?,14,2,120,2,120)""", (unit_id,))

        # Relative fixture: one next-week maintenance closure and one relative holiday.
        # These dates are created only if absent and are not fixed in the repository.
        from datetime import date, timedelta
        next_week = date.today() + timedelta(days=7)
        closure_unit = "unit-cibeunying-pavilion-b"
        db.execute("""INSERT OR IGNORE INTO unit_closures
            (id,unit_id,closure_date,starts_at,ends_at,reason) VALUES (?,?,?,?,?,?)""",
            ("closure-seed-maintenance", closure_unit, next_week.isoformat(), None, None, "Pemeliharaan terjadwal (data uji)"))
        db.execute("""INSERT OR IGNORE INTO unit_booking_holidays (unit_id,holiday_date,reason)
            VALUES (?,?,?)""", ("unit-bandung-ruang-baca-1", (date.today() + timedelta(days=14)).isoformat(), "Hari libur demo (data uji)"))

        # One synthetic capacity reservation makes a real `full` slot visible in demo reads.
        demo_user = "usr-seed-capacity-demo"
        if db.execute("SELECT 1 FROM users WHERE id=?", (demo_user,)).fetchone() is None:
            db.execute("INSERT INTO users (id,name,email,password_hash,created_at) VALUES (?,?,?,?,?)",
                       (demo_user, "Warga Uji Kota", "warga-kapasitas@example.test",
                        hash_password("Demo-CourtSlot-2026!"), now))
        sample_day = date.today() + timedelta(days=3)
        if sample_day.weekday() == 6:
            sample_day += timedelta(days=1)
        sample_start = datetime.combine(sample_day, datetime.strptime("16:00", "%H:%M").time(), ZoneInfo(TZ))
        sample_end = sample_start + timedelta(minutes=60)
        reservation_id = "res-seed-capacity-full"
        db.execute("""INSERT OR IGNORE INTO reservations
            (id,user_id,unit_id,start_utc,end_utc,status,created_at,updated_at,slot_count,party_size,source,reschedule_count)
            VALUES (?,?,?,?,?,'CONFIRMED',?,?,1,40,'APP',0)""",
            (reservation_id, demo_user, "unit-perpus-ruang-baca-umum",
             sample_start.astimezone(ZoneInfo("UTC")).isoformat(timespec="seconds"),
             sample_end.astimezone(ZoneInfo("UTC")).isoformat(timespec="seconds"), now, now))
        db.execute("""INSERT OR IGNORE INTO reservation_items
            (id,reservation_id,unit_id,start_utc,end_utc,party_size,exclusive_slot_key)
            VALUES (?,?,?,?,?,40,NULL)""",
            ("item-seed-capacity-full", reservation_id, "unit-perpus-ruang-baca-umum",
             sample_start.astimezone(ZoneInfo("UTC")).isoformat(timespec="seconds"),
             sample_end.astimezone(ZoneInfo("UTC")).isoformat(timespec="seconds")))


if __name__ == "__main__":
    seed()
