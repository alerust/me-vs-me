import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/js/engine.js';
import { demo } from '../public/js/demo.js';

const set = (w, r, t = 'normal') => ({ t, w, r, s: null, d: null });
const lift = (id, ...sets) => ({ id, title: id, sets });
const day = (n, hour = 18) => new Date(2026, 10, 1 + n, hour).toISOString();
const work = (n, exercises, title = 'A', hour) => ({ id: `w${n}-${hour ?? 0}`, title, routine: title, start: day(n, hour), end: day(n, hour), exercises });
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('same weight: the gap is the rep difference', () => {
  near(E.repGap({ load: 80, r: 10 }, { load: 80, r: 8 }), 2);
  near(E.repGap({ load: null, r: 9 }, { load: null, r: 10 }), -1);
});
test('heavier weight is converted into reps at the old weight, and a real step up counts on top', () => {
  near(E.repGap({ load: 82.5, r: 8 }, { load: 80, r: 8 }), 1.1875 + E.STEP_BONUS);
  near(E.repGap({ load: 81, r: 8 }, { load: 80, r: 8 }), 0.475);
});
test('double progression: 90 × 10 then 92.5 × 8 is a step forward, and going back down is not', () => {
  const a = lift('press', set(90, 10), set(90, 10), set(90, 10)), b = lift('press', set(92.5, 8), set(92.5, 8), set(92.5, 8));
  assert.equal(E.compareLift(b, a, 7, 75).verdict, 'win');
  assert.equal(E.compareLift(a, b, 7, 75).verdict, 'loss');
  assert.equal(E.compareLift(lift('press', set(92.5, 6), set(92.5, 6), set(92.5, 6)), a, 7, 75).verdict, 'loss', 'losing four reps for 2.5 kg is not progress');
});
test('one set cannot swing the race by more than the cap', () => near(E.repGap({ load: 20, r: 40 }, { load: 20, r: 10 }), E.SET_CAP));

test('a back-off set is compared with a back-off set, even after an extra heavy one', () => {
  const s = (load, r) => ({ load, r });
  const pairs = E.align([s(95, 8), s(95, 8), s(95, 8), s(55, 20)], [s(95, 8), s(95, 8), s(55, 20)]);
  assert.equal(pairs.length, 4);
  assert.deepEqual(pairs.at(-1).map((x) => x.load), [55, 55]);
  assert.equal(pairs.filter((p) => !p[1]).length, 1);
});
test('extra set +1, missed set -1', () => {
  const a = lift('x', set(50, 10), set(50, 10)), b = lift('x', set(50, 10));
  near(E.compareLift(a, b, 7, 75).gap, 1);
  near(E.compareLift(b, a, 7, 75).gap, -1);
});
test('warm-ups do not race', () => {
  const s = E.toSessions([work(0, [lift('x', set(20, 10, 'warmup'), set(60, 8))]), work(7, [lift('x', set(60, 9))])]);
  near(E.race(s, 1).total, 1);
});
test('a load jump that is not progress is left out', () => {
  assert.equal(E.compareLift(lift('squat', set(122.5, 8)), lift('squat', set(100, 8)), 7, 75).status, 'reset');
  assert.equal(E.compareLift(lift('raise', set(12, 10)), lift('raise', set(9, 10)), 7, 75).status, 'raced', 'small dumbbells are fine');
});
test('timed work sits out', () => assert.equal(E.compareLift({ id: 'p', title: 'Plank', sets: [{ t: 'normal', w: null, r: null, s: 60, d: null }] }, { id: 'p', title: 'Plank', sets: [{ t: 'normal', w: null, r: null, s: 50, d: null }] }, 7, 75).status, 'timed'));

