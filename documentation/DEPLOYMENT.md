# Setup & Vercel Deployment

## Local Development

```bash
npm ci
npm run dev
```

Without `DATABASE_URL`, the local server uses SQLite at `./data/mindquest.db` (or `DATABASE_PATH`).

## Deploy the Frontend and API on Vercel

The Vercel project serves the Vite production build from `dist/` and routes `/api/*` to the
single catch-all Node.js function in `api/[...path].ts`. That function creates the existing
Express API app from `server/app.ts` and mounts the existing routes from `server/routes.ts`.
`server.ts` remains the standalone local server entry point; Vercel does not start a listening
server or use `express.static()`.

The root `vercel.json` pins the Vite framework, installs dependencies from `package-lock.json`
with development dependencies included for TypeScript/Vite, and includes `backend/schema.sql` in
the API function bundle. Its `/api/:path*` rewrite routes nested API URLs through the existing
catch-all function; the function restores the original API path before dispatching to Express.
The browser continues to call same-origin `/api/...` URLs, so no CORS configuration is needed.

Configure these environment variables in the Vercel project settings for Production and any
Preview environments that should use the API:

- `DATABASE_URL`: the Neon PostgreSQL connection string. Use Neon’s pooled connection string
  for serverless deployments. The function initializes tables from `backend/schema.sql` and
  seeds achievements on startup; the database role must be allowed to create/update this schema.
- `SESSION_SECRET`: a randomly generated, stable secret of at least 32 characters. Keep the
  same value across deployments so existing signed session cookies remain valid.
- `NODE_ENV=production` is set by Vercel for production deployments. Do not set it to `development`
  in the Vercel project.

Production startup requires `DATABASE_URL` and a valid `SESSION_SECRET`; it will not fall back
to SQLite. PostgreSQL stores player accounts, session records, game state, statistics, and
preferences durably. The local SQLite database is not automatically migrated to Neon.

After connecting the Git repository and setting the variables, Vercel can use the existing
`npm run build` Vite build (output directory `dist`) and deploy the API function from the same
project. Verify the preview or deployment with:

1. `https://<vercel-domain>/api/health` returns
   `{"status":"ok","service":"mindquest-api"}`.
2. The app creates or resumes a guest session and starts a server-verified game.
3. Login, settings, game history, and statistics persist after a page reload.

## Serverless Runtime Notes

Authentication tokens and game state are stored in PostgreSQL, not process memory. The Express
app and its PostgreSQL pool are initialized once per warm function instance and reused when
possible. Vercel may create multiple instances, and instances can be restarted at any time.

The existing per-process request queue and rate limiter are instance-local; they do not provide
global serialization or a global rate limit across simultaneously scaled instances. If those
guarantees are required at higher traffic, use a shared database-backed lock and rate-limit
store. This does not affect persistence of session cookies or game data in PostgreSQL.

The service worker continues to use `NetworkOnly` for `/api/` requests and excludes those paths
from the SPA navigation fallback. API responses are therefore not replaced by cached pages or
offline data.
