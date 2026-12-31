import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express, { type Express } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const DIST_SERVER_APP = path.resolve(process.cwd(), 'dist-server', 'app.mjs');

async function loadCreateApiApp(): Promise<() => Express> {
  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_SERVER_APP)) {
    const mod = (await import(pathToFileURL(DIST_SERVER_APP).href)) as {
      createApiApp: () => Express;
    };
    return mod.createApiApp;
  }

  try {
    const mod = await import('./src/server/app.js');
    return mod.createApiApp;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;
    if (code !== 'ERR_MODULE_NOT_FOUND') {
      throw err;
    }

    if (fs.existsSync(DIST_SERVER_APP)) {
      const mod = await import(pathToFileURL(DIST_SERVER_APP).href);
      return mod.createApiApp;
    }

    const nodeModule = await import('node:module');
    const maybeRegisterHooks = (
      nodeModule as {
        registerHooks?: (hooks: {
          resolve: (
            specifier: string,
            context: { parentURL?: string },
            nextResolve: (specifier: string, context: { parentURL?: string }) => unknown
          ) => unknown;
        }) => void;
      }
    ).registerHooks;

    if (typeof maybeRegisterHooks === 'function') {
      maybeRegisterHooks({
        resolve(specifier, context, nextResolve) {
          if (
            specifier.startsWith('.') &&
            specifier.endsWith('.js') &&
            context.parentURL?.startsWith('file://') &&
            !context.parentURL.includes('/node_modules/')
          ) {
            const parentDir = path.dirname(fileURLToPath(context.parentURL));
            const tsCandidate = path.resolve(parentDir, specifier.slice(0, -3) + '.ts');
            if (fs.existsSync(tsCandidate)) {
              return nextResolve(pathToFileURL(tsCandidate).href, context);
            }
          }
          return nextResolve(specifier, context);
        },
      });
      const mod = await import('./src/server/app.js');
      return mod.createApiApp;
    }

    throw err;
  }
}

async function startServer() {
  const createApiApp = await loadCreateApiApp();
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
