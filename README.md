# Aperture

Aperture is a Phase 1 mobile photography community app built with Expo and React Native. Browse photos, discover photographers, and share work for feedback.

## Setup

Install dependencies:

```bash
npm install
```

The frontend API base URL can be set with `EXPO_PUBLIC_API_URL`. By default, the
app uses the host address from the Expo development server, which works with Expo
Go on the same local network. If you use an Expo tunnel or a remote backend, set
`EXPO_PUBLIC_API_URL` to the reachable backend URL and restart Expo. Ensure the
backend is listening on `0.0.0.0:3000` and that the device and development
computer can reach each other over the network.

Start the Expo development server:

```bash
npx expo start
```

Scan the QR code with Expo Go to run on a device, or use the terminal options to open an emulator or simulator. To run in a browser:

```bash
npx expo start --web
```

## Backend, database, and API

The backend is in `backend/`. From the repository root, build and start the full stack with `podman compose -f backend/compose.yaml up -d --build` (or use `docker compose` with the same arguments). This builds/rebuilds the backend image, applies pending database migrations, and starts PostgreSQL, SeaweedFS, Mailpit, and the API. The API listens on port 3000; Mailpit's inbox is available at http://localhost:8025. Run `npm test` from `backend/` for the backend checks.

The API uses bearer access tokens (`Authorization: Bearer <token>`). Auth endpoints are `POST /auth/sign-up`, `POST /auth/sign-in`, `POST /auth/sign-in-otp`, `POST /auth/log-out`, `POST /auth/reset-password`, `POST /auth/reset-password/confirm`, and authenticated `POST /auth/change-password`. Sign-in and reset codes are delivered through SMTP and can be inspected in Mailpit.

The backend stores clean, EXIF-stripped WebP previews separately from private originals. Use the three-dot menu beside the author to download a copy with the author's name and camera/exposure metadata read from the photo or entered in the form. The metadata catalogs provide camera and lens suggestions; their pinned upstream revisions and licenses are documented in `backend/data/metadata-catalogs/README.md`. LensDB is CC BY-NC-SA 4.0; this catalog use is restricted to non-commercial projects and the applicable share-alike terms.

Photo selection reads camera, lens, and exposure details from the image's EXIF metadata and fills them into the post form, including equipment not present in the catalogs. If camera details are missing, the camera fields are highlighted; catalog suggestions are available, and users can enter equipment manually. Suggestions are searchable through authenticated `/equipment/manufacturers`, `/equipment/cameras`, and `/equipment/lenses` endpoints. Posting a photo adds unique camera models and Lens ID Numbers to separate profile lists. The post form accepts JPEG, PNG, WebP, and AVIF images up to 15 MB. The same camera selectors and manual entry are available for multiple camera models in profile settings. Posts can be rotated before sharing or while editing; the clean preview and download watermark follow the selected orientation.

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
- Create, edit, and delete posts, including photo rotation, EXIF or manually entered camera/lens details, and 19 category filters.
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
