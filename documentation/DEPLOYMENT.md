# Setup & Production Deployment

## Environment Variables
Configure the following variables in your hosting environment (see `.env.example`):
- `PORT` — HTTP server port (defaults to `3000`).
- `SESSION_SECRET` — Secret key (16+ characters) used to sign session tokens. If omitted, an ephemeral cryptographic key is generated in memory on startup.
- `DATABASE_PATH` — Optional filesystem path for `mindquest.db` (defaults to `./data/mindquest.db`).

## Production Build & Run
```bash
npm install
npm run build
NODE_ENV=production npm start
```
In production (`NODE_ENV=production`), `server.ts` serves the compiled Vite bundle + PWA service worker from `dist/` and mounts all `/api/*` endpoints on the same origin.

## Migrating to Managed PostgreSQL
If deploying horizontally across multiple stateless containers, provision a PostgreSQL instance using `backend/schema.sql` and supply `DATABASE_URL` in your deployment environment.
