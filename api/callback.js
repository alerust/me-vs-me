import { checkState, exchange, readSession, ready, writeSession, writeWaiting } from '../lib/hevy.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const back = (query) => res.writeHead(302, { Location: query ? `/?${query}` : '/' }).end();
  if (!ready()) return back('error=setup');
  const q = new URL(req.url, 'http://x').searchParams, where = checkState(req, res, q.get('state'));
  if (q.get('error')) return back('error=denied');
  if (!where || !q.get('code')) return back('error=state');
  let s;
  try { s = await exchange(q.get('code')); } catch { return back('error=token'); }
  // Another browser, and not simply the same account again? Ask first, so a link sent by
  // someone else can never connect a stranger's account without the person noticing.
  if (where === 'elsewhere' && (!s.u || readSession(req)?.u !== s.u)) { writeWaiting(res, s); return back('confirm=1'); }
  writeSession(res, s);
  back();
}
