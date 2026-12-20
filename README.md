# Aperture

Aperture is a Phase 1 mobile photography community app built with Expo and React Native. Browse photos, discover photographers, and share work for feedback.

## Setup

Install dependencies:

```bash
npm install
```

The frontend API base URL can be set with `EXPO_PUBLIC_API_URL`. It defaults to
`http://localhost:3000` (Android emulator: `http://10.0.2.2:3000`). For a physical
device, set it to the backend host's LAN address, for example
`EXPO_PUBLIC_API_URL=http://192.168.1.20:3000`, then restart Expo after changing it.
Create `frontend/.env` for local configuration; do not commit machine-specific
addresses.

Start the Expo development server:

```bash
npx expo start
```

Scan the QR code with Expo Go to run on a device, or use the terminal options to open an emulator or simulator. To run in a browser:

```bash
npx expo start --web
```

## Backend, database, and API

The backend is in `backend/`. Copy `backend/.env.example` to `backend/.env`, then start PostgreSQL, SeaweedFS, and Mailpit with `docker compose -f backend/compose.yaml up -d`. From `backend/`, run `npm install`, `npm run db:migrate`, and `npm start`. The API listens on port 3000; Mailpit's inbox is available at http://localhost:8025. Run `npm test` for the backend checks.

The API uses bearer access tokens (`Authorization: Bearer <token>`). Auth endpoints are `POST /auth/sign-up`, `POST /auth/sign-in`, `POST /auth/sign-in-otp`, `POST /auth/log-out`, `POST /auth/reset-password`, `POST /auth/reset-password/confirm`, and authenticated `POST /auth/change-password`. Sign-in and reset codes are delivered through SMTP and can be inspected in Mailpit.

Authenticated app endpoints are `GET/POST /posts`, `GET/PATCH/DELETE /posts/:postId`, `POST/DELETE /posts/:postId/like`, `POST/DELETE /posts/:postId/save`, and `GET/POST /posts/:postId/comments` (with `DELETE /posts/:postId/comments/:commentId`). Profiles use `GET /users/:userId`, `PATCH /users/me`, and `GET /users/:userId/posts`; follows use `POST/DELETE /users/:userId/follow`, and saved photos use `GET /users/me/saved-posts`. Post feeds accept `filter` (`All`, `Following`, or a category) and `q` search parameters. The frontend connects to these endpoints using the persisted bearer token. Sign-in
emails a one-time code; password reset and profile/post image uploads are also API
backed. Tour completion remains stored locally so the tour works offline.

## Testing and demo account

No automated test script is currently configured.

Create an account in the app, or sign in with an existing backend account. The
backend must be running and reachable at `EXPO_PUBLIC_API_URL`.

## Implemented features

- Browse the photo feed and explore by category or search photo titles, photographers, and camera details.
- View photo details, like and save photos, follow photographers, and leave comments.
- Create, edit, and delete posts, including photo selection, cropping, and camera/settings details.
- View photographer profiles and your own posts and saved photos.
- Edit your profile, including your photo, bio, skill level, and gear.
- See a first-run tips tour and replay it from Settings.
- Persist the access-token session locally between launches.

## Limitations

Account/profile/feed/post interactions use the backend API and are synced to the
account. Only the access-token session and offline tour completion are persisted
locally.

## Tech stack

- Expo SDK 58
- React Native and Expo Router
- AsyncStorage for the bearer-token session and offline tour state
- Expo Image Picker and Expo Image for photo selection and display

## AI use

AI tools were used to explain concepts and help understand and correct errors. AI also assisted with keyboard-avoidance code changes in `PostForm.tsx`, Settings, Login, and post details, certain padding issues regarding mobile nav bar overlap. This disclosure reflects the assistance used.

## Submission commit

[Phase 1](https://github.com/LV-Jam/Aperture-app/tree/6cf9a8f5d0a5c051a7d2a258a865110572336b5a)
