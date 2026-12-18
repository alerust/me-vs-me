// Sign-in and session. Tokens live only in an encrypted, httpOnly cookie on the person's own device:
// there is no database, so there is nothing of theirs to leak, keep or delete here.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

const WEB = process.env.HEVY_WEB || 'https://hevy.com';
const API = process.env.HEVY_API || 'https://api.hevyapp.com';
const ID = () => process.env.HEVY_CLIENT_ID || '';
const SECRET = () => process.env.HEVY_CLIENT_SECRET || '';
export const ready = () => Boolean(ID() && SECRET());

const COOKIE = '__Host-mvm', WAIT = '__Host-mvm_wait', STATE = '__Host-mvm_state', CHUNK = 3500, AGE = 60 * 60 * 24 * 60, SHORT = 600;
const key = () => Buffer.from(hkdfSync('sha256', SECRET(), 'me-vs-me', 'session cookie v1', 32));

export function seal(data) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
export function unseal(text) {
  try {
    const b = Buffer.from(text, 'base64url'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch { return null; }
}

const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(/; */).filter(Boolean).map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; }));
const put = (name, value, age, open) => `${name}=${value}; Path=/; Max-Age=${age}; Secure; SameSite=Lax${open ? '' : '; HttpOnly'}`;
const add = (res, list) => res.setHeader('Set-Cookie', [...[res.getHeader('Set-Cookie') ?? []].flat(), ...list]);

const read = (req, name) => {
  const c = cookies(req);
  let text = '';
  for (let i = 0; c[name + i]; i++) text += c[name + i];
  return text ? unseal(text) : null;
};
const write = (name, data, age) => {
  const parts = data ? seal(data).match(new RegExp(`.{1,${CHUNK}}`, 'g')) : [];
  return [0, 1, 2].map((i) => put(name + i, parts[i] ?? '', parts[i] ? age : 0));
};
export const readSession = (req) => read(req, COOKIE);
export const writeSession = (res, s) => add(res, [...write(COOKIE, s, AGE), put('mvm_on', '1', AGE, true)]);
export const clearSession = (res) => add(res, [...write(COOKIE, null), put('mvm_on', '', 0, true)]);

/** A sign-in that finished in another browser waits here until the person says yes. */
export const readWaiting = (req) => { const w = read(req, WAIT); return w && w.until > Date.now() ? w.s : null; };
export const writeWaiting = (res, s) => add(res, write(WAIT, { s, until: Date.now() + SHORT * 1000 }, SHORT));
export const clearWaiting = (res) => add(res, write(WAIT, null));

const sign = (text) => createHmac('sha256', key()).update('state ' + text).digest('base64url');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function newState(res) {
  const text = `${Date.now().toString(36)}.${randomBytes(24).toString('base64url')}`, state = `${text}.${sign(text)}`;
  add(res, [put(STATE, state, SHORT)]);
  return state;
}
/**
 * 'here': the same browser that started. 'elsewhere': a sign-in we did start, finished in another browser.
 * That is normal on phones: hevy.com opens the Hevy app, and the app returns to the default browser,
 * which may not be the one the link was opened in (Instagram, WhatsApp and Discord have their own).
 */
export function checkState(req, res, given) {
  const kept = cookies(req)[STATE] || '', [time, random, sig] = String(given ?? '').split('.');
  add(res, [put(STATE, '', 0)]);
  if (!time || !random || !sig || !same(sig, sign(`${time}.${random}`))) return null;
  if (Date.now() - parseInt(time, 36) > SHORT * 1000) return null;
  return kept && same(kept, given) ? 'here' : 'elsewhere';
}

/** One fixed public address, so Hevy's redirect always matches the one registered. */
export function origin(req) {
  const fixed = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (fixed) return fixed.replace(/\/+$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${/^localhost(:|$)/.test(host) ? 'http' : 'https'}://${host}`;
}
export const callbackUrl = (req) => `${origin(req)}/api/callback`;
export const authorizeUrl = (req, state) => `${WEB}/oauth/authorize?${new URLSearchParams({ client_id: ID(), redirect_uri: callbackUrl(req), state })}`;

async function token(fields) {
  const r = await fetch(`${WEB}/api/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ ...fields, client_id: ID(), client_secret: SECRET() }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Object.assign(new Error('token'), { status: r.status });
  const d = await r.json();
  if (!d.access_token || !d.refresh_token) throw Object.assign(new Error('token'), { status: 502 });
  return { a: d.access_token, r: d.refresh_token, e: Date.now() + (d.expires_in ?? 3600) * 1000, u: d.username };
}
export const exchange = (code) => token({ grant_type: 'authorization_code', code });
/** Refresh tokens work once, so the new one is saved in the same response that uses it. */
export const refresh = async (s) => ({ ...(await token({ grant_type: 'refresh_token', refresh_token: s.r })), u: s.u });

export async function workoutsPage(access, page) {
  const r = await fetch(`${API}/v1/workouts?page=${page}&pageSize=10`, { headers: { authorization: `Bearer ${access}`, accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (r.status === 404 && page > 1) return { workouts: [], page_count: page - 1 };
  if (!r.ok) throw Object.assign(new Error('hevy'), { status: r.status });
  return r.json();
}
