// Runs Almanac on this computer for testing, with a built-in database.
// Nothing here is used by Netlify. Test data is kept in .local-data/.

import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = 8888;
const DB_PORT = 5433;

// Start the database and apply any migrations it hasn't run yet.
const db = await PGlite.create(path.join(ROOT, '.local-data'));
await db.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
const done = new Set((await db.query('SELECT name FROM local_migrations')).rows.map((row) => row.name));
const migrationsDir = path.join(ROOT, 'netlify/database/migrations');
for (const name of (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort()) {
  if (done.has(name)) continue;
  await db.exec(await readFile(path.join(migrationsDir, name), 'utf8'));
  await db.query('INSERT INTO local_migrations (name) VALUES ($1)', [name]);
  console.log(`Applied ${name}`);
}
await new PGLiteSocketServer({ db, host: '127.0.0.1', port: DB_PORT, maxConnections: 20 }).start();

process.env.NETLIFY_DB_URL = `postgres://postgres@127.0.0.1:${DB_PORT}/postgres?sslmode=disable`;
process.env.SETUP_CODE ??= 'local-setup-code-1234';

// Notification keys for local testing, kept in a file so they survive restarts.
const keyFile = path.join(ROOT, '.local-keys.json');
let keys;
try {
  keys = JSON.parse(await readFile(keyFile, 'utf8'));
} catch {
  const { generateVAPIDKeys } = await import('web-push');
  keys = generateVAPIDKeys();
  await writeFile(keyFile, JSON.stringify(keys));
}
process.env.VAPID_PUBLIC_KEY ??= keys.publicKey;
process.env.VAPID_PRIVATE_KEY ??= keys.privateKey;

// Load each function and its path, the way Netlify does.
const functions = [];
for (const file of await readdir(path.join(ROOT, 'netlify/functions'))) {
  const { default: handler, config } = await import(path.join(ROOT, 'netlify/functions', file));
  // Scheduled functions have no address; Netlify runs them on their schedule.
  if (!config?.path) continue;
  const pattern = new RegExp(`^${config.path.replace(/:\w+/g, '[^/]+')}$`);
  functions.push({ pattern, handler });
}

const headers = (await readFile(path.join(ROOT, 'netlify.toml'), 'utf8'))
  .matchAll(/^\s*([\w-]+) = "(.*)"$/gm)
  .filter(([, name]) => name.includes('-'))
  .map(([, name, value]) => [name, value])
  .toArray();
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer(async (incoming, outgoing) => {
    const url = new URL(incoming.url, `http://localhost:${PORT}`);
    const fn = functions.find(({ pattern }) => pattern.test(url.pathname));
    if (fn) {
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      const request = new Request(url, {
        method: incoming.method,
        headers: incoming.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const response = await fn.handler(request);
      outgoing.writeHead(response.status, [...response.headers].flat());
      return outgoing.end(await response.text());
    }
    const file = path.join(ROOT, 'public', url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(path.join(ROOT, 'public'))) return outgoing.writeHead(404).end();
    try {
      const body = await readFile(file);
      outgoing.writeHead(200, [['Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream'], ...headers].flat());
      outgoing.end(body);
    } catch {
      outgoing.writeHead(404).end('Not found');
    }
  })
  .listen(PORT, () => {
    console.log(`\nAlmanac is running at http://localhost:${PORT}`);
    console.log(`Setup code: ${process.env.SETUP_CODE}`);
    console.log('Open it in Chrome. Press Control-C to stop.\n');
  });
