import { authorizeUrl, newState, origin, ready } from '../lib/hevy.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!ready()) return res.writeHead(302, { Location: '/api/setup' }).end();
  // Started on a preview address? Move to the registered one first, or the state cookie would be lost.
  const home = new URL(origin(req)), here = req.headers['x-forwarded-host'] || req.headers.host;
  if (home.host !== here) return res.writeHead(302, { Location: `${home.origin}/api/login` }).end();
  const url = authorizeUrl(req, newState(res));
  res.writeHead(302, { Location: url }).end();
}
