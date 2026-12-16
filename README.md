# Aperture

Aperture is a Phase 1 mobile photography community app built with Expo and React Native. Browse photos, discover photographers, and share work for feedback.

## Setup

Install dependencies:

```bash
npm install
```

This frontend does not require environment variables. There is no `.env` file or `.env.example` for this phase.

Start the Expo development server:

```bash
npx expo start
```

Scan the QR code with Expo Go to run on a device, or use the terminal options to open an emulator or simulator. To run in a browser:

```bash
npx expo start --web
```

## Backend, database, and API

There is no backend in this phase. The app has no API server, database, Prisma schema, or Prisma Client, so there are no database preparation, Prisma generation, or backend startup commands.

The app does not make API requests, so there is no API address to configure for a physical device or emulator. App data is stored locally on the device.

## Testing and demo account

Testing was performed manually using Expo Go on an Android device and a desktop browser in mobile view. Tested flows include demo login, creating a post and saving it locally, editing account details and the account photo, liking and commenting on posts, following photographers, and navigating the implemented screens. No automated test script is currently configured.

Use the demo account to sign in:

- Email: `demo@aperture.app`
- Password: `Aperture123`

Account registration is not implemented. The app uses one mock account and seeded sample photographers and posts.

## Implemented features

- Browse the photo feed and explore by category or search photo titles, photographers, and camera details.
- View photo details, like and save photos, follow photographers, and leave comments.
- Create, edit, and delete posts, including photo selection, cropping, and camera/settings details.
- View photographer profiles and your own posts and saved photos.
- Edit your profile, including your photo, bio, skill level, and gear.
- See a first-run tips tour and replay it from Settings.
- Save app data and the demo session locally between launches.

## Limitations

This is a frontend demo with mock authentication and no backend or cross-device syncing. The demo credentials are fixed; registration and multiple real user accounts are not available. Profile changes, posts, likes, saves, follows, comments, and the session are stored locally. Selected photos are kept in app storage on supported native platforms.

## Tech stack

- Expo SDK 58
- React Native and Expo Router
- AsyncStorage for local app data
- Expo Image Picker and Expo Image for photo selection and display

## AI use

AI tools were used to explain concepts and help understand and correct errors. AI also assisted with keyboard-avoidance code changes in `PostForm.tsx`, Settings, Login, and post details, certain padding issues regarding mobile nav bar overlap. This disclosure reflects the assistance used.

## Submission commit

Update this value to the commit hash of the final submitted repository version before creating the ZIP:

`Pending: add final submission commit hash`
