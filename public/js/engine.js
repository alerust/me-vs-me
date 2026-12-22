// Me vs Me scoring engine. Pure functions, no DOM, no network.
// Everything the app claims about a race is computed here, and tested in /test.

// Standard Hevy exercises where the logged weight is added to, or taken off, your body weight.
export const ADDED = new Set(['729237D1', '19372ABC', '29472BE1', '10347BAC']);
export const ASSISTED = new Set(['E9E4089F', 'D23C609B', '2C37EC5E', '4B4BF8C2']);

export const SET_CAP = 3; // one set can never swing a race by more than this many reps
export const EXTRA_SET = 1; // an extra set is worth +1 rep, a missed set costs 1
export const EVEN = 0.5; // below half a rep it is a draw
// Going up a weight step is progress even when the reps dip: that is how double progression works
// (reach the top of the range, add weight, start again lower). So a real step up is worth this many reps,
// and a step back down costs the same, which keeps going up and down from being a free win.
export const STEP_BONUS = 1.5;
const isStep = (a, b) => Math.abs(a - b) >= Math.min(2.5, b * 0.02) - 1e-9;
const DAY = 864e5;

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

/** Keep only what the race needs. Runs on the server, so notes and photos never reach the browser. */
export function slim(w) {
  return {
    id: String(w.id ?? ''),
    title: String(w.title ?? ''),
    routine: w.routine_id ? String(w.routine_id) : null,
    start: w.start_time,
    end: w.end_time,
    exercises: (w.exercises ?? []).map((e) => ({
      id: String(e.exercise_template_id ?? e.title ?? ''),
      title: String(e.title ?? ''),
      sets: (e.sets ?? []).map((s) => ({
        t: s.type ?? 'normal',
        w: num(s.weight_kg),
        r: num(s.reps),
        s: num(s.duration_seconds),
        d: num(s.distance_meters),
        e: num(s.rpe),
      })),
    })),
  };
}

const dayKey = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
export const trackKey = (w) => w.routine || w.title.trim().toLowerCase();

/** Oldest first. Two halves of one routine logged on the same day count as one session. */
export function toSessions(workouts) {
  const sorted = workouts
    .filter((w) => w && !isNaN(new Date(w.start)))
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const out = [];
  const open = new Map();
  for (const w of sorted) {
    const k = dayKey(w.start) + '|' + trackKey(w);
    let s = open.get(k);
    if (!s) {
      s = { id: w.id, title: w.title, key: trackKey(w), start: w.start, time: +new Date(w.start), lifts: [] };
      open.set(k, s);
      out.push(s);
    }
    for (const e of w.exercises) {
      const sets = e.sets.filter((x) => x.t !== 'warmup');
      if (!sets.length) continue;
      const had = s.lifts.find((l) => l.id === e.id);
      if (had) had.sets.push(...sets);
      else s.lifts.push({ id: e.id, title: e.title, sets: [...sets] });
    }
  }
  return out.filter((s) => s.lifts.length);
}

/** What a set really loads, in kg. null means "reps only". */
export function loadOf(id, set, bw) {
  if (ADDED.has(id)) return bw + (set.w ?? 0);
  if (ASSISTED.has(id)) return Math.max(1, bw - (set.w ?? 0));
  return set.w > 0 ? set.w : null;
}
const usable = (l, bw) => l.sets.filter((s) => s.r > 0).map((s) => ({ ...s, load: loadOf(l.id, s, bw) }));
const e1 = (load, r) => load * (1 + r / 30); // Epley

/** Gap of one set against another, in reps at the old weight. Same weight: simply the rep difference.
 *  Different weight: Epley converts it, plus the step bonus. */
export function repGap(now, then) {
  let g;
  if (now.load == null || then.load == null) g = now.r - then.r;
  else {
    g = 30 * (e1(now.load, now.r) / then.load - 1) - then.r;
    if (isStep(now.load, then.load)) g += Math.sign(now.load - then.load) * STEP_BONUS;
  }
  return Math.max(-SET_CAP, Math.min(SET_CAP, g));
}

