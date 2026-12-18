// Local stand-in for Vercel: static files from /public plus the functions in /api.
// `MOCK=1 npm run dev` also starts a pretend Hevy, so the whole sign-in can be tried without an account.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const ROOT = new URL('../public/', import.meta.url).pathname;

export async function serve(port = 3000) {
  const headers = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url))).headers[0].headers;
  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    for (const h of headers) res.setHeader(h.key, h.value);
    const fn = pathname.match(/^\/api\/([a-z]+)$/)?.[1];
    try {
      if (fn) return await (await import(`../api/${fn}.js`)).default(req, res);
      const file = join(ROOT, normalize(pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(ROOT)) throw new Error('outside');
      res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.statusCode = 404; res.end('Not found'); }
  });
  await new Promise((r) => server.listen(port, r));
  return server;
}

/** Follows Hevy's documented rules: codes and refresh tokens work once, tokens expire, pages of 10. */
export async function mockHevy(port, workouts) {
  const m = { codes: new Set(), refresh: new Set(), access: new Set(), fail: 0, calls: 0, n: 0 };
  const issue = () => { const k = ++m.n; m.access.clear(); m.access.add('a' + k); m.refresh.add('r' + k); return { access_token: 'a' + k, refresh_token: 'r' + k, token_type: 'Bearer', expires_in: 3600, user_id: 'u1', username: 'jane_lifts', profile_pic: null }; };
  m.server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), json = (s, b) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b)); };
    if (u.pathname === '/oauth/authorize') {
      const code = 'c' + ++m.n;
      m.codes.add(code);
      return res.writeHead(302, { Location: `${u.searchParams.get('redirect_uri')}?${new URLSearchParams(m.deny ? { error: 'access_denied', state: u.searchParams.get('state') } : { code, state: u.searchParams.get('state') })}` }).end();
    }
    if (u.pathname === '/api/token') {
      let b = '';
      for await (const c of req) b += c;
      const f = new URLSearchParams(b), one = f.get('grant_type') === 'refresh_token' ? [m.refresh, f.get('refresh_token')] : [m.codes, f.get('code')];
      if (f.get('client_secret') !== process.env.HEVY_CLIENT_SECRET || !one[0].delete(one[1])) return json(400, { error: 'invalid_grant' });
      return json(200, issue());
    }
    m.calls++;
    if (m.fail) { res.statusCode = m.fail; return res.end(); }
    if (!m.access.has((req.headers.authorization || '').slice(7))) return json(401, {});
    const page = +u.searchParams.get('page'), size = +u.searchParams.get('pageSize');
    json(200, { page, page_count: Math.max(1, Math.ceil(workouts.length / size)), workouts: workouts.slice((page - 1) * size, page * size) });
  });
  await new Promise((r) => m.server.listen(port, r));
  return m;
}

/** The demo lifter in the shape Hevy's API really uses. */
export async function apiWorkouts() {
  const { demo } = await import('../public/js/demo.js');
  return demo().sort((a, b) => b.start.localeCompare(a.start)).map((w) => ({
    id: w.id, title: w.title, routine_id: w.routine, description: 'private note', start_time: w.start, end_time: w.end, media: [],
    exercises: w.exercises.map((e, index) => ({ index, title: e.title, notes: 'private', exercise_template_id: e.id, superset_id: null, sets: e.sets.map((s, i) => ({ index: i, type: s.t, weight_kg: s.w, reps: s.r, distance_meters: null, duration_seconds: s.s, rpe: null, custom_metric: null })) })),
  }));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const port = +(process.env.PORT || 3000);
  if (process.env.MOCK) {
    Object.assign(process.env, { HEVY_WEB: `http://localhost:${port + 1}`, HEVY_API: `http://localhost:${port + 1}`, HEVY_CLIENT_ID: 'id', HEVY_CLIENT_SECRET: 'secret' });
    await mockHevy(port + 1, await apiWorkouts());
  }
  await serve(port);
  console.log(`Me vs Me on http://localhost:${port}`);
}