test('less assistance wins, more added weight wins', () => {
  const [as] = E.ASSISTED, [ad] = E.ADDED;
  assert.equal(E.compareLift(lift(as, set(20, 8)), lift(as, set(25, 8)), 7, 75).verdict, 'win');
  assert.equal(E.compareLift(lift(ad, set(10, 8)), lift(ad, set(5, 8)), 7, 75).verdict, 'win');
  assert.equal(E.compareLift(lift(ad, set(null, 8)), lift(ad, set(5, 8)), 7, 75).verdict, 'loss');
});
test('two halves of a workout on one day are one race', () => {
  const s = E.toSessions([work(0, [lift('x', set(50, 8))], 'A', 10), work(0, [lift('y', set(50, 8))], 'A', 19)]);
  assert.equal(s.length, 1);
  assert.equal(s[0].lifts.length, 2);
});
test('each lift races its own last outing, whatever workout it was in', () => {
  const s = E.toSessions([work(0, [lift('x', set(50, 8))], 'A'), work(2, [lift('y', set(30, 8))], 'B'), work(4, [lift('x', set(50, 9)), lift('y', set(30, 7)), lift('z', set(10, 10))], 'C')]);
  const r = E.race(s, 2);
  near(r.total, 0);
  assert.deepEqual(r.lifts.map((l) => l.status), ['raced', 'raced', 'new']);
  assert.equal(r.verdict, 'even');
});
test('first workout: nothing to race, nothing breaks', () => {
  const s = E.toSessions([work(0, [lift('x', set(50, 8))])]);
  assert.equal(E.race(s, 0).raced, 0);
  assert.equal(E.season(s).races.length, 0);
  assert.equal(E.rotation(s).next.title, 'A');
  assert.deepEqual(E.toSessions([]), []);
  assert.equal(E.rotation([]).next, null);
});

