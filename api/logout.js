import { clearSession } from '../lib/hevy.js';

export default function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  clearSession(res);
  res.statusCode = 204;
  res.end();
}
