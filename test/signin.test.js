import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { HEVY_WEB: 'http://localhost:4101', HEVY_API: 'http://localhost:4101', HEVY_CLIENT_ID: 'id', HEVY_CLIENT_SECRET: 'top-secret' });
const { serve, mockHevy, apiWorkouts } = await import('./dev-server.js');
const H = await import('../lib/hevy.js');
const APP = 'http://localhost:4100';
let app, hevy, total;

/** A browser's cookie jar, in five lines. */
const jar = () => {
  const c = new Map();
  return { c, async go(url, o = {}) {
    const r = await fetch(url, { redirect: 'manual', ...o, headers: { cookie: [...c].map((x) => x.join('=')).join('; ') } });
    for (const s of r.headers.getSetCookie()) { const [, k, v] = s.match(/^([^=]+)=([^;]*)/); /Max-Age=0/.test(s) ? c.delete(k) : c.set(k, v); }
    return r;
  } };
};
const signIn = async (j) => {
  const a = await j.go(APP + '/api/login'), b = await fetch(a.headers.get('location'), { redirect: 'manual' });
  return j.go(b.headers.get('location'));
};
before(async () => { const w = await apiWorkouts(); total = w.length; app = await serve(4100); hevy = await mockHevy(4101, w); });
after(() => { app.close(); hevy.server.close(); });

test('sign in, load every workout, sign out', async () => {
  const j = jar(), back = await signIn(j);
  assert.equal(back.headers.get('location'), '/');
  const r = await j.go(APP + '/api/workouts?pages=6'), d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.user, 'jane_lifts');
  assert.equal(d.workouts.length, total);
  assert.equal(d.more, false);
  assert.ok(!JSON.stringify(d).includes('private'));
  assert.match(r.headers.get('cache-control'), /no-store/);
  await j.go(APP + '/api/logout', { method: 'POST' });
  assert.equal([...j.c.keys()].length, 0);
  assert.equal((await j.go(APP + '/api/workouts')).status, 401);
});
test('the browser never sees a token or the secret', async () => {
  const j = jar();
  const r = await signIn(j);
  for (const s of r.headers.getSetCookie().filter((x) => x.startsWith('__Host-mvm') && !/Max-Age=0/.test(x))) assert.match(s, /HttpOnly/);
  const seen = JSON.stringify([...j.c]) + (await (await j.go(APP + '/api/workouts')).text());
  for (const x of ['top-secret', 'access_token', ...hevy.access, ...hevy.refresh]) assert.ok(!seen.includes(`"${x}"`));
});
test('a forged or reused callback is refused', async () => {
  const j = jar();
  await j.go(APP + '/api/login');
  assert.equal((await j.go(APP + '/api/callback?code=x&state=wrong')).headers.get('location'), '/?error=state');
  assert.equal((await jar().go(APP + '/api/callback?code=x')).headers.get('location'), '/?error=state');
});
test('finished in another browser: the person is asked, and nothing happens without a yes', async () => {
  const a = jar(), b = jar();
  const auth = await fetch((await a.go(APP + '/api/login')).headers.get('location'), { redirect: 'manual' });
  assert.equal((await b.go(auth.headers.get('location'))).headers.get('location'), '/?confirm=1');
  assert.equal((await b.go(APP + '/api/workouts')).status, 401, 'not connected yet');
  assert.deepEqual(await (await b.go(APP + '/api/confirm')).json(), { user: 'jane_lifts' });
  assert.equal((await b.go(APP + '/api/confirm', { method: 'POST' })).status, 200);
  assert.equal((await b.go(APP + '/api/workouts')).status, 200);
  assert.equal((await b.go(APP + '/api/confirm')).status, 404, 'asked once only');
  // the same account again, in a browser where it is already connected: no need to ask
  const again = await fetch((await a.go(APP + '/api/login')).headers.get('location'), { redirect: 'manual' });
  assert.equal((await b.go(again.headers.get('location'))).headers.get('location'), '/');
  assert.equal((await b.go(APP + '/api/workouts')).status, 200);
});
test('saying no in the other browser leaves nothing behind', async () => {
  const a = jar(), b = jar();
  const auth = await fetch((await a.go(APP + '/api/login')).headers.get('location'), { redirect: 'manual' });
  await b.go(auth.headers.get('location'));
  await b.go(APP + '/api/confirm', { method: 'DELETE' });
  assert.equal(b.c.size, 0);
});
test('a sign-in older than ten minutes is refused', () => {
  const real = Date.now, jarRes = { h: [], getHeader() { return this.h; }, setHeader(_, v) { this.h = v; } };
  const state = H.newState(jarRes), req = { headers: { cookie: '' } };
  assert.equal(H.checkState(req, jarRes, state), 'elsewhere');
  Date.now = () => real() + 11 * 60e3;
  try { assert.equal(H.checkState(req, jarRes, state), null); } finally { Date.now = real; }
  assert.equal(H.checkState(req, jarRes, state.slice(0, -3) + 'abc'), null);
});
test('saying no on Hevy is not an error page', async () => {
  hevy.deny = true;
  assert.equal((await signIn(jar())).headers.get('location'), '/?error=denied');
  hevy.deny = false;
});
test('an expired token is renewed once and the new one is kept', async () => {
  const j = jar();
  await signIn(j);
  hevy.access.clear();
  assert.equal((await j.go(APP + '/api/workouts')).status, 200);
  assert.equal((await j.go(APP + '/api/workouts')).status, 200);
});
test('permission removed in Hevy: the session ends cleanly', async () => {
  const j = jar();
  await signIn(j);
  hevy.access.clear();
  hevy.refresh.clear();
  assert.equal((await j.go(APP + '/api/workouts')).status, 401);
  assert.equal([...j.c.keys()].length, 0);
});
test('Hevy busy or down: told apart, and the session survives', async () => {
  const j = jar();
  await signIn(j);
  hevy.fail = 429;
  assert.equal((await j.go(APP + '/api/workouts')).status, 429);
  hevy.fail = 500;
  assert.equal((await j.go(APP + '/api/workouts')).status, 502);
  hevy.fail = 0;
  assert.equal((await j.go(APP + '/api/workouts')).status, 200);
});
test('a tampered cookie is worthless', () => {
  const s = H.seal({ a: 1 });
  assert.deepEqual(H.unseal(s), { a: 1 });
  assert.equal(H.unseal(s.slice(0, -2) + (s.endsWith('AA') ? 'BB' : 'AA')), null);
});
