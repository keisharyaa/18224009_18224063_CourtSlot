# Backend gaps and mobile integration notes

Historical audit: 2026-11-26. Current implementation update: 2026-12-07; schema v4, monthly calendar, richer seed, multi-slot, and Integrator status changes are described below. Re-run the tests before treating any capability as verified.

## Implemented mobile scope

Publicly readable internal MVP routes expose facility list/detail and dated unit slots. Citizen flow supports register/login, exclusive slot booking, own reservation list, and cancellation. Use JWT bearer only on protected reservation operations. Backend uses an HS256-signed token lasting 3600 seconds; `COURTSLOT_TOKEN_SECRET` stays on the backend. Store the received access token in device secure storage. Partner X-API-Key is not used by the mobile app.

## Gaps against the broader product proposal

| Capability | State | Notes |
|---|---|---|
| Facility and unit read | Implemented | Internal routes are unpaginated. |
| Availability read | Implemented | One date per unit internally; partner supports bounded time window. |
| Exclusive-slot reservation | Implemented | Schema v5 retains the v4 exclusive partial unique index while capacity-based units use participant totals. |
| Cancellation | Implemented | Owner-only, before slot start. |
| Capacity-based reservations | Implemented, core path | Transaction sums active `party_size`; no staff walk-in path yet. |
| Booking quotas / advance window / holidays | Partial | Seed policies enforce max advance, minimum lead time, weekly category quota, holidays, and scheduled closures; no admin policy-management API. |
| Monthly calendar / reason per slot | Implemented, core path | Derived from operations, policy, holiday, closure, capacity, and reservations; API tests cover month and closure. |
| Multi-slot reservations | Implemented, core path | Consecutive same-unit items are written atomically; exclusive partial unique index is retained in schema v5. |
| Rescheduling | Implemented, citizen path | Same unit, before start, policy-limited, multi-slot; no priority exception workflow for closure yet. |
| Payment simulation | Implemented, citizen path | Schema v5, server-side tariff calculation, expiring slot hold, owner-scoped idempotent sandbox confirmation, and refund-required marker; no real processor/funds. |
| Admin/staff roles and operations | Missing | No role model or management routes. |
| Scheduled unit closure | Partial | Seeded closure blocks calendar and partner availability; admin workflow and automatic cancellation/priority are missing. |
| Check-in / no-show / penalties | Missing | No data or routes. |
| Profile, refresh, logout/revocation | Missing | No supporting endpoints; bearer expires after one hour. |
| Booking history details | Partial | Current user's list includes facility name, unit ID, times, status only. |
| Partner integration from mobile | Out of scope | AERIVA/LocalLoop keys are server-side; do not ship them in app. |
| Production HTTPS/base URL | NOT VERIFIED | Repository describes public deployment as not yet tested. |

## Contract and implementation observations

- `docs/mobile-api-draft.md` largely matches the current route implementation, but says malformed internal field validation can be 422; this is confirmed from `main.py`'s default handler. Domain errors use the custom `error` envelope.
- `POST /api/v1/reservations` also rejects starts at or before current UTC time, requires an explicit time zone offset, and verifies the slot fits and aligns with operating hours.
- Register's request model constraints and post-validation email check are enforced; email uniqueness yields 409.
- The `/api/v1` internal routes have no pagination or search query parameters.
- Partner availability keeps the existing response shape and reports aggregate remaining capacity for each unit/slot; the seed includes both exclusive and capacity-based units.
- Partner rate limiting is held in process memory and would not be shared across multiple workers/instances.
- Internal auth checks token signature/expiry but does not look up the user on each request. No JWT secret, partner API key, or seeded account is shipped to mobile.
- `detail_url` is always null in the actual facility serializer.
- FastAPI docs/OpenAPI are generated from the live app definition, but no live OpenAPI document was captured during this source audit. Runtime-generated schema specifics beyond source annotations are NOT VERIFIED.
- Schema v4 seed includes at least 12 Bandung-area synthetic facilities and 35 units, varying models, categories, pricing, hours, and closures. Facility `type` stays mapped to the three values illustrated by the partner contract.
- Latest validation on 2026-12-07: backend 18 tests passed; Integrator 8 tests passed; mobile typecheck passed; both Compose files passed `config --quiet`. Expo web export passed in the prior check and was not rerun during this handoff. Real partner connectivity and deployment remain unverified.

## Screen design reconciliation (Task 6)

The delivered SVGs contain interactions that the current backend cannot support. The mobile implementation keeps the CourtSlot colors, typography, cards, mascot motif, scalloped header, and citizen navigation, while omitting unsupported claims/actions:

- The booking UI now reads the monthly calendar and supports contiguous multi-slot selection and participant stepper. Quota display is sourced from `GET /api/v1/me/quota`; no policy-consent endpoint or payment simulation is available.
- QR/check-in, completed/no-show, strike and suspension are still unavailable. Reservation history types anticipate future statuses, but UI must only render statuses actually returned by the API.
- Cancellation reason and cancellation policy copy are omitted because cancellation accepts no request body and only enforces owner and not-yet-started rules.
- Profile details/statistics are reduced to the authenticated email available in local session context and a local logout action. There is no profile read/update or server logout endpoint.
- Forgot-password is omitted because there is no recovery endpoint. Registration retains password confirmation as local form validation only; it is not sent to the backend. No consent value is sent.
- Search and category chips on facility browse filter the fetched facility list locally. The API has no search/filter query parameters, and no fabricated facility data is shown.
- Capacity and exclusive units share the same booking route; the backend enforces capacity and participants, but payment, staff roles, closure cancellation and notifications remain unavailable.

These are deliberate contract-aligned adaptations, not backend changes. Unsupported product capabilities remain NOT AVAILABLE until a backend contract and implementation are provided.

## Suggested follow-up before UI integration

1. Agree the MVP mobile flow and whether only citizen booking is required.
2. Set a backend URL for local device/emulator and later HTTPS deployment; keep it in app environment/config, never a secret.
3. Run the backend and inspect `/api/openapi.json` or `/api/docs` against this source-derived contract before integration; capture the deployed contract/version.
4. Clarify token-expiry UX (login again is currently the only supported recovery) and desired handling of 401/409/503.
5. Keep any future capacity booking, quotas, staff actions, reschedule, and closure support as backend contract work before exposing matching mobile UI.
