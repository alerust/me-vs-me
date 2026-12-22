import * as E from './engine.js';
import { demo } from './demo.js';
import { LANGS, pickLang, hevyLang, cap } from './i18n.js';
import { animate, figureFor } from './figures.js';
import { drawRoad, drawTrace, drawStory } from './stage.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAY = 864e5, LB = 2.2046226;
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('mvm.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mvm.' + k, JSON.stringify(v)); } catch { /* private mode or full: the app still works */ } },
  clear() { try { Object.keys(localStorage).filter((k) => k.startsWith('mvm.')).forEach((k) => localStorage.removeItem(k)); } catch { /* nothing stored */ } },
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
const S = { source: 'demo', workouts: [], sessions: [], user: null, more: false, idx: 0, mode: 'last', lang: pickLang(store.get('lang')), unit: store.get('unit'), bw: store.get('bw', 75), track: null, busy: false };
let T = LANGS[S.lang], race = null, t = 0, raf = 0;

/* ---------- words and numbers ---------- */
const loc = () => (S.lang === 'it' ? 'it-IT' : /^en/i.test(navigator.language) ? navigator.language : 'en-GB');
const num = (v, d = 1) => v.toLocaleString(loc(), { maximumFractionDigits: d });
const weight = (kg) => (S.unit === 'lb' ? num(Math.round(kg * LB * 2) / 2) : num(kg, 2));
const date = (ms, o = { day: 'numeric', month: 'short' }) => new Date(ms).toLocaleDateString(loc(), o);
const midnight = (ms) => new Date(ms).setHours(0, 0, 0, 0);
const gapText = (g) => (E.verdict(g) === 'even' ? T.evenLabel : (g > 0 ? '+' : '−') + Math.max(1, Math.round(Math.abs(g))));
const setText = (s) => {
  if (s.r == null) return s.s != null ? (s.s >= 60 ? `${Math.floor(s.s / 60)}:${String(Math.round(s.s % 60)).padStart(2, '0')}` : `${Math.round(s.s)} s`) : s.d != null ? `${num(s.d / 1000, 2)} km` : '–';
  return s.w ? `${weight(s.w)}\u00a0×\u00a0${s.r}` : `×\u00a0${s.r}`;
};
function rivalName(r) {
  if (r.mode !== 'last' || !r.rivalTime) return T.rival[r.mode];
  const ago = Math.round((midnight(Date.now()) - midnight(r.rivalTime)) / DAY), day = date(r.rivalTime, { weekday: 'long' });
  if (ago < 7) return T.rivalDay(day);
  if (ago < 14) return S.lang === 'it' && day === 'domenica' ? 'il te di domenica scorsa' : T.rivalLastDay(day);
  return T.rivalDate(date(r.rivalTime));
}
function headline(r) {
  if (!r.raced) return T.noRace;
  const who = rivalName(r), n = Math.max(1, Math.round(Math.abs(r.total)));
  return r.verdict === 'even' ? T.even(who) : cap(T[r.verdict](who, n, T.reps(n)));
}

