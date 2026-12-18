import { clearWaiting, readWaiting, ready, writeSession } from '../lib/hevy.js';

// GET: which account is waiting? POST: yes, connect it here. DELETE: no.
export default function handler(req, res) {
  const send = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
  const s = ready() ? readWaiting(req) : null;
  if (!s) return send(404, {});
  if (req.method === 'GET') return send(200, { user: s.u ?? null });
  clearWaiting(res);
  if (req.method === 'POST') writeSession(res, s);
  send(200, {});
}
