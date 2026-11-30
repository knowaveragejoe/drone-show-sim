// A local web server for the checks of the page: the smoke test and screenshot scripts. The
// script that starts it also closes it, so no server stays running after a check.
//
// Usage:
//   const site = await serveSite();
//   try { ... open site.url ... } finally { await site.close(); }
// A CommonJS script loads it with `await import('/path/to/tools/serve.js')`.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

/**
 * Starts a web server for the repository on a free port of 127.0.0.1.
 * @returns {Promise<{url: string, close: () => Promise<void>}>} the address of the page, and a
 *   function that stops the server and ends its open connections
 */
export async function serveSite() {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(join(ROOT, path === '/' ? 'index.html' : path));
    if (!file.startsWith(ROOT + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () =>
      new Promise((done) => {
        // A browser keeps its connections open, and a server waits for them before it stops.
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}
