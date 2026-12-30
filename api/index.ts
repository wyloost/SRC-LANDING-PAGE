import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/app.js';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.url && req.url.includes('__path=')) {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath && rewrittenPath.startsWith('/api/')) {
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
    }
  }
  app(req, res);
}
