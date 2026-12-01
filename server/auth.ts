import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { NextFunction, Request, Response } from 'express';
import type { PlayerProfile } from './types.ts';

const COOKIE_NAME = 'mq_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 180; // 180 days
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32);

function getSigningKey(): Buffer {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return EPHEMERAL_SIGNING_KEY;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', getSigningKey()).update(rawToken).digest('hex');
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() : null;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
  const originHeader = String(req.headers.origin ?? '').toLowerCase();
  const refererHeader = String(req.headers.referer ?? '').toLowerCase();
  const isHttps =
    req.secure ||
    forwardedProto.includes('https') ||
    originHeader.startsWith('https://') ||
    refererHeader.startsWith('https://');

  res.cookie(COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps ? true : undefined,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function createSessionToken(db: DatabaseSync, playerId: string): string {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;

  db.prepare(`
    INSERT INTO player_sessions (token_hash, player_id, expires_at)
    VALUES (?, ?, ?)
  `).run(tokenHash, playerId, expiresAt);

  return rawToken;
}

export function createGuestPlayer(db: DatabaseSync): PlayerProfile {
  const id = `plr_${crypto.randomUUID()}`;
  const displayName = 'Treasure Hunter';
  db.prepare(`
    INSERT INTO players (id, display_name, is_guest)
    VALUES (?, ?, 1)
  `).run(id, displayName);

  db.prepare(`
    INSERT INTO player_statistics (player_id) VALUES (?)
  `).run(id);

  db.prepare(`
    INSERT INTO player_preferences (player_id) VALUES (?)
  `).run(id);

  const row = db
    .prepare('SELECT id, display_name, username, is_guest, created_at FROM players WHERE id = ?')
    .get(id) as {
    id: string;
    display_name: string;
    username: string | null;
    is_guest: number;
    created_at: string;
  };

  return {
    id: row.id,
    displayName: row.display_name,
    username: row.username,
    isGuest: row.is_guest === 1,
    createdAt: row.created_at,
  };
}

export interface AuthenticatedRequest extends Request {
  player: PlayerProfile;
  sessionTokenHash: string;
  rawSessionToken?: string;
}

export function resolvePlayerMiddleware(db: DatabaseSync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const bearerToken = extractBearerToken(req.headers.authorization);
      const cookies = parseCookies(req.headers.cookie);
      const cookieToken = cookies[COOKIE_NAME];

      const candidateTokens = [bearerToken, cookieToken].filter(
        (t): t is string => typeof t === 'string' && t.length >= 20
      );

      let playerRow:
        | {
            id: string;
            display_name: string;
            username: string | null;
            is_guest: number;
            created_at: string;
            token_hash: string;
            raw_token: string;
          }
        | undefined;

      const now = Date.now();
      for (const rawToken of candidateTokens) {
        const tokenHash = hashToken(rawToken);
        const found = db
          .prepare(
            `SELECT p.id, p.display_name, p.username, p.is_guest, p.created_at, s.token_hash
             FROM player_sessions s
             JOIN players p ON p.id = s.player_id
             WHERE s.token_hash = ? AND s.expires_at > ?`
          )
          .get(tokenHash, now) as
          | {
              id: string;
              display_name: string;
              username: string | null;
              is_guest: number;
              created_at: string;
              token_hash: string;
            }
          | undefined;

        if (found) {
          playerRow = { ...found, raw_token: rawToken };
          break;
        }
      }

      if (!playerRow) {
        const guest = createGuestPlayer(db);
        const newRawToken = createSessionToken(db, guest.id);
        setSessionCookie(req, res, newRawToken);
        (req as AuthenticatedRequest).player = guest;
        (req as AuthenticatedRequest).sessionTokenHash = hashToken(newRawToken);
        (req as AuthenticatedRequest).rawSessionToken = newRawToken;
      } else {
        (req as AuthenticatedRequest).player = {
          id: playerRow.id,
          displayName: playerRow.display_name,
          username: playerRow.username,
          isGuest: playerRow.is_guest === 1,
          createdAt: playerRow.created_at,
        };
        (req as AuthenticatedRequest).sessionTokenHash = playerRow.token_hash;
        (req as AuthenticatedRequest).rawSessionToken = playerRow.raw_token;
      }

      next();
    } catch {
      res.status(500).json({ error: 'Unable to verify player session.' });
    }
  };
}

export function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    next();
    return;
  }

  if (extractBearerToken(req.headers.authorization)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  if (!origin && !req.headers.cookie) {
    next();
    return;
  }

  res.status(403).json({ error: 'Invalid request origin.' });
}
