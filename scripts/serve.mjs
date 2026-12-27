#!/usr/bin/env node
/**
 * Zero-dependency static file server for the HARD PRESS sample storefront.
 *
 * Usage:
 *   node scripts/serve.mjs [--port 4173]
 *
 * The server binds to 127.0.0.1, serves only regular files inside the project
 * root, refuses path traversal, and never caches responses.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
const DEFAULT_PORT = 4173;
const MIN_PORT = 1;
const MAX_PORT = 65535;

/** @type {ReadonlyMap<string, string>} */
const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/markdown; charset=utf-8'],
]);

/**
 * Reads a port from CLI arguments, then the environment, then the default.
 *
 * @param {string[]} argv - Process arguments after the script name.
 * @param {NodeJS.ProcessEnv} env - Environment variables.
 * @returns {number} A valid TCP port.
 * @throws {RangeError} When the supplied port is not an integer in 1–65535.
 */
function resolvePort(argv, env) {
  let raw = env.PORT ?? String(DEFAULT_PORT);
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--port' && argv[index + 1]) {
      raw = argv[index + 1];
    } else if (argv[index].startsWith('--port=')) {
      raw = argv[index].slice('--port='.length);
    }
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new RangeError(`Invalid port "${raw}". Use an integer from ${MIN_PORT} to ${MAX_PORT}.`);
  }
  return port;
}

/**
 * Maps a request pathname to an absolute file path inside the project root.
 *
 * @param {string} pathname - URL pathname, e.g. "/shop.html".
 * @returns {string | null} Absolute path, or null when the path is malformed or escapes root.
 */
function resolveRequestPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) {
    return null;
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const absolute = path.resolve(ROOT, relative);
  if (absolute !== ROOT && !absolute.startsWith(ROOT + path.sep)) {
    return null;
  }
  return absolute;
}

/**
 * Builds a small styled error page.
 *
 * @param {string} title - Headline shown to the visitor.
 * @param {string} detail - One-line explanation.
 * @returns {string} Complete HTML document.
 */
function errorPage(title, detail) {
  return `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — HARD PRESS</title><body style="margin:0;background:#D8DDD3;color:#143D35;font:16px/1.5 Arial,sans-serif;display:grid;place-items:center;min-height:100vh"><main style="max-width:34rem;padding:2rem;border:2px solid #143D35;background:#F2F4EF;box-shadow:8px 8px 0 #B23A2A"><p style="font:500 12px/1 monospace;letter-spacing:.08em;text-transform:uppercase;margin:0 0 1rem">HARD PRESS · Static server</p><h1 style="margin:0 0 .75rem;font-size:2rem;line-height:1">${title}</h1><p style="margin:0">${detail}</p><p style="margin:1.25rem 0 0"><a href="/" style="color:#B23A2A;font-weight:700">Back to the shop floor</a></p></main></body></html>`;
}

/**
 * Writes a response body and ends the response, accounting for HEAD requests.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming request.
 * @param {import('node:http').ServerResponse} res - Response being built.
 * @param {number} status - HTTP status code.
 * @param {Buffer | string} body - Response payload.
 * @param {string} contentType - MIME type including charset where relevant.
 */
function send(req, res, status, body, contentType) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : payload);
}

/**
 * Serves one HTTP request.
 *
 * @param {import('node:http').IncomingMessage} req - Incoming request.
 * @param {import('node:http').ServerResponse} res - Outgoing response.
 * @returns {Promise<void>} Resolves once the response has been sent.
 */
async function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    send(req, res, 405, 'Method not allowed', 'text/plain; charset=utf-8');
    return;
  }
  const { pathname } = new URL(req.url ?? '/', `http://${HOST}`);
  const filePath = resolveRequestPath(pathname);
  if (!filePath) {
    send(
      req,
      res,
      400,
      errorPage('Bad address', 'That path does not point anywhere useful.'),
      'text/html; charset=utf-8',
    );
    return;
  }
  try {
    const details = await stat(filePath);
    if (!details.isFile()) {
      send(
        req,
        res,
        404,
        errorPage('Nothing here', 'That page has left the bench.'),
        'text/html; charset=utf-8',
      );
      return;
    }
    const body = await readFile(filePath);
    const type = MIME_TYPES.get(path.extname(filePath).toLowerCase()) ?? 'application/octet-stream';
    send(req, res, 200, body, type);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      send(
        req,
        res,
        404,
        errorPage('Nothing here', 'That page has left the bench.'),
        'text/html; charset=utf-8',
      );
      return;
    }
    process.stderr.write(`Failed to serve ${pathname}: ${String(error)}\n`);
    send(
      req,
      res,
      500,
      errorPage('Server trouble', 'The static server could not read that file.'),
      'text/html; charset=utf-8',
    );
  }
}

const port = resolvePort(process.argv.slice(2), process.env);
const server = createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    process.stderr.write(`Unhandled request error: ${String(error)}\n`);
    if (!res.headersSent) {
      send(req, res, 500, 'Server trouble', 'text/plain; charset=utf-8');
    } else {
      res.end();
    }
  });
});

server.on('error', (error) => {
  process.stderr.write(`Server error: ${String(error)}\n`);
  process.exitCode = 1;
});

server.listen(port, HOST, () => {
  process.stdout.write(`HARD PRESS is open at http://${HOST}:${port}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
