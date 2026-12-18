import { checkState, exchange, ready, writeSession } from '../lib/hevy.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const back = (error) => res.writeHead(302, { Location: error ? `/?error=${error}` : '/' }).end();
  if (!ready()) return back('setup');
  const q = new URL(req.url, 'http://x').searchParams;
  const ok = checkState(req, res, q.get('state'));
  if (q.get('error')) return back('denied');
  if (!ok || !q.get('code')) return back('state');
  try { writeSession(res, await exchange(q.get('code'))); } catch { return back('token'); }
  back();
}
