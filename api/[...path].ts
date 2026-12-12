import type { Express, Request, Response } from 'express';
import { createApiApp, useApiErrorHandler } from '../server/app.ts';

let appPromise: Promise<Express> | undefined;

export function restoreApiPath(req: { url: string }): void {
  const requestUrl = new URL(req.url, 'https://mindquest.invalid');
  const apiPath = requestUrl.searchParams.get('__vercel_api_path');
  if (apiPath === null) {
    return;
  }

  requestUrl.searchParams.delete('__vercel_api_path');
  const query = requestUrl.searchParams.toString();
  req.url = `/api/${apiPath}${query ? `?${query}` : ''}`;
}

function getApiApp(): Promise<Express> {
  if (!appPromise) {
    appPromise = createApiApp()
      .then((app) => {
        useApiErrorHandler(app);
        return app;
      })
      .catch((error: unknown) => {
        appPromise = undefined;
        throw error;
      });
  }
  return appPromise;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    restoreApiPath(req);
    const app = await getApiApp();
    app(req, res);
  } catch (error) {
    console.error('Failed to initialize MindQuest API:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Internal server error.' }));
  }
}