test('every target the app gives really wins the lift', () => {
  const s = E.toSessions(demo(+new Date(2026, 11, 18)));
  let checked = 0;
  for (const id of new Set(s.flatMap((x) => x.lifts.map((l) => l.id)))) {
    const g = E.target(s, id);
    if (g.status !== 'ok') continue;
    const main = g.last.filter((x) => (g.weighted ? x.w === Math.max(...g.last.map((y) => y.w)) : true));
    for (const p of [g.pick, g.alt]) {
      if (!p || p.kind === 'hold') continue;
      const c = E.compareLift(lift(id, ...p.reps.map((r) => set(p.w || null, r))), lift(id, ...main), 7, 75);
      assert.equal(c.verdict, 'win', `${g.title} ${p.kind} ${p.w} x ${p.reps}`);
      checked++;
    }
  }
  assert.ok(checked > 15);
});
test('the race line ends exactly at the sum of the lifts', () => {
  const s = E.toSessions(demo(+new Date(2026, 11, 18)));
  s.forEach((_, i) => {
    const r = E.race(s, i);
    near(r.total, r.lifts.reduce((a, l) => a + (l.gap ?? 0), 0));
    if (r.points.length) near(r.points.at(-1).total, r.total);
  });
});
test('a lift is growing, stuck or slipping, judged on recent times', () => {
  const t = (seq) => E.trend({ seq: [...seq].map((c) => ({ w: 'win', e: 'even', l: 'loss' })[c]) });
  assert.deepEqual(t('lllllwwewe'.slice(0, 9) + 'w'), { kind: 'up', n: 4, of: 5 });
  assert.deepEqual(t('wwwweeee'), { kind: 'flat', run: 4 });
  assert.equal(t('wwwwlllwl').kind, 'down');
  assert.equal(t('wlewl').kind, 'mixed');
});
test('a lift nobody does any more is not part of now', () => {
  const s = E.toSessions([...[0, 7, 14].map((d) => work(d, [lift('gone', set(50, 8)), lift('kept', set(50, 8))])), ...[30, 40, 50].map((d) => work(d, [lift('kept', set(55, 8))]))]);
  assert.deepEqual(E.growth(s).map((g) => g.id), ['kept']);
});
test('every figure can be drawn, and no limb ever stretches or comes off its handle', async () => {
  const F = await import('../public/js/figures.js');
  let bad = 0;
  const c = new Proxy({}, { get: () => (...a) => { if (a.some((x) => typeof x === 'number' && !Number.isFinite(x))) bad++; }, set: (o, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; return true; } });
  for (const k of F.KINDS) for (const t of [0, 0.3, 0.7, 1]) { F.drawFigure(c, k, t, 100); assert.equal(bad, 0, k); }
});
test('each lift gets its own movement and its own equipment, by id, by name and in Italian', async () => {
  const { figureFor } = await import('../public/js/figures.js');
  assert.equal(figureFor('C7973E0E', 'anything'), 'legpress/plates');
  assert.equal(figureFor('059E835D', 'Lento in Avanti (Macchina a Dischi)'), 'press/plates');
  for (const [name, k] of [['Leg Press 45', 'legpress/plates'], ['Panca Piana (Bilanciere)', 'bench/bb'], ['Panca Piana (Manubri)', 'bench/db'], ['Trazioni', 'pullup/body'], ['My Romanian Deadlift', 'hinge/bb'], ['Alzate Laterali (Cavo)', 'lateral/cable'], ['Alzate Laterali (Macchina)', 'lateral/stack'], ['Curl Scott (Macchina)', 'preacher/stack'], ['Rematore al Cavo', 'cablerow/cable'], ['Yoga', null]]) assert.equal(figureFor('custom', name), k, name);
});
test('RPE is kept, and at RPE 10 or failure Next time stays at the weight', () => {
  assert.equal(E.slim({ id: 1, title: 'x', start_time: '2026-12-01T10:00:00Z', exercises: [{ exercise_template_id: 'a', title: 'a', sets: [{ type: 'normal', weight_kg: 50, reps: 8, rpe: 9.5 }] }] }).exercises[0].sets[0].e, 9.5);
  const at = (rpe, t = 'normal') => E.toSessions([0, 7, 14].map((d) => work(d, [lift('row', ...[1, 2, 3].map(() => ({ t, w: 50, r: 12, s: null, d: null, e: rpe })))])));
  const easy = E.target(at(9.5), 'row'), hard = E.target(at(10), 'row'), fail = E.target(at(null, 'failure'), 'row');
  assert.ok(easy.pick.kind === 'up' || easy.alt?.kind === 'up', 'RPE 9.5 can still go heavier');
  for (const g of [hard, fail]) { assert.ok(g.tough); assert.equal(g.pick.kind, 'rep'); assert.equal(g.alt, null); assert.equal(g.pick.w, 50); }
  assert.equal(hard.rpe, 10);
});
test('the app speaks the language the person uses Hevy in', async () => {
  const { hevyLang } = await import('../public/js/i18n.js');
  const w = (...t) => [{ exercises: t.map((title) => ({ title })) }];
  assert.equal(hevyLang(w('Panca Piana (Bilanciere)', 'Rematore al Cavo da Seduto', 'Curl Bicipiti (Cavo)')), 'it');
  assert.equal(hevyLang(w('Bench Press (Barbell)', 'Seated Cable Row', 'Bicep Curl (Cable)')), 'en');
  assert.equal(hevyLang(w('My stretch')), null);
});
test('history starts again after a reset, with the gap against the time before', () => {
  const s = E.toSessions([work(0, [lift('p', set(60, 8))]), work(7, [lift('p', set(60, 9))]), work(14, [lift('p', set(100, 8))]), work(21, [lift('p', set(100, 9))])]);
  const h = E.history(s, 'p');
  assert.deepEqual(h.map((o) => o.best.w), [100, 100]);
  assert.equal(h[0].gap, null); near(h[1].gap, 1);
});
test('progress compares the best set a few times ago with the best set now', () => {
  const run = (...w) => E.progress(E.toSessions(w.map(([kg, r], i) => work(i * 7, [lift('p', set(kg, r), set(kg, r))]))), 'p');
  assert.equal(run([90, 8], [90, 9], [90, 10], [92.5, 8]).kind, 'up', 'double progression');
  assert.equal(run([45, 30], [45, 25], [45, 20]).kind, 'down');
  assert.equal(run([60, 8], [60, 8], [60, 8], [60, 8]).kind, 'flat');
  assert.equal(run([60, 8], [60, 10], [60, 7], [60, 8]).kind, 'mixed');
  assert.equal(run([60, 8], [60, 8], [60, 8], [60, 8]).run, 3);
});
test('a heavier weight with fewer reps is not a losing streak: next time is one more rep', () => {
  const w = (d, kg, r, back) => work(d, [lift('sh', set(kg, r), set(kg, r), set(kg, r), set(back[0], back[1]))]);
  const s = E.toSessions([w(0, 80, 12, [50, 30]), w(7, 90, 12, [50, 50]), w(14, 90, 12, [50, 30]), w(21, 95, 8, [55, 20])]);
  const g = E.target(s, 'sh');
  assert.equal(g.pick.kind, 'rep');
  assert.deepEqual([g.pick.w, ...g.pick.reps], [95, 9, 8, 8]);
});
test('a second option only when the heavier weight is not there, or after two sessions without progress', () => {
  const at = (...reps) => E.target(E.toSessions(reps.map((r, i) => work(i * 7, [lift('ld', set(95, r[0]), set(95, r[1]), set(95, r[2]))]))), 'ld');
  assert.equal(at([8, 8, 8], [8, 9, 9], [8, 10, 10]).alt, null, 'still climbing: one goal');
  const stuck = at([8, 10, 10], [8, 10, 10], [8, 10, 10]).alt;
  assert.equal(stuck.why, 'stuck'); assert.equal(stuck.kind, 'up'); assert.equal(stuck.stall + 1, 3);
  const top = E.target(E.toSessions([0, 7, 14].map((d, i) => work(d, [lift('row', ...[1, 2, 3].map(() => set(70, 10 + i)))]))), 'row');
  assert.equal(top.pick.kind, 'up'); assert.equal(top.alt.why, 'noWeight'); assert.equal(top.alt.w, 70);
});
test('a bar only goes up by a pair of plates', () => {
  const s = E.toSessions([0, 7, 14, 21].map((d, i) => work(d, [lift('wrist', set([30, 48.5, 50, 50][i], 12))])));
  assert.equal(E.target(s, 'wrist', 75, 2.5, true).pick.w, 52.5);
});
test('then and now: steady progress grows, a new machine starts a new story, one bad day proves nothing', () => {
  const run = (sets) => E.growth(E.toSessions(sets.map(([w, r], i) => work(i * 7, [lift('x', set(w, r))]))))[0];
  const g = run([[50, 8], [50, 9], [50, 10], [52.5, 8], [52.5, 9], [55, 8]]);
  assert.ok(g.change > 0.02 && g.change < 0.2);
  assert.equal(g.points.length, 6);
  assert.ok(run([[50, 8], [50, 9], [50, 10], [55, 8], [57.5, 8], [57.5, 2]]).change > 0.05, 'the last day was bad, the trend is not');
  const moved = run([[100, 8], [100, 9], [40, 10], [42.5, 10], [45, 10]]);
  assert.equal(moved.first.set.w, 40);
  assert.equal(run([[50, 8], [50, 9]]), undefined, 'two outings are not a story');
});
test('then and now does not run away at high reps', () => {
  const g = E.growth(E.toSessions([0, 7, 14].map((d, i) => work(d, [lift('x', set(50, [12, 20, 30][i]))]))))[0];
  assert.ok(g.change > 0.1 && g.change < 0.3, String(g.change));
});
test('pounds are recognised', () => {
  const w = (x) => [{ exercises: [{ sets: [set(x, 8)] }] }];
  assert.equal(E.guessUnit(w(135 / 2.2046226)), 'lb');
  assert.equal(E.guessUnit(w(62.5)), 'kg');
});
test('notes and photos are dropped', () => assert.ok(!/secret/.test(JSON.stringify(E.slim({ id: 1, title: 'A', description: 'secret', start_time: day(0), media: ['secret'], exercises: [{ title: 'x', notes: 'secret', exercise_template_id: 'x', sets: [{ weight_kg: 1, reps: 1 }] }] })))));