/* ---------- race tab ---------- */
function viewRace() {
  if (!S.sessions.length) return viewFew();
  const s = S.sessions[S.idx];
  race = E.race(S.sessions, S.idx, S.mode, S.bw);
  const can = (m) => m === 'last' || E.race(S.sessions, S.idx, m, S.bw).raced > 0;
  const raced = race.lifts.filter((l) => l.status === 'raced'), out = race.lifts.filter((l) => l.status !== 'raced');
  $('#main').innerHTML = `
  <section class="stage"><div class="wrap">
    <div class="left">
      <div class="pick">
        <button class="btn round" id="prev" aria-label="${T.prev}" ${S.idx ? '' : 'disabled'}>${arrow(-1)}</button>
        <div>${esc(s.title)}<small>${esc(date(s.time, { weekday: 'long', day: 'numeric', month: 'long' }))}</small></div>
        <button class="btn round" id="next" aria-label="${T.next}" ${S.idx < S.sessions.length - 1 ? '' : 'disabled'}>${arrow(1)}</button>
      </div>
      <h1 class="head" id="head">${esc(headline(race))}</h1>
      ${race.raced ? summary(raced) : ''}
      ${race.raced ? `<div class="acts"><button class="btn" id="replay">${T.skip}</button><button class="btn solid" id="share">${T.share}</button></div>` : `<p class="now">${T.noRaceText}</p>`}
      <div class="modes" role="group">${Object.keys(T.modes).map((m) => `<button data-mode="${m}" aria-pressed="${m === S.mode}" ${can(m) ? '' : 'disabled'}>${T.modes[m]}</button>`).join('')}</div>
      <p class="modehint">${T.modeHint[S.mode]}</p>
    </div>
    ${race.raced ? `<div class="right">
      <canvas class="road" id="road" role="img"></canvas>
      <p class="now" id="now"></p>
      <div class="tracebox"><canvas id="trace" aria-hidden="true"></canvas><input type="range" id="scrub" min="0" max="${race.points.length}" step="0.05" value="0" aria-label="${T.scrub}"></div>
    </div>` : ''}
  </div></section>
  <div class="wrap">
  ${raced.length ? `<section class="sec"><h2>${T.lifts}</h2><p class="soft">${T.tapLifts}</p>
    <ul class="lifts two">${raced.map(liftRow).join('')}</ul></section>` : ''}
  ${out.length ? `<section class="sec"><h2>${T.out}</h2><ul class="out">${out.map((l) => `<li><h3>${esc(l.title)}</h3><p class="soft">${why(l)}</p></li>`).join('')}</ul></section>` : ''}
  ${foot()}</div>`;
  $('#prev').onclick = () => go(S.idx - 1);
  $('#next').onclick = () => go(S.idx + 1);
  document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { S.mode = b.dataset.mode; viewRace(); }));
  if (!race.raced) { $('#head').textContent = T.noRace; return; }
  $('#replay').onclick = () => (raf ? finish() : play());
  $('#share').onclick = openShare;
  animate($('#main'));
  $('#scrub').oninput = (e) => { stop(); t = +e.target.value; paint(); label(); };
  still.matches ? finish() : play();
}
const arrow = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const why = (l) => (l.status === 'reset' ? (l.change == null ? T.why.resetPlain : T.why.reset(num(Math.abs(l.change) * 100, 0) + '%')) : T.why[l.status]);
/** The result at a glance, before any detail: one square per lift, the count, the best and the worst. */
function summary(raced) {
  const n = (k) => raced.filter((l) => l.verdict === k).length, by = [...raced].sort((a, b) => b.gap - a.gap);
  const best = by[0].verdict === 'win' ? by[0] : null, worst = by.at(-1).verdict === 'loss' ? by.at(-1) : null;
  const line = (label, l) => `<p class="bw"><span>${label}</span><b>${esc(l.title)}</b><em class="${l.verdict}">${gapText(l.gap)}</em></p>`;
  return `<div class="sum"><div class="sq" aria-hidden="true">${raced.map((l) => `<i class="${l.verdict}"></i>`).join('')}</div>
    <p class="count">${['win', 'even', 'loss'].map((k) => `<span><i class="${k}"></i><b>${n(k)}</b> ${T.sumKey[k](n(k))}</span>`).join('')}</p>
    ${best ? line(T.bestLift, best) : ''}${worst ? line(T.worstLift, worst) : ''}</div>`;
}
const liftRow = (l) => `<li class="recd"><details><summary>${figure(l.id, l.title, 'small')}<div><h3>${esc(l.title)}</h3><span class="dots" aria-hidden="true">${l.pairs.map((p) => `<i class="${E.verdict(p.gap)}"></i>`).join('')}</span></div><span class="gap ${l.verdict}">${gapText(l.gap)}</span></summary>
  <div class="sets">${l.pairs.map((p) => `<div><b class="${E.verdict(p.gap)}">${p.now ? setText(p.now) : '–'}</b><span>${p.then ? setText(p.then) : '–'}</span></div>`).join('')}</div>
  <p class="soft">${T.against} ${esc(date(l.when, { weekday: 'short', day: 'numeric', month: 'short' }))}</p></details></li>`;

