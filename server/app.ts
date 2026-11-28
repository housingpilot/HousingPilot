import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { logEvent } from './lib/logger.ts';
import { buildApiRouter } from './routes/integrations.ts';

export function createExpressApp(): Express {
  const app = express();

  app.disable('x-powered-by');

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Capture raw request buffer for cryptographic HMAC-SHA256 webhook verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as Request).rawBody = Buffer.from(buf);
      },
    })
  );

  // Mount API routes
  app.use('/api', buildApiRouter());

  // Structured API error handler (never leaks secrets or stack traces to clients)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    logEvent('ERROR', 'expressApp', 'Unhandled server error', {
      path: req.path,
      method: req.method,
      error: message,
    });
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
