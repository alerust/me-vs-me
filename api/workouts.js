import { clearSession, readSession, ready, refresh, workoutsPage, writeSession } from '../lib/hevy.js';
import { slim } from '../public/js/engine.js';

const MAX_PAGES = 40; // 400 workouts

export default async function handler(req, res) {
  const send = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'private, no-store'); res.end(JSON.stringify(body)); };
  if (req.method !== 'GET') return send(405, { error: 'method' });
  let s = ready() ? readSession(req) : null;
  if (!s) { clearSession(res); return send(401, { error: 'signin' }); }
  const asked = parseInt(new URL(req.url, 'http://x').searchParams.get('pages'), 10);
  const pages = Math.min(MAX_PAGES, Math.max(1, asked || 6));
  const renew = async () => { s = await refresh(s); writeSession(res, s); };
  try {
    let fresh = false;
    if (s.e < Date.now() + 60e3) { await renew(); fresh = true; }
    let first;
    try { first = await workoutsPage(s.a, 1); } catch (e) { if (e.status !== 401 || fresh) throw e; await renew(); first = await workoutsPage(s.a, 1); }
    const total = first.page_count ?? 1, want = Math.min(pages, total), all = [...(first.workouts ?? [])];
    for (let p = 2; p <= want; p += 5) {
      const some = await Promise.all(Array.from({ length: Math.min(5, want - p + 1) }, (_, i) => workoutsPage(s.a, p + i)));
      for (const x of some) all.push(...(x.workouts ?? []));
    }
    const seen = new Set();
    send(200, { user: s.u ?? null, more: want < total && want < MAX_PAGES, workouts: all.filter((w) => w?.id && !seen.has(w.id) && seen.add(w.id)).map(slim) });
  } catch (e) {
    if (e.message === 'token' ? e.status >= 400 && e.status < 500 && e.status !== 429 : e.status === 401 || e.status === 403) { clearSession(res); return send(401, { error: 'signin' }); }
    send(e.status === 429 ? 429 : 502, { error: e.status === 429 ? 'limit' : 'hevy' });
  }
}