function go(i) {
  if (i < 0 || i >= S.sessions.length) return;
  S.idx = i;
  if (S.mode !== 'last' && !E.race(S.sessions, i, S.mode, S.bw).raced) S.mode = 'last';
  viewRace();
}
function fit(c) {
  const k = Math.min(3, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext('2d');
  x.setTransform(k, 0, 0, k, 0, 0);
  x.clearRect(0, 0, w, h);
  return [x, w, h];
}
function paint() {
  const road = $('#road'), trace = $('#trace');
  if (!road || !race?.raced) return;
  drawRoad(...fit(road), race, t, { k: 1 });
  drawTrace(...fit(trace), race, t, { k: 1 });
}
function label() {
  const n = race.points.length, done = t >= n, p = race.points[Math.min(n - 1, Math.max(0, Math.ceil(t) - 1))];
  $('#replay').textContent = raf ? T.skip : T.replay;
  $('#scrub').value = t;
  $('#scrub').setAttribute('aria-valuetext', `${p.title}, ${T.set(p.set)}, ${gapText(p.total)}`);
  if (done) {
    $('#road').setAttribute('aria-label', headline(race));
    $('#now').textContent = T.scrubHint;
  } else {
    const a = p.now ? setText(p.now) : T.missed, b = p.then ? setText(p.then) : T.extra;
    $('#now').innerHTML = `<b>${esc(p.title)}, ${T.set(p.set)}</b>${a} <span aria-hidden="true">/</span> ${b}`;
  }
}
function stop() { cancelAnimationFrame(raf); raf = 0; }
function finish() { stop(); t = race.points.length; paint(); label(); }
function play() {
  stop();
  const n = race.points.length, ms = Math.max(2600, Math.min(7000, n * 210)), r = race;
  let from = null;
  t = 0;
  const tick = (now) => {
    if (r !== race || !$('#road')) return stop();
    from ??= now;
    const k = Math.min(1, (now - from) / ms);
    t = n * (k < 0.9 ? k : 0.9 + 0.1 * (1 - (1 - (k - 0.9) / 0.1) ** 2)); // ease over the line
    if (k >= 1) return finish();
    paint();
    label();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  paint();
  label();
}

/* ---------- next time ---------- */
function viewNext() {
  if (!S.sessions.length) return viewFew();
  const { tracks, next } = E.rotation(S.sessions);
  const cur = tracks.find((x) => x.session.id === S.track) ?? next;
  const name = (x) => esc(x.title) + (x.twin ? ` (${date(x.session.time, { weekday: 'short' })})` : '');
  const goals = cur.session.lifts.map((l) => ({ id: l.id, g: goal(l.id) })).filter((x) => x.g?.status === 'ok');
  const rest = cur.session.lifts.length - goals.length;
  const key = 'ticks.' + cur.session.id, ticks = new Set(store.get(key, []));
  $('#main').innerHTML = `
  <section class="banner"><div class="wrap"><h1>${T.nextTitle}</h1><p>${T.nextText}</p>
    <div class="scroll">${tracks.map((x) => `<button class="chip" data-track="${esc(x.session.id)}" aria-pressed="${x === cur}">${name(x)}<small>${x === next ? T.probably : T.lastDone(date(x.session.time, { day: 'numeric', month: 'short' }))}</small></button>`).join('')}</div>
  </div></section>
  <div class="wrap"><section class="sec" style="padding-top:22px"><div class="row"><p class="soft" id="count"></p><button class="btn" id="clear" ${ticks.size ? '' : 'hidden'}>${T.clear}</button></div>
  <ul class="lifts two">${goals.map(({ id, g }) => goalRow(id, g, ticks.has(id))).join('')}</ul>
  <p class="soft">${T.care}${rest ? ` ${T.why.timed}` : ''}</p></section>${foot()}</div>`;
  const count = () => { $('#count').textContent = T.ticked(goals.filter((x) => ticks.has(x.id)).length, goals.length); $('#clear').hidden = !ticks.size; };
  count();
  document.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => { S.track = b.dataset.track; const x = $('.scroll').scrollLeft; viewNext(); $('.scroll').scrollLeft = x; }));
  document.querySelectorAll('.tick').forEach((b) => (b.onclick = () => {
    const id = b.dataset.id, on = !ticks.has(id);
    on ? ticks.add(id) : ticks.delete(id);
    b.setAttribute('aria-pressed', on);
    b.closest('li').classList.toggle('done', on);
    store.set(key, [...ticks]);
    count();
  }));
  $('#clear').onclick = () => { store.set(key, []); viewNext(); };
  animate($('#main'));
}
const goalText = (p, w) => `${w ? `${weight(p.w)} ${S.unit} × ` : '× '}${p.reps.every((r) => r === p.reps[0]) && p.kind !== 'hold' ? p.reps[0] + (p.reps.length > 1 ? `, ${p.reps.slice(1).join(', ')}` : '') : p.reps.join(', ')}`;
/** "85 × 8, 8, 8" instead of the same weight three times over. */
const setsText = (sets) => sets.reduce((out, s) => { const last = out.at(-1); last && s.r != null && s.w && last.w === s.w ? last.r.push(s.r) : out.push({ w: s.w, r: [s.r], s }); return out; }, []).map((g) => (g.r.length > 1 ? `${weight(g.w)}\u00a0× ${g.r.join(', ')}` : setText(g.s))).join(' + ');
const goal = (id) => { const kit = figureFor(id, titleOf(id))?.split('/')[1]; return E.target(S.sessions, id, S.bw, S.unit === 'lb' ? 5 / LB : 2.5, ['bb', 'smith', 'plates'].includes(kit)); };
const titleOf = (id) => { for (let i = S.sessions.length - 1; i >= 0; i--) { const l = S.sessions[i].lifts.find((x) => x.id === id); if (l) return l.title; } return ''; };
const figure = (id, title, size = '') => { const fig = figureFor(id, title); return fig ? `<canvas class="fig ${size}" data-fig="${fig}" aria-hidden="true"></canvas>` : ''; };
function goalRow(id, g, on) {
  const p = g.pick, w = g.weighted && p.w > 0;
  return `<li class="${on ? 'done' : ''}"><div class="ex">${figure(id, g.title)}<div><h3>${esc(g.title)}</h3><p class="big">${goalText(p, w)}</p></div></div><div class="goal"><p class="kind">${g.tough && p.kind !== 'hold' ? T.tough(g.rpe && String(g.rpe).replace('.', S.lang === 'it' ? ',' : '.')) : T.pick[p.kind]}</p>
    <p class="alt">${T.lastWas}: ${setsText(g.last)}${g.alt ? `<br>${T.altWhy[g.alt.why](g.alt.stall + 1)} ${goalText(g.alt, g.weighted && g.alt.w > 0)}` : ''}</p>
    <button class="tick" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${T.tick}: ${esc(g.title)}"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></li>`;
}

