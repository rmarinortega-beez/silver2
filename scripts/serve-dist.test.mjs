import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';

import { createStaticHandler, resolveRequestFile } from './serve-dist.mjs';

let root;
let server;
let origin;

before(async () => {
  root = mkdtempSync(join(tmpdir(), 'silver2-static-'));
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'index.html'), '<main>Silver2</main>');
  writeFileSync(join(root, 'assets', 'main.js'), 'console.log("ok");');
  server = createServer(createStaticHandler(root));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  rmSync(root, { recursive: true, force: true });
});

test('serves Angular route fallback and content security headers', async () => {
  const response = await fetch(`${origin}/rally`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await response.text(), '<main>Silver2</main>');
});

test('serves existing static assets but does not turn missing assets into the SPA shell', async () => {
  const asset = await fetch(`${origin}/assets/main.js`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type'), /text\/javascript/);

  const missingAsset = await fetch(`${origin}/assets/missing.js`);
  assert.equal(missingAsset.status, 404);
});

test('rejects traversal and non-read methods', async () => {
  assert.equal(resolveRequestFile('/%2e%2e/package.json', root), null);
  const response = await fetch(`${origin}/`, { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});