/** Pair sets in order, matching like with like (a back-off set is compared with a back-off set). */
export function align(now, then) {
  const n = now.length, m = then.length, GAP = 0.25;
  const cost = (a, b) => (a.load == null || b.load == null ? 0 : Math.abs(Math.log(a.load / b.load)));
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i][0] = i * GAP;
  for (let j = 1; j <= m; j++) D[0][j] = j * GAP;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      D[i][j] = Math.min(D[i - 1][j - 1] + cost(now[i - 1], then[j - 1]), D[i - 1][j] + GAP, D[i][j - 1] + GAP);
  const out = [];
  let i = n, j = m;
  while (i || j) {
    if (i && j && Math.abs(D[i][j] - D[i - 1][j - 1] - cost(now[i - 1], then[j - 1])) < 1e-9) out.unshift([now[--i], then[--j]]);
    else if (i && Math.abs(D[i][j] - D[i - 1][j] - GAP) < 1e-9) out.unshift([now[--i], null]);
    else out.unshift([null, then[--j]]);
  }
  return out;
}

export const verdict = (gap) => (gap >= EVEN ? 'win' : gap <= -EVEN ? 'loss' : 'even');

/** Compare one lift with an earlier outing of the same lift. */
export function compareLift(lift, old, days, bw) {
  const now = usable(lift, bw), then = usable(old, bw);
  if (!now.length || !then.length) return { status: 'timed' };
  if ((now[0].load == null) !== (then[0].load == null)) return { status: 'reset', change: null };
  const pairs = align(now, then).map(([a, b]) => ({
    now: a,
    then: b,
    gap: a && b ? repGap(a, b) : a ? EXTRA_SET : -EXTRA_SET,
  }));
  if (now[0].load != null) {
    // A sudden jump is nearly always a different machine or a new way of logging, not progress.
    const best = (s) => Math.max(...s.map((x) => e1(x.load, x.r)));
    const change = best(now) / best(then) - 1;
    const limit = Math.min(0.6, 0.2 + days * 0.002);
    const heavy = Math.abs(Math.max(...now.map((x) => x.load)) - Math.max(...then.map((x) => x.load))) > 5;
    if (Math.abs(change) > limit && heavy) return { status: 'reset', change, pairs };
  }
  const gap = pairs.reduce((s, p) => s + p.gap, 0);
  return { status: 'raced', pairs, gap, verdict: verdict(gap) };
}

/** All earlier outings of a lift, newest first. */
function outings(sessions, index, id) {
  const out = [];
  for (let i = index - 1; i >= 0; i--) {
    const l = sessions[i].lifts.find((x) => x.id === id);
    if (l) out.push({ session: sessions[i], lift: l });
  }
  return out;
}

/** mode: 'last' = last time you did each lift, 'month' = at least four weeks earlier. */
export function race(sessions, index, mode = 'last', bw = 75) {
  const s = sessions[index];
  const lifts = [], points = [], dates = new Map();
  let total = 0;
  for (const lift of s.lifts) {
    const past = outings(sessions, index, lift.id);
    const age = (o) => (s.time - o.session.time) / DAY;
    const rival = mode === 'last' ? past[0] : past.find((o) => age(o) >= 27.5);
    if (!rival) {
      lifts.push({ id: lift.id, title: lift.title, sets: lift.sets, status: usable(lift, bw).length ? 'new' : 'timed' });
      continue;
    }
    const c = compareLift(lift, rival.lift, age(rival), bw);
    lifts.push({ id: lift.id, title: lift.title, sets: lift.sets, when: rival.session.time, ...c });
    if (c.status !== 'raced') continue;
    dates.set(rival.session.time, (dates.get(rival.session.time) ?? 0) + 1);
    c.pairs.forEach((p, i) => {
      total += p.gap;
      points.push({ lift: lifts.length - 1, title: lift.title, set: i + 1, now: p.now, then: p.then, gap: p.gap, total });
    });
  }
  const raced = lifts.filter((l) => l.status === 'raced').length;
  const [when, count] = [...dates].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return {
    session: s, mode, lifts, points, total, raced,
    verdict: raced ? verdict(total) : null,
    rivalTime: raced && count / raced >= 0.7 ? when : null,
  };
}

