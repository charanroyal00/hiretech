import test from 'node:test';
import assert from 'node:assert/strict';
import env from '../config/env.js';

const BASE_URL = `http://127.0.0.1:${env.port}/api`;

test('Security headers and x-powered-by removal are enforced', async () => {
  const res = await fetch(`${BASE_URL}/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
});

test('Malformed JSON and empty auth POST bodies return 400 instead of 500', async () => {
  const malformedRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email":',
  });
  const malformedJson = await malformedRes.json();
  assert.equal(malformedRes.status, 400);
  assert.equal(malformedJson.success, false);
  assert.match(malformedJson.message, /Malformed JSON/i);

  const emptyLoginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
  });
  assert.equal(emptyLoginRes.status, 400);

  const emptyRegisterRes = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
  });
  assert.equal(emptyRegisterRes.status, 400);
});

test('CORS allows configured CLIENT_URL origin and blocks unknown origins', async () => {
  const allowedOrigin = env.allowedOrigins[0] || 'http://localhost:5173';

  const allowedRes = await fetch(`${BASE_URL}/health`, {
    headers: { Origin: allowedOrigin },
  });
  assert.equal(allowedRes.status, 200);
  assert.equal(allowedRes.headers.get('access-control-allow-origin'), allowedOrigin);

  const blockedRes = await fetch(`${BASE_URL}/health`, {
    headers: { Origin: 'https://untrusted-origin.example.com' },
  });
  assert.equal(blockedRes.status, 403);
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
});