/* ---------- progress ---------- */
const KINDS = ['up', 'flat', 'down', 'mixed'];
function viewProgress() {
  const z = E.season(S.sessions, S.bw);
  if (!z.races.length) return viewFew();
  const lifts = z.lifts.filter((l) => E.current(l.time, S.sessions)), count = (k) => lifts.filter((l) => E.progress(S.sessions, l.id, S.bw).kind === k).length;
  const hi = Math.max(4, ...z.races.map((r) => r.total)), lo = Math.min(-4, ...z.races.map((r) => r.total)), H = 184, y = (v) => ((hi - v) / (hi - lo)) * H;
  const best = z.races.reduce((a, b) => (b.total > a.total ? b : a)), rest = ['flat', 'down', 'mixed'].filter(count).map((k) => T.nowText[k](count(k))).join(', ');
  let month = -1;
  $('#main').innerHTML = `
  <section class="banner" style="padding-bottom:16px"><div class="wrap"><h1>${count('up') ? T.nowTitle(count('up')) : T.nowNone}</h1>${rest ? `<p class="lead">${rest}.</p>` : ''}
    <h2 class="days">${T.days}</h2><p>${T.daysText}</p>
    <div class="bars" tabindex="0" role="group" aria-label="${T.days}"><div class="in">${z.races.map((r) => {
      const m = new Date(r.session.time).getMonth(), tag = m !== month ? `<span>${date(r.session.time, { month: 'short' })}</span>` : '';
      month = m;
      const a = y(Math.max(0, r.total)), b = y(Math.min(0, r.total));
      return `<button class="${r.total < 0 ? 'l' : ''}" data-i="${S.sessions.indexOf(r.session)}" style="--t:${a.toFixed(1)}px;--h:${Math.max(3, b - a).toFixed(1)}px" aria-label="${esc(r.session.title)}, ${date(r.session.time)}: ${gapText(r.total)}">${tag}</button>`;
    }).join('')}</div></div></div></section>
  <div class="wrap">
    <div class="figs"><div><b>${num((z.win / z.races.length) * 100, 0)}%</b><span>${T.rate}</span></div><div><b>${z.streak}</b><span>${T.streak}</span></div><div><b>${gapText(best.total)}</b><span>${T.best}, ${date(best.session.time)}</span></div></div>
    ${lifts.length ? `<section class="sec" id="trends"></section>` : ''}
    ${grownSection(E.growth(S.sessions, S.bw))}
    ${S.more ? `<p style="padding-top:20px"><button class="btn" id="more">${T.more}</button></p>` : ''}
  ${foot()}</div>`;
  const bars = $('.bars');
  bars.scrollLeft = bars.scrollWidth;
  document.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { S.mode = 'last'; S.idx = +b.dataset.i; show('race'); }));
  if (lifts.length) drawTrends(lifts);
  moreButtons();
  if ($('#more')) $('#more').onclick = async (e) => { e.target.disabled = true; e.target.textContent = T.loading + '…'; await sync(Math.ceil(S.workouts.length / 10) + 6); show('progress'); };
}
const CUT = 8; // long lists start short
/** Where every lift stands, in plain words, and what to try on the ones that stopped moving. */
function drawTrends(lifts) {
  const groups = Object.fromEntries(KINDS.map((k) => [k, []]));
  for (const l of lifts) { const t = E.progress(S.sessions, l.id, S.bw); groups[t.kind].push({ l, t }); }
  const kinds = KINDS.filter((k) => groups[k].length), cur = groups[S.trend]?.length ? S.trend : kinds[0];
  $('#trends').innerHTML = `<h2>${T.rivals}</h2><p class="soft">${T.rivalsText}</p>
    <div class="scroll">${kinds.map((k) => `<button class="chip ${k}" data-kind="${k}" aria-pressed="${k === cur}"><b>${groups[k].length}</b> ${T.trends[k]}</button>`).join('')}</div>
    <ul class="lifts two">${groups[cur].map(({ l, t }, i) => trendRow(l, t, i)).join('')}</ul>${groups[cur].length > CUT ? `<button class="btn all" data-all="recd">${T.grownAll(groups[cur].length)}</button>` : ''}`;
  document.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => { S.trend = b.dataset.kind; const x = $('#trends .scroll').scrollLeft; drawTrends(lifts); $('#trends .scroll').scrollLeft = x; $(`[data-kind=${S.trend}]`).focus({ preventScroll: true }); }));
  moreButtons();
  animate($('#main'));
}
const ARROW = { up: 'M12 19V5M5.5 11.5L12 5l6.5 6.5', down: 'M12 5v14M5.5 12.5L12 19l6.5-6.5', flat: 'M5 12h14M12.5 5.5L19 12l-6.5 6.5', mixed: 'M8 19V5M4 9l4-4 4 4M16 5v14M12 15l4 4 4-4' };
const trendArrow = (k) => `<span class="arrow ${k}" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="${ARROW[k]}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
/** Am I better at it? The arrow says it, then the numbers: the best set a few times ago and the best set now. Tap for every time. */
function trendRow(l, t, i) {
  const h = t.history;
  const g = t.kind !== 'up' ? goal(l.id) : null, go = g?.status === 'ok' && g.pick.kind !== 'hold' ? `<p class="soft">${T.tryThis(goalText(g.pick.reps.every((r) => r === g.pick.reps[0]) ? { ...g.pick, reps: [g.pick.reps[0]] } : g.pick, g.weighted && g.pick.w > 0))}</p>` : '';
  const ba = t.from && t.times > 1 ? `<p class="ba">${setsText(t.from)} <span>→</span> ${setsText(t.to)} <small>${T.inTimes(t.times)}</small></p>` : '';
  const mark = (x) => (x == null ? '' : `<b class="${E.verdict(x)}">${E.verdict(x) === 'even' ? '=' : gapText(x)}</b>`);
  return `<li class="recd" ${i >= CUT ? 'hidden' : ''}><details><summary>${figure(l.id, l.title, 'small')}<div><h3>${esc(l.title)}</h3><p class="state ${t.kind}">${T.word[t.kind](t)}</p>${ba}${go}</div>${trendArrow(t.kind)}</summary>
    <ul class="hist">${h.slice(-10).reverse().map((o) => `<li><span>${esc(date(o.time, { weekday: 'short', day: 'numeric', month: 'short' }))}</span><span>${setText(o.best)}</span>${mark(o.gap)}</li>`).join('')}</ul></details></li>`;
}
const moreButtons = () => document.querySelectorAll('[data-all]').forEach((b) => (b.onclick = () => { document.querySelectorAll(`.${b.dataset.all}[hidden]`).forEach((x) => (x.hidden = false)); b.remove(); }));
function grownSection(list) {
  if (!list.length) return '';
  const up = list.filter((g) => g.change > 0.01).length, start = Math.min(...list.map((g) => g.points[0].time));
  const row = (g, i) => `<li class="grow" ${i >= CUT ? 'hidden' : ''}><div class="row"><h3>${esc(g.title)}</h3><span class="gap ${g.change > 0.01 ? 'win' : g.change < -0.01 ? 'loss' : ''}">${pct(g.change)}</span></div>
    <div class="tn"><p><small>${T.then}, ${date(g.first.time)}</small><b>${setText(g.first.set)}</b></p>${spark(g)}<p><small>${T.now}, ${date(g.last.time)}</small><b>${setText(g.last.set)}</b></p></div></li>`;
  return `<section class="sec"><h2>${T.grown}</h2><p class="soft">${T.grownText(date(start, { day: 'numeric', month: 'long' }), up, list.length)} ${T.grownHow}</p>
    <ul class="lifts two">${list.map(row).join('')}</ul>${list.length > CUT ? `<button class="btn all" data-all="grow">${T.grownAll(list.length)}</button>` : ''}</section>`;
}
const pct = (v) => (Math.abs(v) < 0.01 ? T.same : (v > 0 ? '+' : '−') + num(Math.abs(v) * 100, 0) + '%');
/** Every outing in between, so the two numbers have a story. */
function spark(g) {
  const v = g.points.map((p) => p.score), lo = Math.min(...v), hi = Math.max(...v), t0 = g.points[0].time, t1 = g.points.at(-1).time;
  const at = (p) => [4 + ((p.time - t0) / (t1 - t0)) * 92, hi === lo ? 18 : 32 - ((p.score - lo) / (hi - lo)) * 28];
  return `<svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><polyline points="${g.points.map((p) => at(p).map((n) => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function viewFew() {
  $('#main').innerHTML = `<section class="banner"><div class="wrap"><h1>${S.sessions.length ? T.few : T.none}</h1><p>${S.sessions.length ? T.fewText : T.noneText}</p></div></section><div class="wrap">${foot()}</div>`;
}

