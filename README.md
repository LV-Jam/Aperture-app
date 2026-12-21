# Aperture

Aperture is a mobile photography community app built with Expo, React Native,
Express, and PostgreSQL. Photographers can share images, browse and search
posts, and manage their camera and lens details.

## Requirements

- Node.js 22 or later and npm
- Docker Compose or Podman Compose
- Expo Go on an Android device, or an Android emulator
- A computer and physical device on the same local network when using Expo Go

## Install and configure

Install backend and frontend dependencies separately:

```bash
cd backend
npm ci

cd ../frontend
npm ci
```

Create local environment files from the examples:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env` configures the database, authentication secrets, email, and
object storage. The example values are for local development only; replace the
secrets before using a non-local environment. The Compose stack uses PostgreSQL
on port `5433`, the API on `3000`, SeaweedFS on `8333`, and Mailpit on `1025`
(inbox UI on `8025`).

The Expo app reads `EXPO_PUBLIC_API_URL` from `frontend/.env`. If it is unset,
the app derives a development address from Expo's host. For a physical device,
set it to the development computer's LAN address, for example:

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
```

Use `http://10.0.2.2:3000` for an Android emulator to reach a backend running
on the host computer. For an iOS simulator, use `http://localhost:3000`. Ensure
the backend is reachable on the network and that the firewall allows the API
port. Restart Expo after changing the address:

```bash
cd frontend
npx expo start --clear
```

## Database and Prisma

Start the database and supporting local services:

```bash
podman compose -f backend/compose.yaml up -d postgres seaweedfs mailpit
```

Use `docker compose` instead of `podman compose` if using Docker. Then generate
the Prisma Client and apply migrations:

```bash
cd backend
npx prisma generate
npm run db:migrate
```

`npm run build` also generates the Prisma Client before compiling the backend.
The database URL in `backend/.env.example` is configured for commands run from
the host. The Compose backend container receives its own service-network
database URL.

## Start the application

To run the full backend stack in containers (including automatic migrations):

```bash
podman compose -f backend/compose.yaml up -d --build
```

The API health endpoint is `http://localhost:3000/health`. One-time sign-in
codes sent by the development backend can be viewed in Mailpit at
`http://localhost:8025`.

Alternatively, after starting PostgreSQL, SeaweedFS, and Mailpit as described
above, run the API directly:

```bash
cd backend
npm run db:migrate
npm start
```

In another terminal, start Expo:

```bash
cd frontend
npx expo start
```

Scan the QR code with Expo Go, or select an available emulator. To run in a
browser, use `npx expo start --web` from `frontend/`.

## Verification

Run the backend build and test suite:

```bash
cd backend
npm test
```

Check frontend types:

```bash
cd frontend
npx tsc --noEmit
```

## Test accounts and testing environment

Create an account from the app's **Create account** screen. Use a unique email,
username, and password. Sign-in requires the password and a six-character
one-time code; with the local Compose setup, retrieve the code from Mailpit.
Create a second account the same way to test shared posts, follows, and
ownership restrictions. There are no pre-seeded demo accounts.

The project was exercised on **Android using Expo Go**, with the backend and
supporting services running locally through Compose. iOS and production builds
were not part of this testing environment. Expo Go on Android has restrictions
on full media-library access; the app uses Expo Image Picker for photo selection
and does not request broad photo-library read access to save downloaded images.

## Features

- Account registration, password-based sign-in with emailed one-time codes,
  password changes and resets, and logout.
- Photo feed and Explore screens with pull-to-refresh, search, and category or
  Following filters.
- Create, view, edit, and delete photo posts; like, save, comment on, and follow
  photographers.
- Public photographer profiles and private profile editing, including profile
  photos, camera gear, and lens gear.
- Camera and lens catalog suggestions, plus camera, lens, and exposure details
  read from image metadata where available.
- Post rotation, clean WebP previews, and downloadable watermarked images.
- Local persistence for the login session and completion of the introductory
  tips tour.

## Known limitations

- The local Compose stack is intended for development, not production
  deployment. Production secrets, HTTPS, and hosted storage/email services must
  be configured separately.
- Sign-in and password-reset codes require a working SMTP service. Mailpit is
  provided as a local development inbox.
- Camera and lens detection depends on the metadata embedded in each image.
  Some cameras do not provide full lens details; in that case, the app may use
  the lens specification when available or allow details to be entered
  manually.
- Camera and lens reference catalogs are bundled under
  `backend/data/metadata-catalogs/`, not stored in PostgreSQL. Their sources and
  license terms are documented in that directory's README. In particular,
  LensDB is licensed CC BY-NC-SA 4.0, which restricts commercial use.
- Account and post data is stored by the backend. On-device persistence is
  limited to the session and tips-tour preference.

## AI use

AI tools were used to assist with implementation, debugging, and documentation.
This included help with Expo and backend integration, image metadata and
rotation behavior, and UI adjustments. The backend test suite, frontend
TypeScript check, and targeted lint checks were used during development.


## Submission commit

- [Youtube link](https://youtu.be/iYsEZHV2yUE)
- [Final Phase](https://github.com/LV-Jam/Aperture-app/tree/91547adf85f8f081b8aee9822c2fd2827aaa080b)
