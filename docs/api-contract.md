# CourtSlot API contract (audit source)

Historical audit basis: source as present on 2026-11-26. Implementation was extended on 2026-12-07; see the v4 update below for current additive internal routes. The FastAPI app exposes Swagger UI at `/api/docs`, ReDoc at `/api/redoc`, and generated OpenAPI JSON at `/api/openapi.json` when running. The three public partner endpoints remain fixed.

Base path: local development commonly `http://127.0.0.1:8000`; production URL is **NOT VERIFIED**. Timestamps are ISO 8601. Internal and partner authentication are separate. No partner credential belongs in a mobile app.

## Endpoint inventory

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | None | DB-backed health check |
| POST | `/api/v1/auth/register` | None | Register citizen account |
| POST | `/api/v1/auth/login` | None | Issue bearer token |
| GET | `/api/v1/facilities` | None | Internal facility list |
| GET | `/api/v1/facilities/{facility_id}` | None | Facility and bookable units |
| GET | `/api/v1/units/{unit_id}/slots?date=YYYY-MM-DD` | None | Unit slots for local date |
| POST | `/api/v1/reservations` | JWT Bearer | Book a slot |
| GET | `/api/v1/reservations/me` | JWT Bearer | Current user's reservations |
| POST | `/api/v1/reservations/{reservation_id}/cancel` | JWT Bearer | Cancel own future reservation |
| GET | `/api/public/facilities` | `X-API-Key` | Partner facility catalogue |
| GET | `/api/public/facilities/{facility_id}` | `X-API-Key` | Partner facility detail |
| GET | `/api/public/facilities/{facility_id}/availability` | `X-API-Key` | Partner availability window |

The three `/api/public/...` routes are fixed partner contracts and must remain unchanged.

## Internal API

### `POST /api/v1/auth/register`

Body: `{"name":"...","email":"...","password":"..."}`. Pydantic constraints: name 1–100 chars, email 3–254 chars (additional simple `@` and dotted-domain check), password 8–128 chars. Email is trimmed and lowercased; name is trimmed.

201: `{"id":"usr-<uuid-hex>","name":"...","email":"..."}`. Errors: 400 `INVALID_REQUEST` for the additional email check; 409 `EMAIL_IN_USE`; 422 FastAPI validation response (`detail`) for schema-invalid body. A database failure can surface as 500; exact response is framework-default and NOT VERIFIED.

### `POST /api/v1/auth/login`

Body: `{"email":"...","password":"..."}` (no explicit Pydantic field bounds). Email is trimmed/lowercased for lookup.

200: `{"access_token":"<signed-token>","token_type":"bearer","expires_in":3600}`. Errors: 401 `INVALID_CREDENTIALS`; 422 malformed body; 503 `SOURCE_UNAVAILABLE` if `COURTSLOT_TOKEN_SECRET` is absent or shorter than 32 characters.

### `GET /api/v1/facilities`

No parameters. 200: `{"items":[Facility,...]}`. Facility shape: `{"id":"...","name":"...","type":"...","address":"...","location":{"lat":number,"lon":number}|null,"status":"open|closed","detail_url":null,"updated_at":"..."}`. Ordered by name. Empty result is `{"items":[]}`.

### `GET /api/v1/facilities/{facility_id}`

No query/body. 200 returns Facility fields plus `"units":[{"id":"...","name":"...","slot_minutes":integer}]`. 404 `NOT_FOUND` when facility is absent. The unit list is ordered by name.

### `GET /api/v1/units/{unit_id}/slots`

Required query `date` as a date (`YYYY-MM-DD`). No auth. 200: `{"items":[{"start":"ISO datetime with unit zone","end":"ISO datetime with unit zone","status":"available|full|closed"},...]}`. Generates complete slots from opening to closing time. A confirmed reservation marks a slot `full`; a closed facility marks it `closed`. 404 `NOT_FOUND` for absent unit; malformed/missing date returns 422 `detail`. Hours and timezone come from unit storage.

### `POST /api/v1/reservations`

Requires `Authorization: Bearer <token>`. Body: `{"unit_id":"...","start":"ISO datetime with explicit UTC offset"}`. 201: `{"id":"res-<uuid-hex>","unit_id":"...","start":"...","end":"...","status":"CONFIRMED"}`.

Rules implemented: start must be future; facility must be open; requested start must align to an operating slot boundary, and a full slot must fit within opening hours. Booking is serialized with SQLite `BEGIN IMMEDIATE`; a partial unique index permits only one `CONFIRMED` reservation per unit/start. Errors: 400 `INVALID_REQUEST` for naive/past/out-of-hours/misaligned time; 401 `UNAUTHORIZED` for missing/invalid/expired token; 404 `NOT_FOUND` for absent unit; 409 `SLOT_UNAVAILABLE` for closed facility or occupied slot; 422 `detail` for malformed body; 503 `SOURCE_UNAVAILABLE` if token secret is not configured. Quotas, holidays, advance booking window, capacity bookings and payment are not implemented.

### `GET /api/v1/reservations/me`

Requires bearer token. 200: `{"items":[{"id":"...","unit_id":"...","facility_name":"...","start":"local ISO datetime","end":"local ISO datetime","status":"CONFIRMED|CANCELLED_BY_USER"},...]}` ordered by start descending. Empty result returns `{"items":[]}`. Missing/invalid token: 401.

### `POST /api/v1/reservations/{reservation_id}/cancel`