/** Every race of the season against last time, oldest first. */
export function season(sessions, bw = 75) {
  const races = sessions.map((_, i) => race(sessions, i, 'last', bw)).filter((r) => r.raced);
  const count = (v) => races.filter((r) => r.verdict === v).length;
  let streak = 0;
  for (let i = races.length - 1; i >= 0 && races[i].verdict === 'win'; i--) streak++;
  const by = new Map();
  for (const r of races)
    for (const l of r.lifts) {
      if (l.status !== 'raced') continue;
      const b = by.get(l.id) ?? { id: l.id, win: 0, loss: 0, even: 0, gaps: [], seq: [] };
      b.title = l.title;
      b[l.verdict]++;
      b.gaps.push(l.gap);
      b.seq.push(l.verdict);
      b.time = r.session.time;
      by.set(l.id, b);
    }
  return {
    races, win: count('win'), loss: count('loss'), even: count('even'), streak,
    lifts: [...by.values()].filter((b) => b.gaps.length >= 3).sort((a, b) => b.gaps.length - a.gaps.length),
  };
}

/** Lifts not done for four weeks are left out of "now": they come back by themselves the day you do them again. */
export const current = (time, sessions) => sessions.at(-1).time - time <= 28 * DAY;
/** Growing, stuck, slipping or up and down? Judged on the last five comparisons, so old history cannot hide today. */
export function trend(lift) {
  const last = lift.seq.slice(-5), of = last.length, n = (v) => last.filter((x) => x === v).length;
  let run = 0;
  while (run < lift.seq.length && lift.seq.at(-1 - run) === 'even') run++;
  if (run >= 3) return { kind: 'flat', run };
  for (const [v, kind] of [['win', 'up'], ['loss', 'down'], ['even', 'flat']]) if (n(v) / of >= 0.6) return { kind, n: n(v), of };
  return { kind: 'mixed', of };
}

/**
 * The best set of one outing, weight and reps together. Months apart the rep ranges differ, so this uses
 * Mayhew's formula: close to Epley at low reps, and it does not run away at 20 or 30.
 */
const strength = (s) => (s.load == null ? s.r : s.load / (0.522 + 0.419 * Math.exp(-0.055 * s.r)));
const bestSet = (lift, bw) => usable(lift, bw).map((s) => ({ ...s, score: strength(s) })).reduce((a, b) => (a && a.score >= b.score ? a : b), null);
/**
 * Then and now, lift by lift. A race is the wrong tool over months, so this follows the best set instead.
 * If the machine or the way of logging changed, the story starts again from there.
 * With six outings or more it compares the best of the first three with the best of the last three, so one bad day proves nothing.
 */
export function growth(sessions, bw = 75) {
  const by = new Map();
  for (const s of sessions)
    for (const l of s.lifts) {
      const best = bestSet(l, bw);
      if (!best) continue;
      let g = by.get(l.id);
      if (!g) by.set(l.id, (g = { id: l.id, points: [] }));
      const prev = g.points.at(-1);
      if (prev && compareLift(l, prev.lift, (s.time - prev.time) / DAY, bw).status === 'reset') g.points = [];
      g.title = l.title;
      g.points.push({ time: s.time, set: best, score: best.score, lift: l });
    }
  return [...by.values()]
    .filter((g) => current(g.points.at(-1).time, sessions) && g.points.length >= 3 && g.points.at(-1).time - g.points[0].time >= 13.5 * DAY)
    .map((g) => {
      const n = g.points.length >= 6 ? 3 : 1, top = (list) => list.reduce((a, b) => (b.score > a.score ? b : a));
      const first = top(g.points.slice(0, n)), last = top(g.points.slice(-n));
      return { ...g, first, last, change: last.score / first.score - 1 };
    })
    .sort((a, b) => b.change - a.change);
}

const overlap = (a, b) => {
  const A = new Set(a.lifts.map((l) => l.id)), B = new Set(b.lifts.map((l) => l.id));
  const both = [...A].filter((x) => B.has(x)).length;
  return both / (A.size + B.size - both || 1);
};

