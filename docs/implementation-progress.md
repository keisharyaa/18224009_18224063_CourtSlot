# CourtSlot mobile implementation progress

Historical checkpoint: 2026-11-26. Current implementation update: 2026-12-07 (appendix below).

## Task 6 scope

Implemented the supported citizen app flow represented by the 18 SVG references in `mobile/design-reference/Screen/`. Screens are native React Native components, composed with the CourtSlot theme and reusable components. The whole-screen SVGs are not used as screen backgrounds.

| Design reference | Implemented behavior |
|---|---|
| 00 Open | App entry restores the local session and routes to browsing or login. |
| 01 Login | Backend login, validation, password visibility, and network/credential errors. Forgot-password omitted (no API). |
| 02a/02b Register | Backend registration with local required/email/password/confirmation validation; backend receives only its documented fields. |
| 03 Facility browse, 15 error, 16 loading | API-backed facility list with loading/error/retry/empty states; search and category filters run over fetched data. |
| 04 Exclusive slot detail | Facility detail, unit selection, dated slot query, and selection of a future available slot. |
| 05 Capacity session detail | Not implemented as a bookable flow; backend supports exclusive one-hour slots only. |
| 06 Confirmation, 13 slot conflict | Rechecks/creates reservation using the documented booking payload; handles 409 with a conflict dialog. |
| 07/10 Reservation list and history | Loads the authenticated user's reservations and filters upcoming/history locally from actual statuses. |
| 08 Reservation detail, 09 cancellation | Shows details derived from the actual own-reservations response; cancellation confirmation calls the bodyless cancel endpoint. |
| 11 Profile, 12 logout | Shows locally available account identity and clears the local token on logout; unsupported profile metrics and server logout omitted. |
| 14 Empty reservations | Empty state shown when the backend returns no reservations. |

## Endpoints used

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/facilities`
- `GET /api/v1/facilities/{facility_id}`
- `GET /api/v1/units/{unit_id}/slots?date=...`
- `POST /api/v1/reservations`
- `GET /api/v1/reservations/me`
- `POST /api/v1/reservations/{reservation_id}/cancel`

Facility browsing and availability are public internal routes. Reservation operations use the backend-issued JWT as `Authorization: Bearer`. Partner API routes and credentials are not used.

## Contract-aligned omissions

Capacity/session booking, participant counts, quotas, tariff calculations, booking consent, QR/check-in, completed/no-show status, cancellation reason/policy, profile editing/statistics, server logout, and password recovery are not supported by the current backend contract. They are not represented as working app features. Search/category filters are client-side over real fetched records because the list endpoint has no filter parameters. Details are in `docs/backend-gaps.md`.

## Verification

- `npm run typecheck` — passed.
- Expo Web export — passed; visual review used a 360 px browser viewport against the screen references.
- Android Expo export — passed (Android JavaScript bundle generated). No Android emulator/device was available for native runtime comparison.
- Live backend HTTP flow — passed against the repository backend with a temporary database: facility list/detail and slots, register (201), login (200), reserve (confirmed), user's reservation list, slot becoming full, duplicate booking conflict (409), and cancellation (`CANCELLED_BY_USER`). No backend source was modified.
- `git diff --check` — passed at the time of the initial check; rerun after documentation edits before handoff.

## Next implementation steps at the historical checkpoint

1. Run the Expo app on a physical device/emulator pointed at the intended backend host and review platform-specific layout and SecureStore behavior.
2. Confirm the production HTTPS base URL and deployment OpenAPI schema before release.
3. Only after backend contracts exist, revisit check-in/QR, profile, role administration, payment, and account recovery features.

## Update 2026-12-07

- Core schema v5 migrates from earlier schemas without dropping reservation/user/facility data; v4 backfills reservation items/restores the exclusive partial unique index, and v5 adds sandbox payments/statuses/hold policy while retaining append-only audit.
- Seed now contains synthetic Bandung-area catalogue data with coordinates, agency/contact/description/image placeholders, operation schedules, capacity and exclusive units, fee defaults, quota categories, relative holiday and maintenance closure.
- Core supports month-based calendar/reasons, richer slot availability, participant capacity, atomic contiguous multi-slot booking, owner cancellation reason, same-unit multi-slot reschedule limits, and `/api/v1/me/quota`.
- Mobile unit booking screen uses the monthly calendar and contiguous multi-slot selection. Latest `npm run typecheck` passed (2026-12-07).
- Integrator supports explicit `mock|real` modes, contract target URL defaults, source status `ok|stale|unavailable|not_covered`, and no recommendation when AERIVA is uncovered or has no assessment data. Official keys are not present; live partner connectivity has not been verified.
- Payment simulation is implemented for citizen booking/confirmation only. Still not implemented: signed QR/check-in/no-show/strikes, role/agency-scope authorization and staff/admin workflows, automatic closure cancellation/priority, notifications, full home/profile screens, and real STB/tunnel/Registry deployment.

## Validation handoff — 2026-12-07

- Backend: `python -m pytest -q` — **20 passed**, 1 Starlette/httpx deprecation warning.
- Integrator: `python -m pytest -q` — **11 passed**, 1 Starlette/httpx deprecation warning.
- Mobile: `npm.cmd run typecheck` — passed.
- Mobile: Expo web export — passed after adding the sandbox payment route.
- Compose: `docker compose -f compose.yaml config --quiet` and `docker compose -f compose.integrator.yaml config --quiet` — both passed (configuration validation only).
- `git diff --check` — passed (Git reported line-ending conversion warnings only).
- These results do not verify real AERIVA/LocalLoop credentials or data, production HTTPS, STB runtime, Cloudflare Tunnel, or API Registry. Partner behavior was tested with mocks.