Requires bearer token; no body. 200: `{"id":"...","status":"CANCELLED_BY_USER"}`. Only the owner can cancel a `CONFIRMED` reservation before its start. 401 unauthorized; 404 `NOT_FOUND` for missing reservation or another user's reservation; 409 `CANNOT_CANCEL` for already-cancelled or started reservation.

## Partner API (fixed contract)

All three require `X-API-Key`, provided internally through one of two distinct environment values, `COURTSLOT_AERIVA_API_KEY` and `COURTSLOT_LOCALLOOP_API_KEY`. If either is unset or both are equal, partner routes return 503 `SOURCE_UNAVAILABLE`. Bad/missing key returns 401 `INVALID_API_KEY`. Per-process limit is 60 requests per minute per key; limit response is 429 `RATE_LIMITED` with `Retry-After`. This key is strictly server-to-server and must never be embedded in mobile.

Partner error envelope: `{"error":{"code":"...","message":"..."}}`.

### `GET /api/public/facilities`

Optional query: `lat`, `lon` (must appear together; valid latitude/longitude ranges), `radius_km` (positive finite number, requires coordinates), `city` (nonblank exact case-insensitive match), `type` (nonblank exact case-insensitive match), `limit` (integer 1–100, default 20), `cursor` (base64url-encoded facility ID cursor). Coordinates without radius select facilities with coordinates; radius uses Haversine distance. Ordered by ID ascending; cursor pages continue after ID. 200: `{"items":[Facility,...],"next_cursor":"..."|null}` using the Facility shape above. Invalid query/cursor: 400 `INVALID_REQUEST`. Rate/auth/config errors as above; DB error: 503 `SOURCE_UNAVAILABLE`.

### `GET /api/public/facilities/{facility_id}`

No query/body. 200: Facility object (same fields as list); closed facilities remain listed. 404 `NOT_FOUND` if absent. Rate/auth/config errors as above; DB error: 503 `SOURCE_UNAVAILABLE`.

### `GET /api/public/facilities/{facility_id}/availability`

Required query `start` and `end`: ISO 8601 datetimes each with explicit UTC offset. `end` must be later than `start`, and duration cannot exceed 31 days. 200: `{"facility_id":"...","slots":[{"unit_id":"...","start":"local ISO datetime","end":"local ISO datetime","status":"available|full|closed","remaining_capacity":integer},...],"updated_at":"..."}`. Only whole operating slots contained in `[start,end]` are returned; output is sorted by start then unit ID. Current MVP's slot is exclusive, 60 minutes, capacity 1: active reservation => `full`/0, closed facility => `closed`/0, otherwise `available`/1. Invalid/missing query: 400 `INVALID_REQUEST`; absent facility: 404 `NOT_FOUND`; rate/auth/config and DB errors as above.

## Shared status and error behavior

Internal domain errors use the same envelope as partner (`error.code`, `error.message`) because `main.py` registers `PartnerError` globally. Internal request validation is FastAPI's default 422 response with `detail`; partner validation is translated to 400 `INVALID_REQUEST`. Expected domain codes: `INVALID_REQUEST`, `EMAIL_IN_USE`, `INVALID_CREDENTIALS`, `UNAUTHORIZED`, `NOT_FOUND`, `SLOT_UNAVAILABLE`, `CANNOT_CANCEL`, `SOURCE_UNAVAILABLE`, `INVALID_API_KEY`, `RATE_LIMITED`. 201 is used for registration and booking; other successful operations return 200. Unhandled errors/framework 500 body: NOT VERIFIED.

## Historical gaps from 2026-11-26 audit

This list describes the source on the historical audit date, not the current implementation.

## Additive internal API update — schema v4, 2026-12-07

The public partner paths, parameters, enums, and response shapes above remain unchanged. Current internal additions:

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/v1/units/{unit_id}/calendar?month=YYYY-MM` | None | Monthly day status, available-slot count, and reason |
| GET | `/api/v1/me/quota` | JWT Bearer | Weekly quota use by category |

`GET /api/v1/units/{unit_id}/slots?date=` retains `items`, `start`, `end`, and legacy `status`, with additive `remaining_capacity`, `bookable`, `reason`, `price_amount`, and `fee_basis`. `POST /api/v1/reservations` retains legacy `{unit_id,start}` and accepts optional `slot_count` and `party_size`; one reservation row has multiple `ReservationItem` rows. The cancel endpoint accepts an optional `reason`. Reschedule is owner-only, same-unit, multi-slot, and limited by per-unit policy. `GET /api/v1/facilities/{facility_id}` returns richer internal-only catalogue metadata; the partner serializer remains unchanged.

SQLite schema v4 migrates v3 data additively, backfills a reservation item per legacy reservation, enforces append-only audit triggers, and adds a unique partial index on exclusive-slot keys. Capacity reservations use null keys and count participants transactionally. Seed now has a relative maintenance closure and holiday, mapped facility types, and synthetic Bandung catalogue data. `GET /api/health` and OpenAPI remain available.

Not implemented/verified as of this update: payment simulation, roles and agency scopes, official closure administration/cancellation workflow, QR check-in/no-show/strikes/suspension, staff actions, in-app notifications, full home/profile/reschedule mobile flows, real partner connectivity, live STB/HTTPS/Registry, and production key rotation. Current `min_start_minutes`, quota, calendar and basic cancellation/reschedule policy are enforced but have no admin policy-management API. Deployment hostname/TLS and actual rate limiting at the production edge remain NOT VERIFIED.
