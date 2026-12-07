# CourtSlot mobile scaffold

Expo SDK 58 / React Native / TypeScript app using Expo Router. Citizen authentication, facility browsing, monthly availability, contiguous multi-slot selection, reservation/cancellation, Rencana Kunjungan, and sandbox payment confirmation are implemented. Staff/admin workflows and full profile analytics remain unavailable.

## Start

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL`. `10.0.2.2` targets the host machine from an Android emulator. On a physical device use the development machine's reachable LAN address; on iOS simulator `127.0.0.1` can target the host. Set the deployed HTTPS URL when available. This value is public app configuration, never a secret.

Run `npm install`, then `npm run start`. The API client is in `src/services/http/client.ts`. It attaches a locally stored JWT as a bearer token when present; native token persistence uses Expo SecureStore. Do not add the partner `X-API-Key` or backend JWT signing secret to this app.

Build the browser version with `npx expo export --platform web`; output is written to `dist/`. On web, the login session is kept in the current browser tab's `sessionStorage`; Android and iOS continue using SecureStore. The web bundle can be hosted separately from the STB, which runs the API only.

## Expo SDK upgrade

This project targets Expo SDK 58 for compatibility with the matching Expo Go release. To realign dependencies after changing the SDK, run `npm install expo@^58.0.0`, `npx expo install --fix`, and `npx expo-doctor`. Expo Go supports the latest SDK; update Expo Go on the device if it still reports a version mismatch.

## Source layout

- `app/`: Expo Router routes and navigation shell
- `src/features/auth/`: authentication feature
- `src/features/facilities/`: facility catalogue and availability feature
- `src/features/reservations/`: reservation and sandbox payment feature
- `src/features/visitPlan/`: read-only CourtSlot/AERIVA/LocalLoop aggregation
- `src/components/`: shared UI components
- `src/services/`: HTTP client and secure token storage
- `src/constants/`: API configuration and storage keys