/** Workouts you rotate through. One routine used two ways (Push A / Push B) becomes two entries. */
export function rotation(sessions) {
  if (!sessions.length) return { tracks: [], next: null };
  const latest = sessions.at(-1).time, tracks = [];
  for (let i = sessions.length - 1; i >= 0 && latest - sessions[i].time <= 21 * DAY; i--) {
    const s = sessions[i];
    const same = tracks.filter((t) => t.key === s.key);
    const close = same.some((t) => overlap(t.session, s) >= 0.5);
    if (!close && same.length < 2) tracks.push({ key: s.key, title: s.title, session: s, index: i });
  }
  // What usually comes after the workout you just did? Recent weeks count a little more.
  const now = sessions.at(-1).key, after = new Map();
  for (let i = 0; i < sessions.length - 1; i++) {
    const k = sessions[i + 1].key;
    if (sessions[i].key === now && tracks.some((t) => t.key === k)) after.set(k, (after.get(k) ?? 0) + 1 + i / 1000);
  }
  const guess = [...after].sort((a, b) => b[1] - a[1])[0]?.[0] ?? tracks.at(-1).key;
  const next = tracks.filter((t) => t.key === guess).at(-1); // the version done longest ago
  for (const t of tracks) t.twin = tracks.some((x) => x !== t && x.title === t.title);
  return { tracks: [next, ...tracks.filter((t) => t !== next)], next };
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** The smallest result that beats last time, scored with exactly the same rules as the race. */
export function target(sessions, id, bw = 75, unitStep = 2.5, plates = false) {
  const past = outings(sessions, sessions.length, id);
  if (!past.length) return null;
  const last = past[0].lift, sets = usable(last, bw);
  if (!sets.length) return { title: last.title, status: 'timed', when: past[0].session.time, last: last.sets };
  const base = { title: last.title, id, when: past[0].session.time, last: last.sets };
  const weighted = sets[0].load != null;
  const assisted = ASSISTED.has(id);
  const top = weighted ? Math.max(...sets.map((s) => s.load)) : null;
  const main = weighted ? sets.filter((s) => s.load === top) : sets;
  const logged = main[0].w ?? 0;
  const low = Math.min(...main.map((s) => s.r));
  const weak = main.findIndex((s) => s.r === low);
  const rep = { kind: 'rep', w: logged, reps: main.map((s, i) => s.r + (i === weak ? 1 : 0)), at: weak };
  // At RPE 10, or a set logged as failure, there was nothing left: make this weight easier before going heavier.
  const tough = main.some((s) => s.e >= 10 || s.t === 'failure'), rpe = Math.max(0, ...main.map((s) => s.e ?? 0)) || null;

  const tops = past.map((o) => {
    const u = usable(o.lift, bw);
    const w = u.length && u[0].load != null ? Math.max(...u.map((s) => s.load)) : null;
    return { w, low: w == null ? null : Math.min(...u.filter((s) => s.load === w).map((s) => s.r)) };
  });
  // Two real losses in a row: fewer reps on the top sets, at a weight that did not go up. Then match last time first.
  // A drop that comes with a heavier weight is double progression, and light back-off sets do not count here.
  const topOnly = (l) => { const u = usable(l, bw), m = Math.max(...u.map((x) => x.load ?? 0)); return { ...l, sets: l.sets.filter((x) => x.r > 0 && (loadOf(l.id, x, bw) ?? 0) === m) }; };
  const losing = past.length >= 3 && [0, 1].every((i) => {
    if (tops[i].w != null && tops[i + 1].w != null && tops[i].w > tops[i + 1].w) return false;
    const c = compareLift(topOnly(past[i].lift), topOnly(past[i + 1].lift), 7, bw);
    return c.status === 'raced' && c.verdict === 'loss';
  });

  let up = null, moveAt = null, step = unitStep;
  if (weighted) {
    const ups = [];
    for (let i = 0; i < tops.length - 1; i++)
      if (tops[i].w && tops[i + 1].w && tops[i].w > tops[i + 1].w && tops[i].w / tops[i + 1].w < 1.15) ups.push(tops[i + 1].low);
    if (ups.length >= 2) moveAt = median(ups);
    const used = [...new Set(past.slice(0, 12).flatMap((o) => o.lift.sets.map((s) => s.w)).filter((w) => w > 0))].sort((a, b) => a - b);
    const steps = used.slice(1).map((w, i) => w - used[i]).filter((d) => d >= unitStep * 0.45 && d <= 10);
    // A bar is loaded with a plate on each side, so nothing smaller than the usual pair makes sense there.
    step = plates ? unitStep : steps.length ? Math.max(Math.min(...steps), unitStep * 0.45) : unitStep;
  }
  const at = Math.max(5, Math.min(20, moveAt ?? 12));
  if (weighted) {
    // At the top of your range the reps may drop after the step: that is the step bonus at work.
    // Below it, the heavier option has to be as strong on its own, so it never invites a sloppy jump.
    const top2 = low >= at, w2 = assisted ? Math.max(0, logged - step) : logged + step, load2 = loadOf(id, { w: w2 }, bw);
    const plain = (a, b) => 30 * (e1(a.load, a.r) / b.load - 1) - b.r;
    if (load2 > top && low > 3 && !tough) // after heavy singles and triples, no nudge towards a new max
      // After a step the reps drop by two or three, never more: 12 → 9 is double progression, 12 → 4 is a different exercise.
      for (let r = Math.min(low, Math.max(5, low - 3)); r <= low + 1; r++) {
        const gain = main.reduce((s, x) => s + (top2 ? repGap({ load: load2, r }, x) : plain({ load: load2, r }, x)), 0);
        if (gain >= EVEN) { up = { kind: 'up', w: w2, reps: main.map(() => r) }; break; }
      }
  }
  const stuck = tops.length >= 5 && tops.slice(0, 5).every((t) => t.w === tops[0].w) && low > at + 3;
  const hold = { kind: 'hold', w: logged, reps: main.map((s) => s.r) };
  const pick = losing ? hold : up && low >= at && !stuck ? up : rep;
  // How many times in a row the top sets have not moved at this weight.
  let stall = 0;
  while (stall + 1 < past.length && tops[stall].w === tops[stall + 1].w) {
    const c = compareLift(topOnly(past[stall].lift), topOnly(past[stall + 1].lift), 7, bw);
    if (c.status !== 'raced' || c.verdict === 'win') break;
    stall++;
  }
  // A second option only where double progression itself would offer one: the heavier weight is not there,
  // or the same target has not moved for two sessions or more. Otherwise one clear goal.
  const alt = losing ? null : pick === up ? { ...rep, why: 'noWeight' } : up && stall >= 2 && !stuck ? { ...up, why: 'stuck', stall } : null;
  return { ...base, status: 'ok', weighted, tough, rpe, pick, alt, stall, moveAt: moveAt && at };
}

/** Every outing of one lift since the last reset, oldest first: its best set, and how it went against the time before. */
export function history(sessions, id, bw = 75) {
  const out = [];
  for (const s of sessions) {
    const l = s.lifts.find((x) => x.id === id), best = l && bestSet(l, bw);
    if (!best) continue;
    const prev = out.at(-1), c = prev ? compareLift(l, prev.lift, (s.time - prev.time) / DAY, bw) : null;
    if (c?.status === 'reset') out.length = 0;
    out.push({ time: s.time, lift: l, best, gap: c?.status === 'raced' ? c.gap : null });
  }
  return out;
}

/**
 * Better than a few times ago? The oldest of the last `n` outings against the newest, scored like the race
 * (so a step up in weight counts). Flat with wins and losses on the way is "up and down".
 */
export function progress(sessions, id, bw = 75, n = 6) {
  const history_ = history(sessions, id, bw), w = history_.slice(-n), a = w[0], b = w.at(-1);
  let run = 0;
  while (run < history_.length - 1 && history_.at(-1 - run).gap != null && Math.abs(history_.at(-1 - run).gap) < EVEN) run++;
  // The sets at the top weight: what a lifter calls "what I did".
  const work = (l) => { const u = usable(l, bw), top = Math.max(...u.map((x) => x.load ?? 0)); return u.filter((x) => (x.load ?? 0) === top); };
  if (!a || a === b) return { kind: 'flat', run, from: a && work(a.lift), to: b && work(b.lift), times: w.length, history: history_ };
  const c = compareLift(b.lift, a.lift, (b.time - a.time) / DAY, bw), net = c.status === 'raced' ? c.gap : repGap(b.best, a.best);
  const swings = w.some((o) => o.gap >= EVEN) && w.some((o) => o.gap <= -EVEN);
  const kind = net >= EVEN ? 'up' : net <= -EVEN ? 'down' : swings ? 'mixed' : 'flat';
  return { kind, net, run: kind === 'flat' && run >= 2 ? run : 0, from: work(a.lift), to: work(b.lift), times: w.length, history: history_ };
}

/** kg or lb? People who lift in pounds have kg values that only look round once converted. */
export function guessUnit(workouts) {
  let kg = 0, lb = 0;
  const off = (v, q) => Math.abs(v - Math.round(v / q) * q);
  for (const w of workouts) for (const e of w.exercises) for (const s of e.sets) {
    if (!(s.w > 0)) continue;
    const asKg = off(s.w, 0.25), asLb = off(s.w * 2.2046226, 0.5) / 2.2046226;
    if (Math.min(asKg, asLb) < 0.03) asKg <= asLb ? kg++ : lb++;
  }
  return lb > kg ? 'lb' : 'kg';
}
