# Setup & Production Deployment

## Local Development

```bash
npm ci
npm run dev
```

Without `DATABASE_URL`, the server uses SQLite at `./data/mindquest.db` (or `DATABASE_PATH`).

## Deploy the API on Render

Create a Render **Web Service** from this repository with:

- Runtime: Node.js `>=22.18`
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`

The build produces `dist/`; the production server runs `server.ts`, serves that build, and mounts the API under `/api`. Render supplies `PORT`; the server binds to `0.0.0.0`.

Configure these values in the Render dashboard, not in source control:

- `NODE_ENV=production`
- `SESSION_SECRET`: a randomly generated value of at least 32 characters. Production startup fails if it is missing or too short.
- `DATABASE_URL`: a managed PostgreSQL connection string with TLS enabled. The service initializes tables from `backend/schema.sql` and seeds achievements at startup.

The application uses SQLite locally and PostgreSQL when `DATABASE_URL` is set. SQLite files on a free Render web service are not durable: the free service filesystem is ephemeral and is cleared on restart, redeploy, and spin-down. Render's free web services also spin down after 15 minutes without traffic and can take about a minute to wake. Render's free Postgres currently expires 30 days after creation. For free compute with durable data, use a separate managed PostgreSQL provider whose plan meets the project's needs; do not use the free Render Postgres database for long-term player data.

The existing local SQLite database is not automatically copied to PostgreSQL. If it contains data that must be kept, arrange and verify a deliberate migration before switching production traffic.

See [Render free services](https://render.com/docs/free) and [Render persistent disks](https://render.com/docs/disks).

## Connect the Vercel Frontend

The root `vercel.json` forwards `/api/*` to the Render service. Its destination is currently set to `https://mindquest-api.onrender.com`; use that as the Render service name if available, or update the destination to the actual service URL before deploying the Vercel change.

Because the browser continues calling the Vercel origin and Vercel proxies the API requests, no frontend API URL change or cross-origin CORS configuration is needed.

After both services are configured, verify:

1. `https://<render-service>.onrender.com/api/health` returns `{"status":"ok","service":"mindquest-api"}`.
2. `https://<vercel-domain>/api/health` returns the same JSON through the rewrite.
3. The Vercel app can create a guest session and start a server-verified game.

## Database Notes

`DATABASE_URL` selects PostgreSQL. Without it, non-production runs use SQLite at `DATABASE_PATH` (default `./data/mindquest.db`). PostgreSQL tables are created idempotently from `backend/schema.sql`; the schema is not a data migration from SQLite.

For production, keep `SESSION_SECRET` stable across restarts so existing session tokens remain valid. Never commit production secrets or connection strings.
