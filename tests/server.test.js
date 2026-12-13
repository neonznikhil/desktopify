'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../src/server');

let server;
let base;
before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('health endpoint responds', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.ok, true);
});

test('index page serves the renderer shell', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /LastWave/);
  assert.match(html, /id="audio"/);
});

test('unknown api route 404s as JSON', async () => {
  const res = await fetch(`${base}/api/nope`);
  assert.equal(res.status, 404);
});

test('boundedRange caps open-ended and oversized ranges at 512KB chunks', async () => {
  const { boundedRange, BOUNDED_RANGE_BYTES } = require('../src/server');
  assert.equal(boundedRange(undefined), null);
  assert.equal(boundedRange('bytes=0-1023'), 'bytes=0-1023');
  assert.equal(boundedRange('bytes=1048576-'), `bytes=1048576-${1048576 + BOUNDED_RANGE_BYTES - 1}`);
  assert.equal(boundedRange('bytes=0-99999999'), `bytes=0-${BOUNDED_RANGE_BYTES - 1}`);
});

test('path traversal is refused', async () => {
  const res = await fetch(`${base}/../src/server.js`);
  assert.notEqual(res.status, 200);
});
