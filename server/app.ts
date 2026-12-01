import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { validateAuthConfig } from './auth.ts';
import { getDatabase } from './db.ts';
import { createApiRouter } from './routes.ts';

export async function createApiApp(): Promise<Express> {
  validateAuthConfig();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createApiRouter(await getDatabase()));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}

export function useApiErrorHandler(app: Express): void {
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    console.error('Unhandled request error:', err);
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });
}