/* ---------- shared pieces ---------- */
const foot = () => `<footer class="foot"><nav><button type="button" data-open="how">${T.how}</button><a href="privacy.html">${T.privacy}</a><button type="button" data-open="settings">${T.settings}</button></nav><p>${T.indep}</p></footer>`;
const dlg = $('#dialog');
function open(title, body, actions = '') {
  dlg.innerHTML = `<div class="dlg"><header><h2>${title}</h2><button class="btn round" data-close aria-label="${T.close}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header>${body}${actions ? `<div class="acts">${actions}</div>` : ''}</div>`;
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
const list = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const openHow = () => open(T.how, list(T.howList));
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function openConsent() {
  open(T.consent, (standalone() ? `<p><b>${T.homeNote}</b></p>` : '') + list(T.consentList), `<a class="btn solid" style="display:grid;place-items:center;text-decoration:none" href="api/login">${T.consentGo}</a>`);
}
function openSettings() {
  const needs = S.workouts.some((w) => w.exercises.some((e) => E.ADDED.has(e.id) || E.ASSISTED.has(e.id)));
  open(T.settings, `
    <label class="field">${T.lang}<select id="f-lang"><option value="en">English</option><option value="it">Italiano</option></select></label>
    <label class="field">${T.unit}<select id="f-unit"><option value="kg">kg</option><option value="lb">lb</option></select></label>
    ${needs ? `<label class="field"><span>${T.body}<small>${T.bodyText}</small></span><input id="f-bw" type="number" inputmode="decimal" min="30" max="250" step="0.5" value="${S.unit === 'lb' ? Math.round(S.bw * LB) : S.bw}"></label>` : ''}
    ${S.source === 'hevy' && S.user ? `<p class="soft">${T.connectedAs(`<b>${esc(S.user)}</b>`)}</p>` : ''}`,
    S.source === 'hevy' ? `<button class="btn" id="bye">${T.disconnect}</button>` : '');
  $('#f-lang').value = S.lang;
  $('#f-unit').value = S.unit;
  $('#f-lang').onchange = (e) => { S.lang = e.target.value; T = LANGS[S.lang]; store.set('lang', S.lang); chrome(); show(); openSettings(); };
  $('#f-unit').onchange = (e) => { S.unit = e.target.value; store.set('unit', S.unit); show(); };
  if ($('#f-bw')) $('#f-bw').onchange = (e) => { const v = +e.target.value / (S.unit === 'lb' ? LB : 1); if (v >= 30 && v <= 250) { S.bw = Math.round(v * 10) / 10; store.set('bw', S.bw); show(); } };
  if ($('#bye')) $('#bye').onclick = async () => { await fetch('api/logout', { method: 'POST' }).catch(() => {}); store.clear(); location.replace('./'); };
}
async function openShare() {
  finish();
  await Promise.all([document.fonts.load('40px "Archivo Wide"'), document.fonts.load('600 40px "Archivo"')]).catch(() => {});
  const c = document.createElement('canvas'), raced = race.lifts.filter((l) => l.status === 'raced').sort((a, b) => b.gap - a.gap);
  drawStory(c, race, { headline: headline(race), sub: `${race.session.title}, ${date(race.session.time, { day: 'numeric', month: 'long' })}`, rows: raced.slice(0, 3).map((l) => [l.title, gapText(l.gap)]), tag: T.shareTag });
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')), file = new File([blob], 'me-vs-me.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
  const can = !window.MVM_PREVIEW && navigator.canShare?.({ files: [file] });
  open(T.share, `<img src="${url}" alt="${esc(headline(race))}"><p class="soft" style="text-align:center">${T.saveHint}</p>`,
    window.MVM_PREVIEW ? '' : can ? `<button class="btn solid" id="do">${T.shareGo}</button>` : `<a class="btn solid" style="display:grid;place-items:center;text-decoration:none" href="${url}" download="me-vs-me.png">${T.save}</a>`);
  if ($('#do')) $('#do').onclick = () => navigator.share({ files: [file] }).catch(() => {});
  dlg.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
}
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]')?.dataset.open;
  if (o === 'how') openHow();
  if (o === 'settings') openSettings();
});

