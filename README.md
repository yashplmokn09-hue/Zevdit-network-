# Zevdit Network

A social media platform combining an X-style feed and profiles with Reddit-style ranking, threaded comments, real-time notifications, combined post creation (text, images, video, poll, and quiz together), Google & Apple Sign-In, and automatic sexual-content moderation.

## Features

- **X-style UI & profiles**: Clean 3-column layout, light/dark mode, cover banners, bio/location/website, Following & Followers counts, and Edit Profile.
- **Reddit-style ranking & threads**: Live **Hot**, **Top**, **New**, and **Rising** feeds, plus recursive collapsible comment threads sorted by **Best (Wilson score)**, **Top**, **New**, and **Controversial**.
- **Rich combined posts**: Attach text, images, videos, polls, and quizzes together in a single post.
- **Sign-up required to post & reply**: Visitors can browse and search freely; creating posts or replies requires signing in or signing up with Google or Apple.
- **Automatic safety screening**: Every post, reply, image, and sampled video frame passes through `POST /api/moderate` (powered by `@google/genai` on the server plus local policy filtering) before publishing.
- **Real-time persistence & alerts**: Firebase Authentication and Firestore real-time notifications, posts, comments, bookmarks, and profiles.

## Local Setup (After Downloading / Pushing to GitHub)

1. **Install dependencies** (Node.js 20+):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` inside `.env` (obtained from Google AI Studio). Never commit `.env` to GitHub.

3. **Run in development**:
   ```bash
   npm run dev
   ```
   Opens the full-stack Express + Vite server at `http://localhost:3000`.

4. **Build and run in production**:
   ```bash
   npm run build
   npm start
   ```

5. **Run checks**:
   ```bash
   npm test
   npm run lint
   npx eslint firestore.rules
   ```

## Firebase Configuration & Auth Providers

`firebase-applet-config.json` is pre-wired for quick startup. To connect your own Firebase project instead:

1. Create a Firebase project and enable **Firestore Database** and **Authentication**.
2. Under **Authentication → Sign-in method**, enable **Google** (and **Apple** if you want Apple Sign-In active).
3. Under **Authentication → Settings → Authorized domains**, add your local/deployed hostname (for example `localhost` or your production domain).
4. Set the optional `VITE_FIREBASE_*` values in `.env` (see `.env.example`) or replace `firebase-applet-config.json` with your web app config.
5. Deploy the security rules:
   ```bash
   npx firebase-tools deploy --only firestore:rules
   ```

## Deploying to Production

Deploy as a single Node.js service (Render, Railway, Fly.io, Google Cloud Run, or a VPS):

- **Build command**: `npm run build`
- **Start command**: `npm start`
- **Environment variables**: `GEMINI_API_KEY`, `APP_URL`, `PORT` (plus optional `VITE_FIREBASE_*` if using your own Firebase project)

The production Express server serves the built frontend from `dist/` and handles `POST /api/moderate` and `GET /api/health` on the same port.
