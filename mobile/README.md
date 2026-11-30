# CourtSlot mobile scaffold

Expo SDK 58 / React Native / TypeScript app using Expo Router. Authentication is implemented; facility and reservation product flows remain scaffold-only.

## Start

Copy `.env.example` to `.env` if local configuration is needed. The public API base URL defaults to `https://courtslot.stei.fun`; set `EXPO_PUBLIC_API_BASE_URL` to that HTTPS origin without a trailing slash. This value is public app configuration, never a secret.

Run `npm install`, then `npm run start`. The API client is in `src/services/http/client.ts`. It attaches a locally stored JWT as a bearer token when present; native token persistence uses Expo SecureStore. Do not add partner API keys or the backend JWT signing secret to this app.

## Release APK

Run `eas build --profile preview --platform android` from this directory. The `preview` profile creates an internally distributed APK and configures the deployed API URL.

## Source layout

- `app/`: Expo Router routes and navigation shell
- `src/features/auth/`: authentication feature
- `src/features/facilities/`: facility catalogue and availability feature
- `src/features/reservations/`: reservation feature
- `src/components/`: shared UI components
- `src/services/`: HTTP client and secure token storage
- `src/constants/`: API configuration and storage keys