function chrome() {
  document.documentElement.lang = S.lang;
  document.body.dataset.source = S.source;
  $('#note').textContent = S.source === 'demo' ? T.sampleNote : S.source === 'preview' ? T.mineNote : S.user ? T.connectedAs(S.user) : '';
  $('#connect').hidden = S.source !== 'demo';
  $('#connect').textContent = T.connect;
  $('#connect').onclick = openConsent;
  $('#gear').setAttribute('aria-label', T.settings);
  $('#gear').onclick = openSettings;
  $('#tabs').innerHTML = ['race', 'next', 'progress'].map((id, i) => `<button type="button" data-tab="${id}">${T.tabs[i]}</button>`).join('');
  document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => show(b.dataset.tab)));
}
const TABS = { race: viewRace, next: viewNext, progress: viewProgress };
const tab = () => (TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'race');
let shown = null;
function show(id = tab()) {
  if (tab() !== id) history.replaceState(null, '', '#' + id);
  stop();
  if (shown !== id) scrollTo(0, 0);
  shown = id;
  document.querySelectorAll('[data-tab]').forEach((b) => (b.dataset.tab === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  TABS[id]();
}
addEventListener('hashchange', () => show());
new ResizeObserver(() => { if (!raf) paint(); }).observe($('#main'));

function say(text) { $('#alert').textContent = text ?? ''; $('#alert').hidden = !text; }
function use(source, workouts) {
  S.source = source;
  S.workouts = workouts;
  S.sessions = E.toSessions(workouts);
  S.unit = store.get('unit') ?? E.guessUnit(workouts);
  // Nobody picked a language in the settings: speak the one their Hevy speaks.
  const l = source !== 'demo' && !store.get('lang') && hevyLang(workouts);
  if (l && l !== S.lang) { S.lang = l; T = LANGS[l]; chrome(); }
  S.idx = S.sessions.length - 1;
  S.mode = 'last';
  // Start on a workout that has a race to show.
  for (let i = S.idx; i > S.idx - 4 && i >= 0; i--) if (E.race(S.sessions, i, 'last', S.bw).raced) { S.idx = i; break; }
}
function loading() {
  $('#main').innerHTML = `<div class="load"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#17150d"/><g fill="none" stroke="#f5c400" stroke-opacity=".6" stroke-width="1.6"><circle cx="50" cy="50" r="43"/><circle cx="50" cy="50" r="24"/></g><g fill="#f5c400" font-family="Archivo Wide,Arial Black,sans-serif" font-size="14" text-anchor="middle"><text x="50" y="22">ME</text><text x="50" y="22" transform="rotate(180 50 50)">ME</text></g><circle cx="50" cy="50" r="6" fill="#f5c400"/></svg><h2>${T.loading}</h2></div>`;
}

/* ---------- Hevy ---------- */
// One request at a time: Hevy's refresh tokens work once, so two at once would end the session.
let flight = null, synced = 0;
const sync = (pages, quiet) => (flight ??= pull(pages ?? 6, quiet).finally(() => { flight = null; synced = Date.now(); }));
/** true: something new. false: nothing new, or Hevy did not answer. null: signed out. */
async function pull(pages, quiet) {
  const warn = (text) => { if (!quiet) say(text); return false; };
  let r;
  try { r = await fetch('api/workouts?pages=' + pages, { headers: { accept: 'application/json' } }); } catch { return warn(S.source === 'hevy' ? T.err.net : T.err.netNone); }
  if (!r.ok) {
    if (r.status === 401) { store.set('data', null); say(T.err.expired); return null; }
    return warn(r.status === 429 ? T.err.limit : S.source === 'hevy' ? T.err.net : T.err.netNone);
  }
  const d = await r.json();
  S.user = d.user;
  S.more = d.more;
  if (!d.workouts.length) return warn(T.none + ' ' + T.noneText);
  store.set('data', d);
  say();
  if (S.source === 'hevy' && JSON.stringify(d.workouts) === JSON.stringify(S.workouts)) return false;
  const at = S.sessions[S.idx]?.id, older = S.source === 'hevy' && d.workouts[0].id === S.workouts[0]?.id;
  use('hevy', d.workouts);
  if (older) S.idx = Math.max(0, S.sessions.findIndex((x) => x.id === at)); // older ones arrived: stay where you were
  return true;
}
// Back in the app after saving a workout in Hevy? Fetch it without being asked.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || S.source !== 'hevy' || Date.now() - synced < 30e3) return;
  const got = await sync(Math.max(6, Math.ceil(S.workouts.length / 10)), true);
  if (got === null) { use('demo', demo()); chrome(); show(); } else if (got && !dlg.open) show();
});
/** The sign-in came back to a different browser: say whose account it is, and ask. */
async function askHere() {
  const r = await fetch('api/confirm').catch(() => null);
  if (!r?.ok) return say(T.err.state);
  const { user } = await r.json();
  open(T.here, `<p>${T.hereText(`<b>${esc(user ?? T.account)}</b>`)}</p>`, `<button class="btn" id="no">${T.cancel}</button><button class="btn solid" id="yes">${T.hereYes}</button>`);
  $('#no').onclick = () => { fetch('api/confirm', { method: 'DELETE' }).catch(() => {}); dlg.close(); };
  $('#yes').onclick = async (e) => {
    e.target.disabled = true;
    const ok = await fetch('api/confirm', { method: 'POST' }).then((x) => x.ok, () => false);
    if (!ok) { dlg.close(); return say(T.err.state); }
    store.set('data', null);
    location.replace('./');
  };
}
async function start() {
  const q = new URLSearchParams(location.search);
  if (q.size) history.replaceState(null, '', location.pathname + location.hash);
  const on = /(?:^|; )mvm_on=1/.test(document.cookie), kept = store.get('data');
  if (window.MVM_PREVIEW) { use('preview', window.MVM_PREVIEW); chrome(); return show(); }
  if (kept?.workouts?.length) {
    S.user = kept.user; S.more = kept.more;
    use('hevy', kept.workouts); chrome(); show();
    const ok = await sync(Math.max(6, Math.ceil(S.workouts.length / 10)));
    if (ok === null) { use('demo', demo()); chrome(); show(); } else if (ok) { chrome(); show(); }
  } else if (on) {
    chrome(); loading();
    if (!(await sync())) use('demo', demo());
    chrome(); show();
  } else { use('demo', demo()); chrome(); show(); }
  const err = q.get('error');
  if (q.has('confirm')) askHere();
  else if (err && S.source !== 'hevy') say(T.err[err] ?? T.err.token); // already connected? then nothing is wrong
}
start();
document.fonts?.ready.then(() => { if (!raf) paint(); });
if ('serviceWorker' in navigator && !window.MVM_PREVIEW && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
