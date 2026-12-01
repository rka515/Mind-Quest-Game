# MindQuest REST API Reference

All endpoints live under `/api` and require `X-Requested-With: XMLHttpRequest` (or matching `Origin`) for state-changing requests.

## Service Health
- `GET /api/health` — Returns the API service status without requiring a player session.

## Auth & Identity
- `GET /api/auth/me` — Returns current player profile (auto-provisions guest cookie if absent) and preferences.
- `PATCH /api/auth/profile` — Updates `displayName`.
- `POST /api/auth/register` — Registers optional account (`username`, `password`, `displayName`), upgrading guest stats if currently a guest.
- `POST /api/auth/login` — Signs in with existing credentials.
- `POST /api/auth/logout` — Signs out and issues a fresh guest session.

## Gameplay (Secret Number Protected)
- `GET /api/game/difficulties` — Returns Easy, Medium, Hard, and Extreme rules.
- `GET /api/game/active` — Restores active session with server-computed elapsed/remaining time.
- `POST /api/game/start` — Starts a new game session (`{ difficulty }`). Never returns `secretNumber`.
- `POST /api/game/guess` — Validates integer guess (`{ sessionId, guess }`), evaluates proximity/trend, updates attempts/timer, awards achievements on win. Reveals `secretNumber` only after `status` becomes `won` or `lost`.
- `POST /api/game/hint` — Generates a non-contradictory smart hint (`{ sessionId }`).
- `GET /api/game/session/:sessionId` — Fetches sanitized session state (auto-expires timed modes if clock elapsed).
- `POST /api/game/session/:sessionId/resume` — Resumes and synchronizes session timer.
- `POST /api/game/session/:sessionId/abandon` — Ends active session early and reveals `secretNumber`.
- `POST /api/game/session/:sessionId/finish` — Server-side timeout/completion verification (clients cannot submit scores or claim wins).
- `GET /api/game/history` — Lists completed sessions.
- `DELETE /api/game/history` — Clears completed history (`{ confirm: true }`).

## Statistics, Achievements & Settings
- `GET /api/statistics` — Returns persisted player statistics and recent expeditions.
- `POST /api/statistics/reset` — Resets statistics and unlocked achievements (`{ confirm: true }`).
- `GET /api/achievements` — Returns all 9 achievements and unlock status.
- `GET /api/settings` — Returns theme, sound, animation, and reduced-motion preferences.
- `PUT /api/settings` — Updates player preferences.
