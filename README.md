# MindQuest — The Secret Hunt

**Think. Guess. Discover.**

MindQuest is a full-stack, mobile-first arcade number-guessing game featuring **Nox** the treasure-hunter robot, a live holographic proximity radar, smart server-validated hints, real-time synced timers, scoring, 9 achievements, persistent SQL statistics, 3 dark-gold themes, Web Audio sound effects, and PWA installability.

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion, Lucide Icons, Canvas Confetti, Vite + `vite-plugin-pwa`.
- **Backend**: Node.js + Express (`server/`) with a standalone local entry point in `server.ts` and a Vercel catch-all API function in `api/[...path].ts`. All secret number generation (`crypto.randomInt`), guess evaluation, proximity rings, hints, timers, scoring, and achievement unlocks are strictly server-authoritative.
- **Database**: SQLite via Node `node:sqlite` for local development; production can use PostgreSQL via `DATABASE_URL` and `backend/schema.sql`. Player accounts, sessions, statistics, and preferences are stored server-side.
- **Authentication**: Automatic persistent guest sessions via `HttpOnly` signed cookies, plus optional username/password registration & login (`scrypt` password hashing) that preserves guest progress.

## Quick Start
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Testing & Verification
```bash
npm test       # Backend & game engine integration tests
npm run lint   # TypeScript typecheck
npm run build  # Production bundle + PWA service worker
```

## Documentation
- [API Reference](documentation/API.md)
- [Setup & Deployment Guide](documentation/DEPLOYMENT.md)
- [Android & PWA Packaging](android/README.md)
