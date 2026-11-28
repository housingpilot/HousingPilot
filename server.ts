import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createExpressApp } from './server/app.ts';
import { logEvent } from './server/lib/logger.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createExpressApp();
  // Safely normalize //superadmin -> /superadmin internally without external redirect
  app.use((req, _res, next) => {
    if (/^\/{2,}super-?admin(\/|\?|$)/i.test(req.url)) {
      req.url = req.url.replace(/^\/+/, '/');
    }
    next();
  });

  // Serve iOS Universal Links & Android Digital Asset Links with strict application/json Content-Type
  app.get('/.well-known/apple-app-site-association', (_req, res, next) => {
    const filePath = path.resolve(process.cwd(), 'public', '.well-known', 'apple-app-site-association');
    if (!fs.existsSync(filePath)) return next();
    res.type('application/json').sendFile(filePath);
  });
  app.get('/.well-known/assetlinks.json', (_req, res, next) => {
    const filePath = path.resolve(process.cwd(), 'public', '.well-known', 'assetlinks.json');
    if (!fs.existsSync(filePath)) return next();
    res.type('application/json').sendFile(filePath);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      plugins: hmrDisabled
        ? [
            {
              name: 'disable-hmr-websocket-transport',
              transform(code, id) {
                if (
                  id.endsWith('/vite/dist/client/client.mjs') ||
                  id.endsWith('\\vite\\dist\\client\\client.mjs')
                ) {
                  return code.replace(
                    /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                    'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });'
                  );
                }
                return null;
              },
            },
          ]
        : [],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    logEvent('INFO', 'server', `HousingPilot full-stack server listening on port ${PORT}`, {
      mode: IS_PROD ? 'production' : 'development',
      port: PORT,
    });
  });
}

startServer().catch((error) => {
  logEvent('ERROR', 'server', 'Fatal error starting HousingPilot server', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
