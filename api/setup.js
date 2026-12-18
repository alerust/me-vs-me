// For whoever deploys a copy: the exact values to paste, and what is still missing. Never shows the keys.
import { callbackUrl, ready } from '../lib/hevy.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export default function handler(req, res) {
  const it = /^it/i.test(req.headers['accept-language'] || ''), url = esc(callbackUrl(req)), has = (k) => Boolean(process.env[k]);
  const row = (k) => `<li><code>${k}</code>: ${has(k) ? (it ? 'presente' : 'set') : it ? '<b>manca</b>' : '<b>missing</b>'}</li>`;
  const t = it
    ? { h: ready() ? 'Tutto pronto.' : 'Mancano le chiavi di Hevy.', a: 'Redirect URI da incollare nell’app su developers.hevy.com/apps', b: 'Permesso da scegliere', c: 'Variabili su Vercel (Settings, Environment Variables). Dopo averle aggiunte serve un nuovo Deploy.', d: 'Vai all’app' }
    : { h: ready() ? 'All set.' : 'The Hevy keys are missing.', a: 'Redirect URI to paste in the app at developers.hevy.com/apps', b: 'Permission to choose', c: 'Variables on Vercel (Settings, Environment Variables). Redeploy after adding them.', d: 'Open the app' };
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(`<!DOCTYPE html><html lang="${it ? 'it' : 'en'}"><meta charset="utf-8"><title>Me vs Me setup</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/app.css">
<style>article{max-width:62ch;margin:0 auto;padding:26px 20px;display:grid;gap:12px}code{font-size:17px;background:var(--fill);padding:3px 6px;overflow-wrap:anywhere;user-select:all}</style>
<header class="top"><a class="mark" href="/">Me vs Me</a></header><article><h1>${t.h}</h1><h3>${t.a}</h3><p><code>${url}</code></p><h3>${t.b}</h3><p><code>read-workout</code></p><h3>${t.c}</h3><ul>${row('HEVY_CLIENT_ID')}${row('HEVY_CLIENT_SECRET')}</ul><p><a href="/">${t.d}</a></p></article>`);
}
