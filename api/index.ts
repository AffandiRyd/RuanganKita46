import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Request, Response } from 'express';
import { createApiApp } from '../src/server/app.ts';

const app = createApiApp();

export default function handler(
  req: IncomingMessage & { url?: string },
  res: ServerResponse
) {
  const rawUrl = req.url || '/api';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const forwardedPath = parsed.searchParams.get('__path');
    if (forwardedPath !== null) {
      parsed.searchParams.delete('__path');
      const cleanSubPath = forwardedPath.replace(/^\/+/, '');
      const remainingQuery = parsed.searchParams.toString();
      req.url = `/api${cleanSubPath ? `/${cleanSubPath}` : ''}${
        remainingQuery ? `?${remainingQuery}` : ''
      }`;
    }
  } catch {
    // Preserve original req.url if parsing fails
  }

  return app(req as unknown as Request, res as unknown as Response);
}
