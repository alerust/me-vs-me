// Little animated figures: one small 3D body, real joints, and the kit each lift is actually done with.
// Our own drawings, nothing is copied from Hevy. A figure is a movement plus its equipment ("row/cable"),
// so a lift nobody here has ever logged still gets the right one.
//
// Space: x is the way the person faces, y is up from the floor, z is towards the person's right hand.
// A standing person is about 81 units tall. Angles are in degrees, 0 points down, 90 points forward.
const INK = '#17150d', FAR = '#6f5a0d', STAGE = '#f5c400', IRON = '#8a700a', WHITE = '#fff';
const TORSO = 24, UA = 14, FA = 13.5, THIGH = 19, SHIN = 19, SZ = 8, HZ = 4.5, RAD = Math.PI / 180;
const m = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => m(v, b[i], t)) : a + (b - a) * t);
const dir = (a) => [Math.sin(a * RAD), -Math.cos(a * RAD)];
const go = (p, a, d) => [p[0] + Math.sin(a * RAD) * d, p[1] - Math.cos(a * RAD) * d, p[2] ?? 0];
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const v3 = (p, z = 0) => [p[0], p[1], p[2] ?? z];
/** Two bones from a to b: where the joint in between goes, bending towards `pole`. */
function joint(a, b, l1, l2, pole) {
  const d = sub(b, a), n = Math.min(len(d), l1 + l2 - 0.05), u = unit(d), end = add(a, u, n), x = (n * n + l1 * l1 - l2 * l2) / (2 * n);
  const side = unit(add(pole, u, -dot(pole, u)));
  return [add(add(a, u, x), side, Math.sqrt(Math.max(0, l1 * l1 - x * x))), end];
}

/* ---------- kit ---------- */
const rod = (a, b, w = 2.4, c = INK, bias = 0) => ({ k: 'rod', a: v3(a), b: v3(b), w, c, bias });
const iron = (a, b, w = 2.4, bias = -30) => rod(a, b, w, IRON, bias);
const disc = (p, r, n = [0, 0, 1], bias = 0) => ({ k: 'disc', p: v3(p), r, n, bias });
const pad = (a, b, w = 7, bias = -6, n) => ({ k: 'pad', a: v3(a), b: v3(b), w, bias, n });
const roll = (p, w = 9, bias = 1) => ({ k: 'roll', a: [p[0], p[1], -w], b: [p[0], p[1], w], bias });
const pulley = (p) => ({ k: 'pulley', p: v3(p), bias: 0 });
const bar = (p, half = 27, r = 9) => [rod([p[0], p[1], -half], [p[0], p[1], 0], 2.4, INK, -2), rod([p[0], p[1], 0], [p[0], p[1], half], 2.4, INK, 2), disc([p[0], p[1], -half], r), disc([p[0], p[1], half], r, [0, 0, 1], 4)];
const grip = (p, half = 11) => rod([p[0], p[1], -half], [p[0], p[1], half], 3, INK, 6);
const bell = (p, axis = [0, 0, 1], r = 4.4) => ({ k: 'bell', p: v3(p), n: unit(axis), r, bias: 4 });
const kettle = (p) => ({ k: 'kettle', p: v3(p), bias: 6 });
/** A weight stack: the top half rises as the rep goes. */
const stack = (x, t, z = 0, rise = 15, h = 30) => ({ k: 'stack', p: [x, 0, z], t, rise, h, bias: -40 });
/** A cable tower with its pulley at `p`. */
const tower = (x, p, t, z = 0, top = 84) => [stack(x, t, z), iron([x, 0, z], [x, top, z], 3, -42), ...(Math.abs(p[0] - x) > 5 ? [iron([x, top, z], [p[0], top, p[2] ?? z], 3, -42), iron([p[0], top, p[2] ?? z], p, 2.4, -42)] : []), pulley(p)];
const wire = (a, b, bias = 0) => rod(a, b, 1.5, INK, bias);
const both = (f) => [f(1), f(-1)];
/** The same load in different hands: `p` is where the hands are. */
const load = (e, p, o = {}) => {
  const z = o.z ?? 9;
  if (e === 'db') return both((s) => bell([p[0], p[1], s * z], o.axis, o.heavy));
  if (e === 'kb') return both((s) => kettle([p[0], p[1], s * z]));
  if (e === 'smith') return [...bar(p, 27, o.r ?? 9), ...both((s) => iron([p[0], 0, s * 22], [p[0], o.top ?? 84, s * 22], 3, s > 0 ? -1 : -42))];
  if (e === 'body') return [];
  return bar(p, o.half ?? 27, o.r ?? 9);
};
const seat = (x, y, lean, back = 26) => [pad([x - 8, y - 5], [x + 11, y - 5]), ...(lean == null ? [] : [pad(go([x - 6, y - 3], 180 + lean, 0), go([x - 6, y - 3], 180 + lean, back), 7, -14)]), iron([x + 1, y - 6], [x + 1, 0]), iron([x - 8, 0], [x + 12, 0])];
const bench = (x1, x2, y, w = 6) => [pad([x1, y], [x2, y], w, -20), iron([x1 + 6, y - 1], [x1 + 6, 0]), iron([x2 - 6, y - 1], [x2 - 6, 0])];

/* ---------- movements ---------- */
// Each one takes t (0 = start, 1 = the hard end) and the kit, and says where hips, hands and feet are.
// hand: [x, y, z] or arm: [upper, fore] angles. foot: [x, y, z] or leg: [thigh, shin]. `far` overrides the left side.
const sho = (hip, lean) => go(hip, 180 - lean, TORSO);
const up = (hip, lean, f, u) => { const c = Math.cos(lean * RAD), s = Math.sin(lean * RAD), a = sho(hip, lean); return [a[0] + c * f + s * u, a[1] - s * f + c * u]; };
const SIDE = { yaw: 30, pitch: 9 }, FRONT = { yaw: 72, pitch: 9 }, BACK = { yaw: -52, pitch: 9 };
const lying = (x, y) => ({ hip: [x, y], lean: -90, foot: [x + 20, 3, 9], knee: [0.3, 1, 0.2] });

const M = {
  squat(t, e) {
    const hip = m([0, 41], [-14, 22], t), lean = m(5, 38, t);
    if (e === 'body') return { ...SIDE, hip, lean, foot: [0, 3, 8], hand: m([6, 40, 9], [24, 46, 8], t), kit: [] };
    const p = up(hip, lean, -5, -1);
    return { ...SIDE, hip, lean, foot: [0, 3, 8], hand: [...p, 14], elbow: [-0.6, -1, 0.3], kit: load(e, p) };
  },
  frontsquat(t) { const hip = m([0, 41], [-12, 22], t), lean = m(3, 24, t), p = up(hip, lean, 6, 1); return { ...SIDE, hip, lean, foot: [0, 3, 8], hand: [...p, 10], elbow: [1, 0.1, 0.4], kit: bar(p) }; },
  goblet(t, e) { const hip = m([0, 41], [-12, 22], t), lean = m(4, 26, t), p = up(hip, lean, 10, -7); return { ...SIDE, hip, lean, foot: [0, 3, 9], hand: [...p, 3], elbow: [0, -1, 0.5], kit: [e === 'kb' ? kettle([p[0], p[1] + 2, 0]) : bell([p[0] + 1, p[1], 0], [0, 1, 0], 5)] }; },
  hack(t) {
    const u = dir(32), hip = m([-6, 41], [5, 23.5], t), lean = -32, s = sho(hip, lean), b = (p, k) => [p[0] - 6 * 0.85 + u[0] * k, p[1] - 6 * 0.53 + u[1] * k];
    return { yaw: 32, pitch: 9, hip, lean, foot: [25, 11, 7], toe: 135, knee: [0.6, 1, 0.1], hand: [s[0] + 7, s[1] + 1, 11], elbow: [0.4, -1, 0.5], kit: [pad(b(s, -6), b(hip, 5), 8, -12), pad([s[0] - 3, s[1] + 5], [s[0] + 5, s[1] + 2], 9, 2), pad([18, 2], [33, 17], 13, -10), ...both((z) => iron([-31, 72, z * 13], [12, 2, z * 13])), disc([...b(s, 6), 17], 8, [0, 0, 1], 3), disc([...b(s, 6), -17], 8)] };
  },
  beltsquat(t) {
    const hip = m([-1, 49], [-11, 32], t), y = m(8, 1.5, t);
    return { ...SIDE, hip, lean: m(5, 24, t), foot: [0, 11, 9], hand: [23, 55, 9], kit: [pad([-10, 8], [14, 8], 14, -12), iron([-10, 7, 14], [-10, 0, 14]), iron([14, 7, 14], [14, 0, 14]), ...both((z) => iron([25, 0, z * 9], [25, 58, z * 9], 2.8, z > 0 ? 2 : -30)), iron([25, 58, -9], [25, 58, 9], 2.8, 2), ...both((z) => rod([hip[0] + 1, hip[1] - 1, z * 6], [2, 12, 0], 2, INK, 12)), iron([30, 2, 0], [-30, y, 0], 3), disc([-28, y + 3, 10], 8.5, [0, 0, 1], 3), disc([-28, y + 3, -10], 8.5)] };
  },
  deadlift(t, e) { const hip = m([-15, 25], [-1, 41], t), lean = m(54, 0, t), a = m(2, 9, t), p = go(sho(hip, lean), a, UA + FA); return { ...SIDE, hip, lean, foot: [0, 3, 6], arm: [a, a], hz: e === 'db' ? 11 : 10, kit: load(e, p, { r: 10, axis: [1, 0, 0], z: 11 }) }; },
  hinge(t, e) { const hip = m([0, 41], [-12, 38], t), lean = m(2, 78, t), a = m(8, 0, t), p = go(sho(hip, lean), a, UA + FA); return { ...SIDE, hip, lean, foot: [0, 3, 6], arm: [a, a], hz: 10, kit: load(e, p, { r: 9 }) }; },
  pullthrough(t) { const hip = m([-10, 37], [0, 41], t), lean = m(72, 2, t), a = m(-34, 10, t), p = go(sho(hip, lean), a, UA + FA); return { ...SIDE, hip, lean, foot: [0, 3, 9], arm: [a, a], hz: 2, kit: [...tower(-36, [-32, 8], t), wire([-32, 8], p, -2)] }; },
  goodmorning(t, e) { const hip = m([0, 41], [-12, 38], t), lean = m(4, 72, t), p = up(hip, lean, -5, -1); return { ...SIDE, hip, lean, foot: [0, 3, 7], hand: [...p, 14], elbow: [-0.4, -1, 0.3], kit: load(e, p) }; },
  swing(t) { const hip = m([-13, 34], [0, 41], t), lean = m(64, -2, t), a = m(-26, 92, t), p = go(sho(hip, lean), a, UA + FA); return { ...SIDE, hip, lean, foot: [0, 3, 10], arm: [a, a], hz: 2, kit: [kettle(go(p, a, 5))] }; },
  lunge(t, e) { const hip = m([0, 37], [-1, 23], t), s = sho(hip, 3), p = e === 'bb' ? up(hip, 3, -5, -1) : go(s, 2, UA + FA); return { ...SIDE, hip, lean: 3, foot: [17, 3, 5], far: { foot: [-20, 7, -5], toe: 40 }, ...(e === 'bb' ? { hand: [...p, 14], elbow: [-0.6, -1, 0.3] } : { arm: [2, 2], hz: 11 }), kit: e === 'body' ? [] : load(e, p, { z: 11, axis: [1, 0, 0] }) }; },
  splitsquat(t, e) { const hip = m([1, 38], [-3, 24], t), s = sho(hip, 10), p = e === 'bb' ? up(hip, 10, -5, -1) : go(s, 2, UA + FA); return { ...SIDE, hip, lean: 10, foot: [12, 3, 5], far: { foot: [-24, 20, -5], toe: 10 }, ...(e === 'bb' ? { hand: [...p, 14], elbow: [-0.6, -1, 0.3] } : { arm: [2, 2], hz: 11 }), kit: [...bench(-36, -16, 15, 9), ...(e === 'body' ? [] : load(e, p, { z: 11, axis: [1, 0, 0] }))] }; },
  stepup(t, e) { const hip = m([-5, 39], [8, 56], t), p = go(sho(hip, m(14, 2, t)), 2, UA + FA); return { ...SIDE, hip, lean: m(14, 2, t), foot: [9, 20, 5], far: { foot: m([-12, 3, -5], [5, 22, -5], t) }, arm: [2, 2], hz: 11, kit: [pad([0, 16], [22, 16], 12, -12), iron([2, 15, 12], [2, 0, 12]), iron([20, 15, 12], [20, 0, 12]), ...(e === 'body' ? [] : load('db', p, { z: 11, axis: [1, 0, 0] }))] }; },
  legpress(t) {
    const hip = [-12, 14], q = [Math.SQRT1_2, Math.SQRT1_2], f = add(hip, q, m(21, 36.5, t)), at = (k, n) => [f[0] + q[0] * k - q[0] * n, f[1] + q[1] * k + q[1] * n];
    return { yaw: 32, pitch: 9, hip, lean: -50, foot: [...f, 7], toe: 135, knee: [-1, 0.7, 0.3], hand: [-8, 10, 11], elbow: [0, -1, 0.5], kit: [pad([-39, 36], [-17, 10], 8, -14), pad([-17, 8], [-3, 11], 8, -10), iron([-14, 8], [-14, 0]), iron([-30, 24], [-30, 0]), pad(at(4, -10), at(4, 12), 13, 3), ...both((z) => iron([4, 4, z * 14], [42, 46, z * 14])), ...both((z) => disc([...at(13, 0), z * 17], 9, [0, 0, 1], z > 0 ? 8 : -8)), rod([...at(13, 0), -17], [...at(13, 0), 17], 3, INK, 2)] };
  },
  legpressflat(t, e) {
    const x = m(4, 20, t), calf = e === 'calf', f = calf ? [m(17, 20.5, t), 24] : [x, 25];
    return { ...SIDE, hip: [-15, 20], lean: -24, foot: [...f, 6], toe: calf ? m(165, 110, t) : 172, knee: [-0.4, 1, 0.2], hand: [-12, 17, 11], elbow: [-0.4, -1, 0.5], kit: [...seat(-15, 19, -24), pad([(calf ? m(21, 26, t) : x + 4), 12], [(calf ? m(21, 26, t) : x + 4), 42], 13, 2), iron([-14, 4], [36, 4], 3), stack(36, t)] };
  },
  legext(t) { const hip = [-11, 30], k = [8, 30], a = m(-8, 84, t), f = go(k, a, SHIN); return { ...SIDE, hip, lean: -12, leg: [90, a], toe: a + 80, hand: [-9, 25, 11], elbow: [-1, -0.4, 0.4], kit: [...seat(-11, 29, -12), ...both((z) => iron([8, 28, z * 10], [...go(k, a, 17), z * 10], 2.6, z > 0 ? 2 : -20)), roll(add(f, [Math.cos(a * RAD) * 5, Math.sin(a * RAD) * 5, 0]).slice(0, 2), 10, 6), stack(-34, t)] }; },
  legcurlseated(t) { const hip = [-11, 32], k = [8, 32], a = m(80, -22, t), f = go(k, a, SHIN); return { ...SIDE, hip, lean: -12, leg: [90, a], toe: a + 85, hand: [-2, 41, 9], elbow: [-1, -0.2, 0.4], kit: [...seat(-11, 31, -12), roll([4, 40], 10, 6), ...both((z) => iron([8, 30, z * 10], [...go(k, a, 17), z * 10], 2.6, z > 0 ? 2 : -20)), roll(add(f, [-Math.cos(a * RAD) * 5, -Math.sin(a * RAD) * 5, 0]).slice(0, 2), 10, -2), stack(-34, t)] }; },
  legcurl(t) { const hip = [-5, 33], k = [14, 32], a = m(92, 205, t), f = go(k, a, SHIN - 2); return { yaw: 34, pitch: 12, hip, lean: -90, leg: [93, a], toe: a - 80, hand: [-30, 22, 9], elbow: [0.6, -1, 0.4], kit: [...bench(-34, 12, 27), ...both((z) => iron([14, 30, z * 10], [...f, z * 10], 2.6, z > 0 ? 2 : -20)), roll(add(f, [-Math.cos(a * RAD) * 5, -Math.sin(a * RAD) * 5, 0]).slice(0, 2), 10, 6), stack(38, t, 0, 13, 22)], nod: 6 }; },
  legcurlstand(t) { const hip = [-4, 41], a = m(0, -112, t); return { ...SIDE, hip, lean: 14, leg: [0, a], toe: a + 88, far: { foot: [-3, 3, -5] }, hand: [20, 52, 8], kit: [iron([22, 0, 0], [22, 56, 0], 3), grip([22, 54], 11), pad([6, 26], [6, 38], 8, -4), roll(go(go(hip, 0, THIGH), a, SHIN - 1).slice(0, 2).map((v, i) => v - (i ? Math.sin(a * RAD) : Math.cos(a * RAD)) * 5), 7, 5), stack(32, t)] }; },
  nordic(t) { const a = m(2, 62, t), hip = go([0, 4], 180 - a, THIGH); return { ...SIDE, hip, lean: a, foot: [-19, 4, 6], toe: -90, hand: up(hip, a, 9, -8).concat(5), kit: [pad([-26, 10], [-16, 10], 10, 4), pad([-6, 0], [8, 0], 11)] }; },
  calf(t, e) {
    const a = m([-2, 5], [2, 18], t), hip = [a[0] + 1, a[1] + 38], s = sho(hip, 1), p = up(hip, 1, -5, -1);
    const base = { ...SIDE, hip, lean: 1, foot: [...a, 6], toeAt: [6, 10], kit: [pad([2, 7], [16, 7], 12, -12), iron([4, 6, 12], [4, 0, 12]), iron([15, 6, 12], [15, 0, 12])] };
    if (e === 'stack') return { ...base, hand: [s[0] + 10, s[1] + 1, 10], elbow: [0.3, -1, 0.5], kit: [...base.kit, ...both((z) => pad([s[0] - 5, s[1] + 4, z * 10], [s[0] + 1, s[1] + 4, z * 10], 1, z > 0 ? 8 : -4)), ...both((z) => iron([s[0] - 5, s[1] + 4, z * 10], [-30, 72, z * 10], 3, z > 0 ? 3 : -20)), iron([-30, 0], [-30, 78], 3.4), stack(-30, t)] };
    if (e === 'bb' || e === 'smith') return { ...base, hand: [...p, 14], elbow: [-0.6, -1, 0.3], kit: [...base.kit, ...load(e, p, { top: 94 })] };
    return { ...base, arm: [3, 5], hz: 11, kit: [...base.kit, ...(e === 'db' ? load('db', go(s, 4, UA + FA), { z: 11, axis: [1, 0, 0] }) : [])] };
  },
  calfseated(t) { const a = m([7, 5], [9, 13], t), k = m([7, 24.5], [9, 32], t); return { ...SIDE, hip: [-11, 28], lean: 2, foot: [...a, 6], toeAt: [16, 9], knee: [0.2, 1, 0], hand: [k[0] + 4, k[1] + 12, 8], elbow: [-0.6, -1, 0.4], kit: [...seat(-11, 27, null), pad([9, 6], [24, 6], 12, -12), pad([k[0] - 7, k[1] + 5], [k[0] + 5, k[1] + 5], 11, 4), iron([k[0] + 3, k[1] + 6, 0], [34, 14], 3, 3), iron([34, 0], [34, 14], 3), ...both((z) => disc([k[0] + 14, k[1] + 1, z * 12], 8, [0, 0, 1], z > 0 ? 6 : -6))] }; },
  thrust(t, e) {
    const a = m(48, 0, t), s = [-17, 27], hip = [s[0] + Math.cos(a * RAD) * TORSO, s[1] - Math.sin(a * RAD) * TORSO], p = [hip[0] + 1, hip[1] + 6];
    const kit = e === 'stack' ? [roll(p, 13, 8), iron([p[0] + 2, p[1], 14], [34, 10, 14], 3, 6), stack(36, t)] : e === 'body' ? [] : load(e, p, { r: 8.5 });
    return { yaw: 32, pitch: 11, hip, lean: a - 90, foot: [25, 3, 7], knee: [0.2, 1, 0.1], hand: e === 'body' ? [s[0] + 14, 10, 12] : [...p, 13], elbow: [-0.2, -1, 0.5], kit: [pad([-30, 21], [-17, 21], 16, -16), iron([-28, 20, 15], [-28, 0, 15]), iron([-19, 20, 15], [-19, 0, 15]), ...kit], nod: -14 };
  },
  bridge(t, e) { const a = m(0, -30, t), s = [-20, 5], hip = [s[0] + Math.cos(a * RAD) * TORSO, s[1] - Math.sin(a * RAD) * TORSO], p = [hip[0] + 1, hip[1] + 6]; return { yaw: 32, pitch: 11, hip, lean: a - 90, foot: [22, 3, 7], knee: [0.2, 1, 0.1], hand: e === 'body' ? [4, 2, 13] : [...p, 13], elbow: [0, -0.4, 1], kit: e === 'body' ? [] : load(e, p, { r: 8.5 }) }; },
  backext(t, e) { const hip = [0, 42], lean = m(136, 48, t), p = up(hip, lean, 8, -7); return { ...SIDE, hip, lean, foot: [-26, 14, 6], toe: 40, hand: [...p, 3], elbow: [0.3, -1, 0.6], kit: [pad([-10, 33], [3, 42], 9, -8), iron([-4, 36], [-14, 0], 3), iron([-34, 8], [-12, 2], 3), pad([-34, 6], [-24, 14], 9, -8), ...(e === 'body' ? [] : [disc([...p, 0], 7, [Math.cos(lean * RAD), -Math.sin(lean * RAD), 0], 7)])] }; },
  bench(t, e) {
    const p = m([-5, 37], [-10, 55], t), z = e === 'db' ? m(16, 12, t) : 15;
    return { yaw: 36, pitch: 14, ...lying(13, 28), hand: [...p, z], elbow: [0.5, -1, 1], kit: [...bench(-27, 17, 22), ...(e === 'cable' ? both((s) => [bell([...p, s * z], [0, 0, 1], 2.4), wire([...p, s * z], [-14, 4, s * 36])]).flat() : load(e, p, { z, top: 76 }))] };
  },
  incline(t, e) { const hip = [6, 20], lean = -50, s = sho(hip, lean), p = m([s[0] + 8, s[1] + 7], [s[0] + 3, s[1] + 27], t), z = e === 'db' ? m(16, 12, t) : 15; return { yaw: 36, pitch: 10, hip, lean, foot: [27, 3, 9], knee: [0.3, 1, 0.2], hand: [...p, z], elbow: [0.5, -1, 1], kit: [pad([-28, 42], [0, 14], 6, -18), pad([1, 14], [15, 16], 6, -14), iron([-16, 30], [-16, 0]), iron([8, 14], [8, 0]), ...load(e, p, { z })] }; },
  decline(t, e) { const hip = [12, 36], lean = -106, s = sho(hip, lean), p = m([s[0] + 4, s[1] + 9], [s[0] + 1, s[1] + 27], t), z = e === 'db' ? m(16, 12, t) : 15; return { yaw: 36, pitch: 12, hip, lean, foot: [30, 16, 8], toe: 20, knee: [0.6, 1, 0.2], hand: [...p, z], elbow: [0.5, -1, 1], kit: [pad([-26, 17], [18, 31], 6, -18), iron([-16, 20], [-16, 0]), iron([12, 28], [12, 0]), roll([27, 22], 10, 2), ...load(e, p, { z, top: 72 })] }; },
  floorpress(t, e) { const p = m([-5, 15], [-10, 33], t); return { yaw: 36, pitch: 14, ...lying(13, 6), hand: [...p, 14], elbow: [0.5, -0.4, 1], kit: load(e, p) }; },
  chestpress(t, e) {
    const inc = e === 'inc', hip = [-12, 25], lean = inc ? -24 : -7, s = sho(hip, lean), h = inc ? m([s[0] + 9, s[1] - 3], [s[0] + 24, s[1] + 12], t) : m([s[0] + 9, s[1] - 6], [s[0] + 27, s[1] - 5], t), top = [inc ? 22 : 8, 84], at = (k, z) => [...m(h, top, k), z];
    return { ...SIDE, hip, lean, foot: [10, 3, 8], hand: [...h, 11], elbow: [-0.6, -0.5, 1], kit: [...seat(-12, 24, lean), ...both((z) => iron(at(0, z * 11), at(1, z * 11), 3, z > 0 ? 3 : -20)), iron([-30, 84, 0], at(1, 0), 3), iron([-30, 0, 0], [-30, 84, 0], 3), ...both((z) => rod([h[0], h[1] - 4, z * 11], [h[0], h[1] + 4, z * 11], 3.4, INK, 5)), ...(e === 'plates' ? both((z) => disc(at(0.84, z * 16), 8, [0, 0, 1], z > 0 ? 8 : -8)) : [stack(-30, t)])] };
  },
  press(t, e) {
    const mach = e === 'stack' || e === 'plates', hip = [-4, 24], lean = -5, s = sho(hip, lean), p = m([s[0] + 8, s[1] + 2], [s[0] + 3, s[1] + 27], t), z = e === 'db' ? m(16, 12, t) : 14, piv = [-34, 58], at = (k, q) => [...m(p, piv, k), q * 14];
    const kit = mach ? [...both((q) => iron(at(0, q), at(1, q), 3, q > 0 ? 3 : -20)), iron([-34, 0], [-34, 64], 3.4), ...both((q) => rod([p[0] - 1, p[1], q * 9], [p[0] - 1, p[1], q * 17], 3.4, INK, 5)), ...(e === 'plates' ? both((q) => disc([...at(0.74, q).slice(0, 2), q * 18], 8, [0, 0, 1], q > 0 ? 8 : -8)) : [stack(-34, t)])] : load(e, p, { z });
    return { ...SIDE, hip, lean, foot: [17, 3, 8], hand: [...p, z], elbow: [0.2, -1, 0.7], kit: [...seat(-4, 23, lean, 28), ...kit] };
  },
  pressstand(t, e) { const hip = [0, 41], s = sho(hip, 0), p = m([7, s[1] + 1], [1, s[1] + 27], t), z = e === 'db' ? m(15, 12, t) : 13; return { ...SIDE, hip, lean: 0, foot: [0, 3, 7], hand: [...p, z], elbow: [0.3, -1, 0.5], kit: load(e, p, { z, top: 100 }) }; },
  pushup(t) { const s = m([23, 30], [25, 13], t), a = [-36, 8], u = unit(sub(s, a)), hip = add(a, u, 38); return { yaw: 32, pitch: 10, hip, lean: Math.atan2(u[0], u[1]) / RAD, foot: [...a, 4], toe: 10, knee: [0, -1, 0], hand: [24, 2.5, 12], elbow: [-1, 0.4, 0.7], kit: [], nod: -6 }; },
  dip(t, e) {
    const s = m([0, 73], [7, 56], t), lean = m(6, 30, t), hip = go(s, -lean, TORSO), y = 45.5;
    return { ...SIDE, hip: hip.slice(0, 2), lean, leg: [m(6, 20, t), m(-60, -62, t)], hand: [0, y + 1, 11], elbow: [-1, 0.2, 0.3], kit: [...both((z) => [rod([-16, y - 2, z * 11], [16, y - 2, z * 11], 3.4, INK, z > 0 ? 6 : -10), iron([14, y - 2, z * 11], [14, 0, z * 11], 3, z > 0 ? 3 : -30), iron([-14, y - 2, z * 11], [-14, 0, z * 11], 3, z > 0 ? -6 : -30)]).flat(), ...(e === 'plates' ? [wire([hip[0] + 3, hip[1]], [hip[0] + 11, hip[1] - 18], 14), disc([hip[0] + 11, hip[1] - 23, 0], 6.5, [0, 0, 1], 24)] : [])] };
  },
  benchdip(t) { const s = m([-12, 46], [-10, 32], t), hip = [s[0] + m(6, 5, t), s[1] - 23.2]; return { ...SIDE, hip, lean: -14, foot: [22, 3, 6], knee: [0.2, 1, 0], hand: [-17, 20, 9], elbow: [-1, 0.3, 0.2], kit: bench(-34, -14, 17, 11) }; },
  pullup(t, e) {
    const chin = e === 'chin', z = chin ? 8 : 19, s = m([0, 61], [1, 79], t);
    return { yaw: chin ? 48 : 64, pitch: 4, hip: [s[0] - 2, s[1] - 23.8], lean: 5, leg: [10, -48], hand: [3, 88, z], elbow: chin ? [0.8, -1, 0.4] : [0.1, -1, 1], kit: [rod([3, 89, -32], [3, 89, 32], 3.4, INK, 12), ...both((q) => iron([3, 89, q * 32], [3, 0, q * 32], 3)), ...(e === 'plates' ? [wire([0, s[1] - 24], [2, s[1] - 42], 4), disc([2, s[1] - 46, 0], 7, [1, 0, 0.2], 14)] : [])] };
  },
  pulldown(t, e) {
    const close = e === 'close' || e === 'single', hip = [-8, 24], lean = m(-3, -14, t), s = sho(hip, lean), h = m([0, 75], [s[0] + 9, s[1] + 1], t), z = close ? 2.5 : 19, p = [h[0], 86];
    if (e === 'stack') { const q = m([2, 74], [s[0] + 9, s[1] + 3], t), piv = [30, 66]; return { ...BACK, hip, lean, foot: [8, 3, 8], hand: [...q, 16], elbow: [-0.3, -1, 0.7], kit: [...seat(-8, 23, null), roll([4, 34], 9, 2), iron([4, 34], [26, 30], 3), ...both((w) => iron([...q, w * 16], [...piv, w * 12], 3, -1)), ...both((w) => rod([q[0], q[1], w * 12], [q[0], q[1], w * 20], 3.4, INK, 5)), iron([30, 0], [30, 70], 3.4), stack(30, t)] }; }
    const kit = [...seat(-8, 23, null), roll([4, 34], 9, 2), iron([4, 34], [26, 30], 3), ...tower(28, p, t, 0, 88), wire(p, [h[0], h[1] + (close ? 4 : 1), 0], -3)];
    if (close) return { ...SIDE, hip, lean, foot: [8, 3, 8], hand: [...h, z], elbow: [0.3, -1, 0.5], ...(e === 'single' ? { far: { hand: [2, 33, -8] } } : {}), kit: [...kit, rod([h[0], h[1] - 3, 2], [h[0], h[1] + 4, 0], 3.2, INK, 6)] };
    return { ...BACK, hip, lean, foot: [8, 3, 8], hand: [...h, z], elbow: [-0.3, -1, 0.5], kit: [...kit, rod([h[0], h[1] + 1, -21], [h[0], h[1] + 1, 21], 3, INK, -1), ...both((q) => rod([h[0], h[1] + 1, q * 21], [h[0], h[1] - 4, q * 27], 3, INK, 1))] };
  },
  straightarm(t) { const hip = [-12, 41], lean = m(24, 8, t), a = m(112, 14, t), p = go(sho(hip, lean), a, UA + FA - 1); return { ...SIDE, hip, lean, foot: [-9, 3, 6], arm: [a + 5, a - 5], hz: 7, kit: [...tower(32, [28, 78], t), wire([28, 78], p), grip(p, 10)] }; },
  pullover(t, e) { const a = m(262, 186, t); if (e === 'stack') { const hip = [-6, 24], b = m(168, 34, t), p = go(sho(hip, -6), b, 25); return { ...SIDE, hip, lean: -6, foot: [16, 3, 8], arm: [b + 8, b - 8], hz: 8, kit: [...seat(-6, 23, -6, 28), grip(p, 13), ...both((z) => iron([...sho(hip, -6).slice(0, 2), z * 15], [...p.slice(0, 2), z * 15], 3, z > 0 ? 6 : -20)), stack(-34, t)] }; } const p = go(sho([13, 28], -90), a, 26); return { yaw: 34, pitch: 12, ...lying(13, 28), arm: [a - 6, a + 6], hz: 3, kit: [...bench(-27, 17, 22), bell([p[0], p[1], 0], [Math.sin(a * RAD), -Math.cos(a * RAD), 0], 5)] }; },
  cablerow(t, e) { const hip = [-18, 16], lean = m(18, -5, t), s = sho(hip, lean), h = m([s[0] + 25, 32], [s[0] + 9, 25], t), one = e === 'single'; return { ...SIDE, hip, lean, foot: [14, 14, 6], toe: 165, knee: [0, 1, 0], hand: [...h, one ? 5 : 3], elbow: [-1, -0.5, 0.4], ...(one ? { far: { hand: [-4, 27, -7] } } : {}), kit: [pad([-30, 10], [2, 10], 7), iron([-24, 9], [-24, 0]), iron([-2, 9], [-2, 0]), iron([-28, 0], [30, 0]), pad([18, 5], [20, 23], 11, -8), ...tower(34, [30, 30], t, 0, 72), wire([30, 30], [h[0] + 4, h[1], 0]), rod([h[0], h[1] - 4, 1], [h[0], h[1] + 4, 1], 3.2, INK, 6)] }; },
  row(t, e) { const hip = [-14, 37], lean = 62, s = sho(hip, lean), p = m([s[0], s[1] - 27], [s[0] - 11, s[1] - 13], t); return { ...SIDE, hip, lean, foot: [-2, 3, 6], hand: [...p, 10], elbow: [-1, 0.9, 0.3], kit: e === 'band' ? [wire(p, [-2, 2, 0])] : load(e, p, { r: 8, z: 10, axis: [1, 0, 0] }) }; },
  tbar(t) { const hip = [-14, 37], lean = 54, s = sho(hip, lean), p = m([s[0] + 2, s[1] - 26], [s[0] - 6, s[1] - 14], t), o = [-38, 3], u = unit(sub(p, o)), end = add(o, u, len(sub(p, o)) + 15); return { ...SIDE, hip, lean, foot: [-2, 3, 11], hand: [...p, 5], elbow: [-1, 0.9, 0.4], kit: [rod([...o, 0], [...end, 0], 3, INK, 0), grip(p, 8), disc([...add(end, u, -3), 0], 10, [...u, 0], 8), disc([...end, 0], 10, [...u, 0], 9), iron([-42, 2], [-34, 2], 5)] }; },
  dbrow(t) { const hip = [-10, 37], lean = 74, s = sho(hip, lean), p = m([s[0] + 1, s[1] - 27], [s[0] - 15, s[1] - 9], t); return { ...SIDE, hip, lean, foot: [-9, 3, 6], hand: [...p, 10], elbow: [-1, 1, 0.1], far: { hand: [s[0] + 3, 21, -8], foot: [-27, 22, -5], toe: -90, knee: [1, -0.6, 0] }, kit: [...bench(-30, 24, 17, 6).map((i) => ({ ...i, bias: i.bias - 8 })), bell([...p, 10], [1, 0, 0], 5)] }; },
  chestrow(t, e) { const hip = [-13, 28], lean = 45, s = sho(hip, lean), p = m([s[0] + 2, s[1] - 26], [s[0] - 12, s[1] - 12], t); return { ...SIDE, hip, lean, foot: [-27, 4, 7], toe: 60, hand: [...p, 12], elbow: [-1, 1, 0.5], kit: [pad([-10, 18], [12, 41], 6, -3), iron([4, 32], [8, 0], 3), iron([-8, 20], [-14, 0], 3), iron([-16, 0], [12, 0]), ...(e === 'plates' ? [grip(p, 14), iron([...p, 0], [30, 8], 3), disc([24, p[1] - 4, 9], 8, [0, 0, 1], 5)] : load('db', p, { z: 12, axis: [1, 0, 0] }))] }; },
  machinerow(t, e) {
    const low = e === 'low', high = e === 'high', hip = [-13, 24], lean = m(6, 0, t), s = sho(hip, 3), h = low ? m([s[0] + 25, s[1] + 2], [s[0] + 6, s[1] - 17], t) : high ? m([s[0] + 20, s[1] + 17], [s[0] + 7, s[1] - 5], t) : m([s[0] + 26, s[1] - 4], [s[0] + 8, s[1] - 11], t), piv = low ? [28, 8] : high ? [30, 70] : [18, 84], at = (k, z) => [...m(h, piv, k), z * 11];
    return { ...SIDE, hip, lean, foot: [8, 3, 8], hand: [...h, 10], elbow: [-1, -0.3, 0.5], kit: [...seat(-13, 23, null), pad([s[0] + 9, 33], [s[0] + 9, 47], 7, -2), iron([s[0] + 10, 40], [22, 40], 3), iron([22, 0], [22, low ? 46 : 84], 3), ...both((z) => iron(at(0, z), at(1, z), 3, z > 0 ? 3 : -20)), ...both((z) => rod([h[0], h[1] - 4, z * 10], [h[0], h[1] + 4, z * 10], 3.4, INK, 5)), ...(e === 'stack' ? [stack(34, t)] : both((z) => disc([...at(0.6, z).slice(0, 2), z * 16], 8, [0, 0, 1], z > 0 ? 8 : -8)))] };
  },
  invertedrow(t) { const a = [-34, 5], s = m([22, 30], [16, 40], t), u = unit(sub(s, a)), hip = add(a, u, 38); return { yaw: 32, pitch: 9, hip, lean: Math.atan2(u[0], u[1]) / RAD, foot: [...a, 4], toe: 170, knee: [0, 1, 0], hand: [20, 56, 12], elbow: [0.5, -1, 0.7], kit: [rod([20, 57, -24], [20, 57, 24], 3, INK, 6), ...both((z) => iron([20, 0, z * 24], [20, 72, z * 24], 3, z > 0 ? 4 : -30))], nod: 8 }; },
  facepull(t) { const hip = [-14, 41], lean = m(2, -6, t), s = sho(hip, lean), h = m([s[0] + 26, s[1] + 2, 3], [s[0] + 8, s[1] + 8, 13], t); return { yaw: 40, pitch: 10, hip, lean, foot: [-11, 3, 7], hand: h, elbow: [-0.4, 0.1, 1], kit: [...tower(34, [30, 68], t), ...both((z) => wire([h[0] + m(4, 9, t), h[1], 0], [h[0], h[1], z * h[2]], 4)), wire([30, 68], [h[0] + m(4, 9, t), h[1], 0])] }; },
  reversefly(t, e) {
    if (e === 'db') { const hip = [-12, 38], lean = 74, s = sho(hip, lean), a = m(6, 82, t), h = [s[0] + 1, s[1] - 26 * Math.cos(a * RAD), 8 + 26 * Math.sin(a * RAD)]; return { yaw: 58, pitch: 12, hip, lean, foot: [0, 3, 6], hand: h, elbow: [-0.2, 1, 0.4], kit: both((z) => bell([h[0], h[1], z * h[2]], [1, 0, 0])) }; }
    const stand = e === 'cable', hip = stand ? [-6, 41] : [-12, 24], s = sho(hip, 3), a = m(6, 98, t), h = [s[0] + 26 * Math.cos(a * RAD), s[1] - 1, 8 + 26 * Math.sin(a * RAD)], mid = [s[0], s[1] + 23];
    return { yaw: 46, pitch: 20, hip, lean: 3, foot: stand ? [-4, 3, 7] : [8, 3, 10], hand: h, elbow: [-0.3, -0.3, 1], kit: stand ? both((z) => [...tower(22, [20, 66, z * 34], t, z * 34, 74), wire([20, 66, z * 34], [h[0], h[1], -z * h[2]])]).flat() : [...seat(-12, 23, null), pad([s[0] + 8, 32], [s[0] + 8, 48], 6, -2), iron([s[0] + 9, 40], [20, 40], 3), iron([20, 0], [20, mid[1]], 3), iron([20, mid[1]], mid, 3), ...both((z) => [iron([...mid, 0], [h[0], mid[1], z * h[2]], 3, 4), iron([h[0], mid[1], z * h[2]], [h[0], h[1] - 4, z * h[2]], 3, 4)]).flat(), stack(22, t)] };
  },
  pecfly(t, e) {
    const hip = [-8, 24], s = sho(hip, -4), a = m(102, 12, t), deck = e === 'deck', R = deck ? 14 : 26, q = [s[0] + R * Math.cos(a * RAD), s[1] - 2, 8 + R * Math.sin(a * RAD) - (deck ? 2 : 5) * t], h = deck ? [q[0], q[1] + 13, q[2]] : q, top = [s[0] - 2, s[1] + 20];
    if (e === 'cable') return { yaw: 58, pitch: 12, hip, lean: -4, foot: [14, 3, 8], hand: h, elbow: [-0.2, -0.5, 1], kit: [...seat(-8, 23, -4), ...both((z) => [...tower(-12, [-10, 52, z * 42], t, z * 42, 72), wire([-10, 52, z * 42], [h[0], h[1], z * h[2]]), rod([h[0], h[1] - 3, z * h[2]], [h[0], h[1] + 3, z * h[2]], 3.2, INK, 5)]).flat()] };
    return { yaw: 52, pitch: 16, hip, lean: -4, foot: [14, 3, 9], hand: h, elbow: deck ? [0.2 + Math.cos(a * RAD), -1, 0.4 + Math.sin(a * RAD)] : [-0.2, -0.4, 1], kit: [...seat(-8, 23, -4), iron([-22, 0], [-22, top[1]], 3.4), iron([-22, top[1]], top, 3.4), ...both((z) => [iron([...top, 0], [h[0] + (deck ? 3 : 0), top[1], z * h[2]], 3, 2), iron([h[0] + (deck ? 3 : 0), top[1], z * h[2]], [h[0] + (deck ? 3 : 0), h[1] - (deck ? 8 : 4), z * h[2]], 3, 3), ...(deck ? [pad([h[0] + 2, h[1] - 12, z * h[2]], [h[0] + 2, h[1] + 1, z * h[2]], 3, 6)] : [rod([h[0], h[1] - 4, z * h[2]], [h[0], h[1] + 4, z * h[2]], 3.4, INK, 5)])]).flat(), stack(-28, t)] };
  },
  dbfly(t, e) { const a = m(84, 8, t), s = sho([13, 28], -90), h = [s[0] + 1, s[1] + 26 * Math.cos(a * RAD), 8 + 26 * Math.sin(a * RAD) - 4 * t]; return { yaw: 54, pitch: 16, ...lying(13, 28), hand: h, elbow: [0.1, -1, 0.5], kit: [...bench(-27, 17, 22), ...both((z) => bell([h[0], h[1], z * h[2]], [1, 0, 0]))] }; },
  cablefly(t, e) {
    const low = e === 'low', one = e === 'single', hip = [-4, 40], lean = low ? 4 : 14, s = sho(hip, lean), h = low ? m([s[0] - 1, s[1] - 20, 26], [s[0] + 23, s[1] + 3, 3], t) : m([s[0] - 3, s[1] + 5, 33], [s[0] + 20, s[1] - 16, 3], t), y = low ? 5 : 80, sides = one ? [1] : [1, -1];
    return { yaw: 62, pitch: 11, hip, lean, foot: [8, 3, 5], far: { foot: [-12, 4, -5], ...(one ? { hand: [0, 40, -11] } : {}) }, hand: h, elbow: [-0.4, low ? -0.6 : 0.2, 1], kit: sides.flatMap((z) => [...tower(-6, [-4, y, z * 44], t, z * 44, 86), wire([-4, y, z * 44], [h[0], h[1], z * h[2]], 1), rod([h[0], h[1] - 2.5, z * h[2]], [h[0], h[1] + 2.5, z * h[2]], 3.4, INK, 5)]) };
  },
  lateral(t, e) {
    if (e === 'stack') { const hip = [-2, 24], s = sho(hip, 0), a = m(12, 86, t), el = [s[0] + 1, s[1] - 14 * Math.cos(a * RAD), 8 + 14 * Math.sin(a * RAD)]; return { ...FRONT, hip, lean: 0, foot: [14, 3, 9], elbowAt: el, hand: [el[0] + 13, el[1], el[2]], kit: [...seat(-2, 23, 0), ...both((z) => [iron([s[0] - 10, s[1], z * 8], [el[0] - 8, el[1], z * (el[2] + 3)], 3, 1), pad([el[0] - 7, el[1], z * (el[2] + 3)], [el[0] + 8, el[1], z * (el[2] + 3)], 1.5, 5)]).flat(), stack(-24, t)] }; }
    const a = m(7, 88, t), s = sho([0, 41], 0), h = [4, s[1] - 26.5 * Math.cos(a * RAD), 8 + 26.5 * Math.sin(a * RAD)];
    if (e === 'cable') { const g = m([8, 41, 1], [5, h[1], h[2]], t); return { ...FRONT, hip: [0, 41], lean: 0, foot: [0, 3, 6], hand: g, elbow: [-0.5, 0, 1], far: { hand: [3, 43, -15], elbow: [-0.4, 0, -1] }, kit: [...tower(2, [4, 6, -38], t, -38, 84), wire([4, 6, -38], g, 8), rod([g[0] - 2.5, g[1], g[2]], [g[0] + 2.5, g[1], g[2]], 3.4, INK, 5)] }; }
    return { ...FRONT, hip: [0, 41], lean: 0, foot: [0, 3, 6], hand: h, elbow: [-0.6, 0, 1], kit: e === 'band' ? both((z) => wire([h[0], h[1], z * h[2]], [2, 2, z * 5], -2)) : both((z) => bell([h[0], h[1], z * h[2]], [1, 0, 0])) };
  },
  frontraise(t, e) { const hip = [-4, 41], a = m(9, 92, t), s = sho(hip, 0), p = go(s, a, UA + FA); return { ...SIDE, hip, lean: 0, foot: [-4, 3, 6], arm: [a, a], hz: e === 'plate' ? 5 : 9, kit: e === 'cable' ? [...tower(-34, [-30, 6], t), wire([-30, 6], p, -3), grip(p, 10)] : e === 'plate' ? [disc([...p, 0], 8, [0, 0, 1], 8)] : load(e, p, { z: 11, r: 7, half: 24 }) }; },
  shrug(t, e) {
    const s = [0, 65 + 9 * t], p = [1.5, s[1] - 27.4], b = e === 'bb' || e === 'smith' ? [6, p[1] + 0.5] : p, base = { yaw: 62, pitch: 8, hip: [0, 41], lean: 0, lift: 9 * t, foot: [0, 3, 6], hand: [...b, 12], elbow: [-0.6, 0, 0.6] };
    if (e === 'stack') return { ...base, kit: [...both((z) => [iron([p[0], p[1], z * 14], [-28, 30, z * 14], 3, z > 0 ? 3 : -20), rod([p[0] - 4, p[1], z * 12], [p[0] + 5, p[1], z * 12], 3.4, INK, 5)]).flat(), stack(-30, t)] };
    if (e === 'cable') return { ...base, hand: [7, p[1] + 1, 9], kit: [...tower(26, [22, 5], t), wire([22, 5], [7, p[1] + 1, 0]), grip([7, p[1] + 1], 12)] };
    return { ...base, kit: load(e, b, { z: 13, heavy: 5.4, axis: [1, 0, 0] }) };
  },
  upright(t, e) { const h = m([7, 39, 7], [8, 62, 7], t); return { ...FRONT, hip: [0, 41], lean: 0, foot: [0, 3, 6], hand: h, elbow: [-0.1, 0.8, 1], kit: e === 'cable' ? [...tower(28, [22, 5], t), wire([22, 5], [h[0], h[1], 0]), grip(h, 11)] : load(e, h, { half: 25, r: 8, z: 8 }) }; },
  curl(t, e, o = {}) {
    const hip = [-4, 41], lean = m(1, -3, t), s = sho(hip, lean), ua = m(2, 10, t), fa = m(8, 146, t), p = go(go(s, ua, UA), fa, FA), ham = e === 'hammer' || e === 'hammercable';
    const kit = e === 'cable' || e === 'hammercable' || e === 'single' ? [...tower(30, [26, 5], t, 0, 74), wire([26, 5], e === 'single' ? [...p.slice(0, 2), 9] : p), e === 'single' ? rod([p[0], p[1], 5], [p[0], p[1], 13], 3.4, INK, 6) : ham ? rod(go(p, fa - 90, 4), go(p, fa + 90, 4), 3.2, INK, 6) : grip(p, 12)] : e === 'bb' ? bar(p, 25, 7.5) : both((z) => bell([p[0], p[1], z * 12], ham ? [Math.cos(fa * RAD), Math.sin(fa * RAD), 0] : [0, 0, 1], 4.6));
    return { ...SIDE, hip, lean, foot: [-3, 3, 6], arm: [ua, fa], hz: ham && e !== 'hammer' ? 3 : 12, ...(e === 'single' ? { far: { arm: [0, 4] } } : {}), kit };
  },
  inclinecurl(t) { const hip = [0, 22], lean = -38, s = sho(hip, lean), fa = m(4, 140, t), p = go(go(s, 2, UA), fa, FA); return { ...SIDE, hip, lean, foot: [20, 3, 8], arm: [2, fa], hz: 12, kit: [pad([-25, 46], [-5, 16], 6, -16), pad([-5, 16], [9, 16], 6, -10), iron([-14, 28], [-14, 0]), iron([4, 15], [4, 0]), ...both((z) => bell([p[0], p[1], z * 12], [Math.cos(fa * RAD), Math.sin(fa * RAD), 0], 4.6))] }; },
  spidercurl(t, e) { const hip = [-13, 28], lean = 45, s = sho(hip, lean), fa = m(4, 138, t), p = go(go(s, 6, UA), fa, FA); return { ...SIDE, hip, lean, foot: [-27, 4, 7], toe: 60, arm: [6, fa], hz: 11, kit: [pad([-10, 18], [12, 41], 6, -3), iron([4, 32], [8, 0], 3), iron([-8, 20], [-14, 0], 3), iron([-16, 0], [12, 0]), ...(e === 'db' ? load('db', p, { z: 11 }) : bar(p, 24, 7))] }; },
  behindcurl(t) { const hip = [2, 40], lean = 5, s = sho(hip, lean), ua = m(-34, -14, t), fa = m(-28, 122, t), p = [...go(go(s, ua, UA), fa, FA).slice(0, 2), 9]; return { ...SIDE, hip, lean, foot: [-5, 3, 6], far: { foot: [13, 3, -5], arm: [4, 10] }, arm: [ua, fa], hz: 9, kit: [...tower(-36, [-32, 6], t, 0, 74), wire([-32, 6], p, 2), rod([p[0], p[1], 5], [p[0], p[1], 13], 3.4, INK, 6)] }; },
  overheadcurl(t) { const s = sho([0, 41], 0), h = m([2, s[1] + 2, 34], [2, s[1] + 9, 13], t); return { yaw: 78, pitch: 6, hip: [0, 41], lean: 0, foot: [0, 3, 7], elbowAt: [2, s[1] + 1, 21.8], hand: h, kit: both((z) => [...tower(0, [0, 74, z * 46], t, z * 46, 86), wire([0, 74, z * 46], [h[0], h[1], z * h[2]]), rod([h[0], h[1] - 3, z * h[2]], [h[0], h[1] + 3, z * h[2]], 3.2, INK, 4)]).flat() }; },
  preacher(t, e) { const hip = [-16, 25], lean = 16, s = sho(hip, lean), ua = 52, fa = m(56, 168, t), el = go(s, ua, UA), p = go(el, fa, FA); return { ...SIDE, hip, lean, foot: [2, 3, 10], arm: [ua, fa], hz: 7, kit: [...seat(-16, 24, null), pad([s[0] + 5, s[1] - 9], [s[0] + 24, s[1] - 24], 11, -1), iron([s[0] + 14, s[1] - 18], [s[0] + 14, 0], 3), ...(e === 'stack' ? [...both((z) => iron([el[0] + 1, el[1] - 1, z * 13], [p[0], p[1], z * 13], 3, z > 0 ? 5 : -10)), grip(p, 13), stack(32, t)] : e === 'db' ? [bell([p[0], p[1], 7], [0, 0, 1], 4.6)] : bar(p, 23, 7))], ...(e === 'db' ? { far: { hand: [s[0] + 12, s[1] - 12, -8] } } : {}) }; },
  concentration(t) { const hip = [-12, 24], lean = 44, s = sho(hip, lean), fa = m(6, 132, t), p = go(go([s[0], s[1], 6], 4, UA), fa, FA); return { yaw: 44, pitch: 10, hip, lean, foot: [8, 3, 13], knee: [0.8, 0.5, 0.7], arm: [4, fa], hz: 4, far: { hand: [5, 24, -13], foot: [8, 3, -13], knee: [0.8, 0.5, -0.7] }, kit: [...bench(-26, -2, 18, 9), bell([p[0], p[1], 4], [0.2, 0, 1], 4.8)] }; },
  wristcurl(t, e) { const hip = [-18, 24], el = [-7, 30], w = [6, 29.5], a = m(50, 150, t), p = go(w, a, 5.5); return { yaw: 34, pitch: 12, k: 1.75, zoom: [3, 32, 0], hip, lean: 22, leg: [88, 2], elbowAt: [...el, 6], hand: [...w, 6], palm: a, toe: 90, kit: [...seat(-18, 23, null), ...(e === 'db' ? load('db', p, { z: 7, heavy: 3.6 }) : bar(p, 17, 6))] }; },
  wristback(t) { const hip = [0, 41], w = [-8, 39.5], a = m(-12, -118, t), p = go(w, a, 5.5); return { yaw: -58, pitch: 8, k: 1.6, zoom: [-4, 46, 0], hip, lean: 2, foot: [0, 3, 6], hand: [...w, 10], elbow: [-1, 0, 0.5], palm: a, kit: bar(p, 21, 7) }; },
  pushdown(t, e) { const hip = [-12, 41], lean = 10, s = sho(hip, lean), ua = m(6, 0, t), fa = m(118, 6, t), p = go(go(s, ua, UA), fa, FA), one = e === 'single'; return { ...SIDE, hip, lean, foot: [-9, 3, 6], arm: [ua, fa], hz: one ? 8 : 6, ...(one ? { far: { arm: [0, 10] } } : {}), kit: [...tower(32, [14, 80], t, 0, 88), wire([14, 80], one ? [...p.slice(0, 2), 8] : p), one ? rod([p[0], p[1], 4], [p[0], p[1], 12], 3.4, INK, 6) : e === 'rope' ? rod(go(p, fa - 90, 1), go(p, fa, 6), 3.4, INK, 6) : grip(p, 11)], k: 0.96 }; },
  overheadext(t, e) {
    if (e === 'cable') { const hip = [2, 39], lean = 30, s = sho(hip, lean), ua = 158, fa = m(296, 148, t), p = go(go(s, ua, UA), fa, FA); return { ...SIDE, hip, lean, foot: [14, 3, 5], far: { foot: [-12, 5, -5], toe: 60 }, arm: [ua, fa], hz: 4, nod: -10, kit: [...tower(-36, [-32, 62], t, 0, 78), wire([-32, 62], p, 6), rod(p, go(p, fa, 3), 3.4, INK, 6)] }; }
    const hip = [0, 41], s = sho(hip, 0), fa = m(318, 182, t), p = go(go(s, 178, UA), fa, FA); return { ...SIDE, hip, lean: 0, foot: [0, 3, 6], arm: [178, fa], hz: 4, kit: e === 'bb' ? bar(p, 24, 7) : [bell([p[0], p[1], 0], dir(fa).concat(0), 5.4)] };
  },
  skull(t, e) { const s = sho([13, 28], -90), ua = 194, fa = m(292, 190, t), p = go(go(s, ua, UA), fa, FA); return { yaw: 34, pitch: 12, ...lying(13, 28), arm: [ua, fa], hz: 8, kit: [...bench(-27, 17, 22), ...(e === 'db' ? load('db', p, { z: 8, axis: [1, 0, 0] }) : e === 'cable' ? [...tower(-40, [-38, 8], t, 0, 50), wire([-38, 8], p), grip(p, 10)] : bar(p, 24, 7.5))] }; },
  kickback(t, e) { const hip = [-8, 38], lean = 62, s = sho(hip, lean), ua = -74, fa = m(4, -80, t), p = [...go(go(s, ua, UA), fa, FA).slice(0, 2), 10]; return { ...SIDE, hip, lean, foot: [2, 3, 5], far: { foot: [-12, 3, -5], hand: e === 'cable' ? [26, 42, -8] : [8, 24, -7] }, arm: [ua, fa], hz: 10, kit: e === 'cable' ? [...tower(34, [30, 38], t, 0, 70), wire([30, 38], p, 4), rod([p[0], p[1], 6], [p[0], p[1], 14], 3.4, INK, 6)] : [bell(p, [0.2, 1, 0], 4.6)] }; },
  tricepsmachine(t) { const hip = [-16, 25], lean = 8, s = sho(hip, lean), ua = 50, fa = m(150, 58, t), el = go(s, ua, UA), p = go(el, fa, FA); return { ...SIDE, hip, lean, foot: [2, 3, 10], arm: [ua, fa], hz: 7, kit: [...seat(-16, 24, 4), pad([s[0] + 5, s[1] - 9], [s[0] + 19, s[1] - 21], 11, -1), iron([s[0] + 13, s[1] - 17], [s[0] + 13, 0], 3), ...both((z) => iron([el[0], el[1], z * 12], [p[0], p[1], z * 12], 3, z > 0 ? 5 : -10)), grip(p, 12), stack(32, t)] }; },
  crunchmachine(t) { const hip = [-9, 25], lean = m(-6, 46, t), s = sho(hip, lean), h = up(hip, lean, 9, 9), q = up(hip, lean, 10, -5), b = [hip[0] + 2, hip[1] + 8]; return { ...SIDE, hip, lean, curve: m(0, 5, t), foot: [12, 3, 7], hand: [...h, 10], elbow: [0.7, -1, 0.6], kit: [...seat(-9, 24, -8, 22), iron([...b, 13], [...h, 13], 3, 5), iron([...b, -13], [...h, -13], 3, -20), rod([...h, -13], [...h, 13], 3, INK, 4), pad(up(hip, lean, 8, -1), q, 9, 1), stack(-36, t)] }; },
  cablecrunch(t) { const hip = m([-13, 22], [-15, 21.5], t), lean = m(16, 88, t), s = sho(hip, lean), h = up(hip, lean, 6, 9); return { ...SIDE, hip, lean, curve: m(0, 6, t), foot: [-29, 4, 6], toe: -80, knee: [1, -0.6, 0], hand: [...h, 4], elbow: [0.8, -1, 0.5], nod: m(0, -20, t), kit: [...tower(30, [14, 74], t, 0, 82), wire([14, 74], h, 4), pad([-34, 0], [-2, 0], 11)] }; },
  crunch(t, e) { const full = e === 'full', hip = [2, 6], lean = m(-89, full ? -8 : -58, t), h = up(hip, lean, e === 'plate' ? 9 : 1, e === 'plate' ? -6 : 10); return { yaw: 32, pitch: 11, hip, lean, curve: full ? 4 * t : 5 * t, foot: [23, 3, 6], knee: [0, 1, 0], hand: [...h, e === 'plate' ? 3 : 7], elbow: e === 'plate' ? [0, 0.2, 1] : [0.8, 0.6, 1], kit: [pad([-36, 0], [30, 0], 13), ...(e === 'plate' ? [disc([...h, 0], 7, [Math.cos(lean * RAD), -Math.sin(lean * RAD), 0], 8)] : [])] }; },
  vup(t) { const hip = [0, m(6, 5, t)], lean = m(-89, -46, t), a = m(88, 134, t); return { yaw: 32, pitch: 11, hip, lean, leg: [a, a], toe: a + 40, arm: [m(268, 128, t), m(268, 128, t)], kit: [pad([-36, 0], [34, 0], 13)] }; },
  kneeraise(t) { const hip = [0, 46], s = sho(hip, -2), y = s[1] - 13, lift = m(0, 1, t); return { ...SIDE, hip, lean: m(0, -6, t), leg: [m(2, 104, lift), m(-6, 14, lift)], toe: m(70, 80, t), elbowAt: [s[0] + 1, y, 10], hand: [s[0] + 14, y + 1, 10], kit: [pad([-8, 42], [-8, 74], 8, -14), iron([-11, 0, 0], [-11, 80, 0], 3.4), iron([-22, 0], [8, 0], 3), ...both((z) => pad([-6, y - 4, z * 10], [13, y - 4, z * 10], 3.4, z > 0 ? 3 : -8)), ...both((z) => rod([14, y - 5, z * 10], [14, y + 4, z * 10], 3.2, INK, z > 0 ? 6 : -6))] }; },
  hangraise(t, e) { const knees = e === 'knees', s = [0, 59], hip = [0, 35]; return { ...SIDE, hip, lean: m(0, -10, t), leg: knees ? m([2, -6], [106, 12], t) : m([2, 2], [94, 92], t), toe: m(50, knees ? 80 : 130, t), hand: [m(0, -4, t), 86, 10], elbow: [1, 0, 0.4], kit: [rod([m(0, -4, 0), 87, -28], [0, 87, 28], 3.4, INK, 8), ...both((z) => iron([0, 87, z * 28], [0, 0, z * 28], 3))] }; },
  lyingraise(t, e) { const knees = e === 'knees', hip = [0, 6]; return { yaw: 32, pitch: 11, hip, lean: -90, leg: knees ? m([96, 80], [178, 78], t) : m([90, 90], [168, 172], t), toe: m(130, knees ? 120 : 215, t), hand: [4, 3, 13], elbow: [0, 0, 1], kit: [pad([-36, 0], [34, 0], 13)] }; },
  dragonflag(t) { const s = [-16, 29], a = m(2, 48, t), hip = [s[0] + Math.cos(a * RAD) * TORSO, s[1] + Math.sin(a * RAD) * TORSO], g = 90 + a; return { yaw: 32, pitch: 11, hip, lean: -90 - a, leg: [g, g], toe: g + 35, hand: [-31, 30, 5], elbow: [0.3, 1, 0.5], headAt: [-26, 30], kit: bench(-33, 16, 22) }; },
  sidebend(t) { const tilt = m(-24, 12, t), c = Math.cos(tilt * RAD), n = Math.sin(tilt * RAD), r = [0, 41 + TORSO * c + SZ * n, -TORSO * n + SZ * c]; return { yaw: 82, pitch: 6, hip: [0, 41], lean: 0, tilt, foot: [0, 3, 7], hand: [2, r[1] - 27, r[2] + 2], elbow: [-1, 0, 0.3], far: { hand: [2, 41 + (TORSO + 12) * c, -(TORSO + 12) * n - 4], elbow: [0, 0.2, -1] }, kit: [bell([2, r[1] - 28, r[2] + 2], [1, 0, 0], 5.2)] }; },
  hipmachine(t, e) { const out = e === 'out', z = out ? m(6, 21, t) : m(21, 6, t), q = z + (out ? 5 : -5); return { ...FRONT, pitch: 14, hip: [-8, 24], lean: -14, foot: [15, 6, z + 1], knee: [0.3, 1, 0.2], hand: [-4, 20, 13], elbow: [-0.6, -0.4, 1], kit: [...seat(-8, 23, -14), ...both((s) => pad([5, 25, s * q], [17, 25, s * q], 1.5, out ? 6 : -1)), ...both((s) => iron([11, 24, s * q], [6, 4, s * 4], 3, -4)), stack(-32, t)] }; },
  hipcable(t, e) { const out = e === 'out', z = out ? m(3, 26, t) : m(24, -4, t), y = 3 + Math.abs(z - 4) * 0.32, side = out ? -1 : 1; return { ...FRONT, hip: [0, 41], lean: 0, foot: [3, y, z], far: { foot: [0, 3, -5], hand: [2, 46, -20] }, hand: out ? [4, 43, 14] : [2, 44, 20], elbow: [-0.3, 0, 1], kit: [...tower(2, [4, 6, side * 38], t, side * 38, 70), wire([4, 6, side * 38], [4, y + 2, z], 4)] }; },
  treadmill(t) { return { ...SIDE, hip: [-5, 48 + 1.5 * Math.sin(t * Math.PI)], lean: 9, leg: m([-22, -64], [34, 2], t), far: { leg: m([34, 2], [-22, -64], t), arm: m([-34, 46], [26, 112], t) }, arm: m([26, 112], [-34, 46], t), kit: [pad([-32, 7], [26, 7], 10, -20), iron([-30, 4], [26, 4], 4), iron([24, 5, 9], [30, 52, 9], 3, 2), iron([24, 5, -9], [30, 52, -9], 3), rod([24, 54, -9], [32, 50, -9], 4, INK), rod([29, 52, -9], [29, 52, 9], 4, INK, 1)] }; },
};

/* ---------- drawing ---------- */
/** Works out every joint of a pose. Exported for the tests. */
export function joints(o) {
  const tilt = o.tilt ?? 0, hip = v3(o.hip), spine = tilt ? [0, Math.cos(tilt * RAD), -Math.sin(tilt * RAD)] : [Math.sin(o.lean * RAD), Math.cos(o.lean * RAD), 0];
  const chest = add(add(hip, spine, TORSO), [0, 1, 0], o.lift ?? 0), wide = tilt ? [0, Math.sin(tilt * RAD), Math.cos(tilt * RAD)] : [0, 0, 1], out = { hip, chest, spine, sides: [] };
  const n = (o.lean + (o.nod ?? 0)) * RAD;
  out.head = o.headAt ? v3(o.headAt) : tilt ? add(hip, spine, TORSO + 10.5) : add(add(hip, spine, TORSO), [Math.sin(n), Math.cos(n), 0], 10.5);
  for (const s of [1, -1]) {
    const q = s < 0 ? { ...o, ...(o.far?.hand ? { elbowAt: null, arm: null } : {}), ...(o.far?.arm ? { hand: null, elbowAt: null } : {}), ...(o.far?.foot ? { leg: null, toeAt: null } : {}), ...o.far } : o;
    const own = (k) => s < 0 && o.far?.[k], flip = (p, k) => (s < 0 && !own(k) ? [p[0], p[1], -p[2]] : p), shoulder = add(chest, wide, s * SZ), hipJ = [hip[0], hip[1], s * HZ];
    let elbow, hand, knee, ankle;
    if (q.arm && !(s > 0 && !o.arm)) { const z = s * (q.hz ?? SZ); elbow = [...go(chest, q.arm[0], UA).slice(0, 2), (s * SZ + z) / 2]; hand = [...go(elbow, q.arm[1], FA).slice(0, 2), z]; }
    else if (q.elbowAt) { elbow = flip(v3(q.elbowAt), 'hand'); hand = flip(v3(q.hand), 'hand'); }
    else if (q.hand) [elbow, hand] = joint(shoulder, flip(v3(q.hand, SZ), 'hand'), UA, FA, own('elbow') ? q.elbow : own('hand') && !own('elbow') ? [-0.6, -1, -0.4] : flip(q.elbow ?? [-0.5, -1, 0.4], 'elbow'));
    else { elbow = add(shoulder, [0, -UA, 0]); hand = add(elbow, [0, -FA, 0]); }
    if (q.leg) { knee = [...go(hip, q.leg[0], THIGH).slice(0, 2), s * 5]; ankle = [...go(knee, q.leg[1], SHIN).slice(0, 2), s * 5.5]; }
    else [knee, ankle] = joint(hipJ, flip(v3(q.foot, 6), 'foot'), THIGH, SHIN, flip(q.knee ?? [1, 0.2, 0.15], 'knee'));
    const a = (q.toe ?? 90) * RAD, toe = q.toeAt ? [q.toeAt[0], q.toeAt[1], ankle[2]] : [ankle[0] + Math.sin(a) * 7, ankle[1] - Math.cos(a) * 7 - (q.toe == null ? 0.6 : 0), ankle[2] + s * 0.8];
    out.sides.push({ s, shoulder, elbow, hand, hipJ, knee, ankle, toe, palm: q.palm == null ? null : go(hand, q.palm, 5.5) });
  }
  return out;
}
/** Draws `kind` at moment t on a canvas, fitted to a size × size box. */
const view = (o) => { const cy = Math.cos(o.yaw * RAD), sy = Math.sin(o.yaw * RAD), cp = Math.cos(o.pitch * RAD), sp = Math.sin(o.pitch * RAD); return { cy, sy, cp, sp, at: (p) => [p[0] * cy - p[2] * sy, (p[0] * sy + p[2] * cy) * sp - p[1] * cp] }; };
const GROUND = '#e2b400', frames = new Map();
/** One frame for the whole rep, as large as fits, so nothing jumps while it moves. */
function frame(kind) {
  if (frames.has(kind)) return frames.get(kind);
  const [move, kit] = kind.split('/'), b = [1e9, -1e9, 1e9, -1e9];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const o = M[move](t, kit), j = joints(o), { at } = view(o), see = (p, r = 4) => { const [x, y] = at(p); b[0] = Math.min(b[0], x - r); b[1] = Math.max(b[1], x + r); b[2] = Math.min(b[2], y - r); b[3] = Math.max(b[3], y + r); };
    if (o.zoom) { const [x, y] = at(v3(o.zoom)); frames.set(kind, { k: o.k, x: 50 - x * o.k, y: 50 - y * o.k }); return frames.get(kind); }
    see(j.head, 7.5);
    for (const s of j.sides) for (const p of [s.elbow, s.hand, s.knee, s.toe, s.shoulder]) see(p);
    for (const i of o.kit.flat()) { if (i.k === 'stack') { see([i.p[0], 0, i.p[2]], 6); see([i.p[0], i.h + i.rise * i.t, i.p[2]], 6); } else if (i.p) see(i.p, i.r ?? 4); else { see(i.a, i.k === 'pad' ? 5 : 2); see(i.b, i.k === 'pad' ? 5 : 2); } }
  }
  const k = Math.min(86 / (b[1] - b[0]), 84 / (b[3] - b[2]), 1.3), tall = (b[3] - b[2]) * k;
  const f = { k, x: 50 - ((b[0] + b[1]) / 2) * k, y: Math.min(93 - b[3] * k, 93 - b[3] * k - Math.max(0, 70 - tall) * 0.3) };
  frames.set(kind, f);
  return f;
}
export function drawFigure(c, kind, t, size = 100) {
  const [move, kit] = kind.split('/'), o = M[move](t, kit), j = joints(o), u = size / 100, fr = frame(kind), k = fr.k * u, { cy, sy, cp, sp, at } = view(o);
  const P = (p) => { const [x, y] = at(p); return [x * k + fr.x * u, y * k + fr.y * u]; };
  const D = (p) => (p[0] * sy + p[2] * cy) * cp + p[1] * sp, items = [];
  const stroke = (pts, w, color) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
  const put = (d, f) => items.push([d, f]), mean = (...p) => p.reduce((s, q) => s + D(q), 0) / p.length;
  c.lineCap = c.lineJoin = 'round';
  if (!o.zoom) { const y = P([0, 0, 0])[1] - 7 * u; c.fillStyle = GROUND; c.fillRect(0, y, size, size - y); }
  /** A limb: a gap in the background colour first, so it reads in front of whatever is behind it. */
  const limb = (pts, w, color, d) => put(d, () => { const q = pts.map(P); stroke(q, w * k + 2.4 * u, STAGE); stroke(q, w * k, color); });
  const turned = Math.abs(cy) > 0.4;
  for (const s of j.sides) {
    const behind = turned && s.s * Math.sign(cy) < 0, color = behind ? FAR : INK, b = s.s * 5 * cy;
    limb([s.hipJ, s.knee, s.ankle], 7.2, color, mean(s.knee, s.ankle, s.hipJ) + b);
    limb([s.ankle, s.toe], 5.6, color, mean(s.ankle, s.toe) + b + 0.5);
    limb(s.palm ? [s.shoulder, s.elbow, s.hand, s.palm] : [s.shoulder, s.elbow, s.hand], 5.6, color, mean(s.elbow, s.hand, s.elbow) + b + (behind ? 0 : 3));
  }
  // torso: shoulders and hips as one solid shape, bent forward a little when the spine curls
  put(mean(j.hip, j.chest), () => {
    const [r, l] = j.sides, w = 0.82, a = [m(j.chest, r.shoulder, w), m(j.chest, l.shoulder, w), m(j.hip, l.hipJ, 0.9), m(j.hip, r.hipJ, 0.9)].map(P), bend = o.curve ?? 0, mid = P(add(m(j.hip, j.chest, 0.55), [Math.cos(o.lean * RAD), -Math.sin(o.lean * RAD), 0], -bend)), off = [mid[0] - (a[0][0] + a[1][0] + a[2][0] + a[3][0]) / 4, mid[1] - (a[0][1] + a[1][1] + a[2][1] + a[3][1]) / 4];
    const path = () => { c.beginPath(); c.moveTo(...a[0]); c.lineTo(...a[1]); bend ? c.quadraticCurveTo((a[1][0] + a[2][0]) / 2 + off[0] * 1.4, (a[1][1] + a[2][1]) / 2 + off[1] * 1.4, ...a[2]) : c.lineTo(...a[2]); c.lineTo(...a[3]); bend ? c.quadraticCurveTo((a[3][0] + a[0][0]) / 2 + off[0] * 1.4, (a[3][1] + a[0][1]) / 2 + off[1] * 1.4, ...a[0]) : c.closePath(); };
    path(); c.lineWidth = 6.4 * k; c.strokeStyle = c.fillStyle = INK; c.stroke(); c.fill();
  });
  put(D(j.head) + 1, () => { const p = P(j.head); c.beginPath(); c.arc(...p, 6.3 * k + 1.2 * u, 0, 7); c.fillStyle = STAGE; c.fill(); stroke([P(j.chest), p], 4 * k, INK); c.beginPath(); c.arc(...p, 6.3 * k, 0, 7); c.fillStyle = INK; c.fill(); });
  const ring = (p, r, n) => { // a round plate facing n, seen from here
    const e1 = unit(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [n[2], 0, -n[0]]), e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
    c.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * 2 * Math.PI, q = P(add(add(p, e1, Math.cos(a) * r), e2, Math.sin(a) * r)); i ? c.lineTo(...q) : c.moveTo(...q); } c.closePath();
  };
  for (const i of o.kit.flat()) {
    if (i.k === 'rod') put(mean(i.a, i.b) + i.bias, () => stroke([P(i.a), P(i.b)], i.w * k, i.c));
    else if (i.k === 'roll') put(mean(i.a, i.b) + i.bias, () => { const q = [P(i.a), P(i.b)]; stroke(q, 7.4 * k, INK); stroke(q, 5 * k, WHITE); });
    else if (i.k === 'disc') put(D(i.p) + i.bias, () => { const n = unit(i.n); for (const s of [-1, 1]) { ring(add(i.p, n, s * 1.1 * Math.sign(D(n) || 1)), i.r, n); c.lineWidth = 2 * k; c.strokeStyle = INK; c.fillStyle = s < 0 ? INK : WHITE; c.fill(); c.stroke(); } ring(add(i.p, n, 1.1 * Math.sign(D(n) || 1)), i.r * 0.24, n); c.fillStyle = INK; c.fill(); });
    else if (i.k === 'bell') put(D(i.p) + i.bias, () => { const e = [-1, 1].map((s) => add(i.p, i.n, s * 5)).sort((a, b) => D(a) - D(b)); stroke(e.map(P), 2.4 * k, INK); for (const q of e) { const l = [P(add(q, i.n, -1)), P(add(q, i.n, 1))]; stroke(l, (i.r * 2 + 0.6) * k, INK); stroke(l, (i.r * 2 - 3.2) * k, WHITE); } });
    else if (i.k === 'kettle') put(D(i.p) + i.bias, () => { const p = P(i.p), q = P(add(i.p, [0, -7, 0])); c.beginPath(); c.arc(p[0], p[1] + k, 3.4 * k, 0, 7); c.lineWidth = 2.2 * k; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(...q, 5.6 * k, 0, 7); c.fillStyle = WHITE; c.fill(); c.lineWidth = 2 * k; c.stroke(); });
    else if (i.k === 'pulley') put(D(i.p) + i.bias, () => { c.beginPath(); c.arc(...P(i.p), 2.8 * k, 0, 7); c.fillStyle = WHITE; c.fill(); c.lineWidth = 1.8 * k; c.strokeStyle = INK; c.stroke(); });
    else if (i.k === 'pad') put(mean(i.a, i.b) + i.bias, () => { const q = [add(i.a, [0, 0, -i.w]), add(i.a, [0, 0, i.w]), add(i.b, [0, 0, i.w]), add(i.b, [0, 0, -i.w])].map(P); for (const [w, color] of [[4.6, INK], [2.4, WHITE]]) { c.beginPath(); q.forEach((p, n) => (n ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.lineWidth = w * k; c.strokeStyle = color; c.stroke(); } c.fillStyle = WHITE; c.fill(); });
    else if (i.k === 'stack') put(D(i.p) + i.bias, () => { // plates that rise with the rep
      const [x, y] = P(i.p), w = 11 * k, h = i.h * k, top = h * 0.5, lift = i.rise * i.t * k, box = (y0, y1) => { c.beginPath(); c.rect(x - w / 2, y0, w, y1 - y0); c.fillStyle = WHITE; c.fill(); c.lineWidth = 1.8 * k; c.strokeStyle = INK; c.stroke(); for (let q = 1; q < 3; q++) stroke([[x - w / 2, y0 + ((y1 - y0) * q) / 3], [x + w / 2, y0 + ((y1 - y0) * q) / 3]], 1 * k, INK); };
      stroke([[x, y], [x, y - h - 20 * k]], 2 * k, IRON); box(y - h + top, y); box(y - h - lift, y - h + top - lift); });
  }
  items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
}

/* ---------- which figure for which exercise ---------- */
// By Hevy's own exercise id first: it is the same in every language.
const ID = {
  'squat/bb': 'D04AC939 1283BBA6', 'squat/body': '70D4EBBF', 'frontsquat/bb': '5046D0A9', 'goblet/db': '3D0C7C75', 'goblet/kb': 'A127DA73', 'hack/plates': 'AC5A4C58 1E42FD5F CC35A01F 30E293E3', 'beltsquat/plates': '3D1CDC75',
  'deadlift/bb': 'C6272009 D20D7BBE FE389074 FA5D0DE1', 'deadlift/db': '5F4E6DD3', 'hinge/bb': '2B4B7310 93472AC1', 'hinge/db': '72CFFAD5 937292AB', 'hinge/smith': '0B9B92BA', 'pullthrough/cable': '8C331CD8', 'goodmorning/bb': '4180C405', 'swing/kb': 'F8A0FCCA',
  'lunge/bb': '6E6EE645', 'lunge/db': 'B537D09F', 'lunge/body': '5E1A7777 5CC07A1F', 'splitsquat/bb': '0F24286A', 'splitsquat/db': 'B5D3A742', 'stepup/db': 'BF6ECE89', 'stepup/body': '128A2381',
  'legpress/plates': 'C7973E0E 3FD83744', 'legpressflat/stack': '0EB695C9', 'legpressflat/calf': '47B9DF13', 'legext/stack': '75A4F6C4 629AE73D', 'legcurlseated/stack': '11A123F3', 'legcurl/stack': 'B8127AD1', 'legcurlstand/stack': '6120CAAB', 'nordic/body': '108D7A14',
  'calf/stack': 'E05C2C38', 'calf/bb': 'E53CCBE5 E51CCBE5', 'calf/db': '6DA40660', 'calf/body': '06745E58 238BA231', 'calfseated/plates': '062AB91A',
  'thrust/bb': 'D57C2EC7', 'thrust/db': 'DA5430FC', 'thrust/smith': '291ABA92', 'thrust/stack': '68CE0B9B', 'thrust/body': '92B8C7E1', 'bridge/bb': '49C922A1 FBEE8279', 'bridge/body': 'CDA23948 CBC0D834', 'backext/body': '4F5866F8', 'backext/plate': '091737FA',
  'bench/bb': '79D0BB3A', 'bench/db': '3601968B', 'bench/smith': '0FBF7195', 'bench/cable': '99C1F2AD', 'incline/bb': '50DFDFAB', 'incline/db': '07B38369', 'incline/smith': '3A6FA3D1', 'decline/bb': 'DA0F0470', 'decline/db': '18487FA7', 'decline/smith': 'FFC106CB', 'floorpress/bb': 'D53F2886',
  'chestpress/stack': '7EB3F7C3 FAF31231', 'chestpress/plates': '24706DCD', 'chestpress/inc': 'FBF92739',
  'press/bb': '91AF29E0', 'press/db': '878CD1D0 9930DF71 A69FF221', 'press/smith': 'B09A1304', 'press/stack': '9237BAD1', 'press/plates': '059E835D', 'pressstand/bb': '7B8D84E8', 'pressstand/db': '6AC96645', 'pressstand/kb': '6433CD93',
  'pushup/body': '392887AA 10D76E8F C43825EA', 'dip/body': '6FCD7755 28BB4A95 E9E4089F 51A0EDAA', 'dip/plates': '10347BAC', 'benchdip/body': 'CD6DC8E5',
  'pullup/body': '1B2B1E7C 2C37EC5E 56808FD2 F60BDDF8 A91838C0', 'pullup/chin': '29083183 D23C609B', 'pullup/plates': '023943F1',
  'pulldown/cable': '6A6C31A5 D2FE7B2E', 'pulldown/close': '4E5257DE 046E25A2', 'pulldown/single': '2EE45F81', 'pulldown/stack': '473CF5B8 72880C57', 'straightarm/cable': 'D2387AB1 9273BA17', 'pullover/db': '67280085', 'pullover/stack': 'B123DD01',
  'cablerow/cable': 'F1D60854 C3BCABB3 0393F233', 'cablerow/single': 'D0C4A899', 'row/bb': '55E6546F', 'row/db': '23E92538', 'row/smith': 'EB813C91', 'row/band': 'EA820646', 'dbrow/db': 'F1E57334', 'tbar/plates': '08A2974E', 'chestrow/db': '914F3A96 7E93E23F', 'chestrow/plates': '6A8D3193',
  'machinerow/plates': 'AA1EB7D8', 'machinerow/low': '91FAFBA3', 'machinerow/high': 'BC3492DA', 'invertedrow/body': '425805F4', 'facepull/cable': 'BE640BA0', 'reversefly/db': 'E5988A0A', 'reversefly/cable': 'C315DC2A', 'reversefly/stack': 'D8281C62',
  'pecfly/stack': '78683336', 'pecfly/deck': '9DCE2D64', 'pecfly/cable': '6B4C797E', 'dbfly/db': '12017185 A351AED7', 'cablefly/cable': '651F844C DDB7C19F', 'cablefly/low': '293483AD', 'cablefly/single': '8372BBCC',
  'lateral/db': '422B08F1', 'lateral/cable': 'BE289E45', 'lateral/stack': 'D5D0354D', 'lateral/band': 'DF200976', 'frontraise/db': '8293E554', 'frontraise/bb': 'BD86EFD5', 'frontraise/cable': 'DBB91A3C 47B036EF', 'frontraise/plate': 'DBF9273A',
  'shrug/db': 'ABEC557F', 'shrug/bb': '0B841777 BA3DE542', 'shrug/cable': 'FFABC123', 'shrug/stack': '19A38071', 'upright/bb': '7AB9A362', 'upright/cable': '286C1D0B', 'upright/db': '797F0782',
  'curl/bb': 'A5AC6449 01A35BF9 3BC06AD3 112FC6B7', 'curl/db': '37FCC2BB 72297E8C', 'curl/hammer': '7E3BC8B6 32C4D4A2', 'curl/cable': 'ADA8623C 9F48F858', 'curl/hammercable': '36E8F14E', 'curl/single': 'B33B526E', 'inclinecurl/db': 'C01F58D1', 'spidercurl/bb': '2348AB72', 'behindcurl/cable': '2DBCA395', 'overheadcurl/cable': '582ADA23',
  'preacher/stack': '1E9A6B8E AF328E3D', 'preacher/bb': '4F942934', 'preacher/db': 'FAB6EB2F', 'concentration/db': '724CDE60 1FF4097B', 'wristcurl/bb': '95F2E076', 'wristcurl/db': '1006DF48 D8460FA6', 'wristback/bb': 'DDB29047',
  'pushdown/cable': '93A552C6 CDC472B1 8B5BED30', 'pushdown/rope': '94B7239B', 'pushdown/single': '552AB030', 'overheadext/cable': 'B5EFBF9C 21310F5F', 'overheadext/db': '3765684D 8347DFD1', 'overheadext/bb': '2F8D3067', 'skull/bb': '875F585F', 'skull/db': '68F8A292', 'kickback/db': '6127A3AD', 'kickback/cable': 'EC3B69A3', 'tricepsmachine/stack': '3092FADD',
  'crunchmachine/stack': 'EB43ADD4', 'cablecrunch/cable': '23A48484', 'crunch/body': 'DCF3B31B', 'crunch/plate': 'D928C232', 'crunch/full': '022DF610 9237BA12', 'vup/body': '32B0B590', 'kneeraise/body': '98237BA2 0482DA98', 'hangraise/legs': 'F8356514', 'hangraise/knees': '08590920', 'lyingraise/legs': '09C9F635', 'lyingraise/knees': 'BD5935CF', 'dragonflag/body': 'B7192800',
  'sidebend/db': '37F9EDA7', 'hipmachine/out': 'F4B4C6EE', 'hipmachine/in': '8BEBFED6', 'hipcable/out': 'C469EA70', 'hipcable/in': '22578A94', 'treadmill/run': '243710DE',
};
export const KINDS = Object.keys(ID);
const BY_ID = new Map(KINDS.flatMap((k) => ID[k].split(' ').map((id) => [id, k])));
// Custom exercises have no known id, so the name decides: first the equipment, then the movement.
const KIT = [['plates', /macchina a dischi|machine plates|plate.?loaded|iso-?lateral|convergent/], ['smith', /smith|multipower/], ['stack', /macchin|machine/], ['cable', /cable|\bcav[oi]\b|rope|corda/], ['db', /dumbbell|\bdb\b|manubri/], ['kb', /kettlebell/], ['band', /\bband\b|elastic/], ['bb', /barbell|bilancier|\bez\b/]];
const NAME = [
  ['nordic', /nordic/], ['pullthrough', /pull.?through/], ['invertedrow', /inverted row|australian/], ['floorpress', /floor press/], ['tbar', /^t-?.?bar/], ['machinerow/high', /high row/], ['reversefly', /rear delt|reverse fly|deltoidi post|croci inverse/], ['pushup', /push ?up|piegament/],
  ['hack', /hack|pendulum/], ['beltsquat', /belt squat/], ['goblet', /goblet/], ['frontsquat', /front squat|squat frontal/], ['splitsquat', /bulgar|split squat/], ['lunge', /lunge|affond/], ['stepup', /step.?up/], ['calfseated', /calf.*(seated|sedut)|seated calf/], ['calf', /calf|polpacc/], ['legpressflat', /leg press.*(horiz|orizz|seated|sedut)|(horiz|seated).*leg press/], ['legpress', /leg press|pressa/], ['squat', /squat/],
  ['hinge', /romanian|rumen|\brdl\b|stiff|gambe tese/], ['goodmorning', /good ?morning/], ['deadlift', /deadlift|stacc/], ['swing', /swing/], ['legext', /leg ext/], ['legcurlseated', /leg curl.*(seated|sedut)|seated leg curl/], ['legcurl', /leg curl|hamstring curl/], ['thrust', /hip thrust/], ['bridge', /glute bridge|ponte/], ['backext', /back ext|hyperext|iperext/],
  ['kickback', /kick ?back/], ['skull', /skull|french press/], ['pushdown', /push ?down|press ?down/], ['overheadext', /(overhead|sopra la testa).*(tri|ext|est)|tricep.*ext|estension.*tricip/],
  ['cablefly/low', /(low|bass).*(fly|cross|croci)|croci.*bass/], ['cablefly/cable', /cross ?over|(cable|cav[oi]).*(fly|croci)|(fly|croci).*(cable|cav[oi])/], ['pecfly/deck', /pec ?deck|butterfly/], ['fly', /\bfly|croci|apertur/], ['facepull', /face ?pull/],
  ['incline', /(incline|inclinat).*(press|panca|bench|spint)|panca inclin/], ['decline', /declin/], ['chestpress', /chest press/], ['bench', /bench press|panca piana|distensioni su panca/], ['benchdip', /bench dip/], ['dip', /\bdips?\b/],
  ['lateral', /lateral raise|alzate lateral/], ['frontraise', /front raise|alzate front/], ['upright', /upright row|tirate al mento/], ['shrug', /shrug|scroll/], ['press', /shoulder press|seated.*overhead press|arnold|spalle.*sedut|lento.*sedut/], ['pressstand', /overhead press|military|lento|push press/],
  ['straightarm', /straight.?arm/], ['pulldown/single', /pull ?down.*(single|singol)|single.*pull ?down/], ['pulldown/close', /pull ?down.*(close|strett|v-?bar|neutr)/], ['pulldown', /pull ?down|lat machine/], ['pullover', /pull ?over/], ['pullup/chin', /chin ?up/], ['pullup', /pull ?up|trazion/],
  ['chestrow', /chest.?supported|petto appogg|seal row/], ['cablerow/cable', /pulley|(cable|cav[oi]).*(row|remat)|(row|remat).*(cable|cav[oi])/], ['machinerow/low', /low row|rematore basso/], ['machinerow', /(row|remat).*(\(machine|macchin|converg)|iso.*row/], ['dbrow', /(single|one).?arm.*row|rematore.*singol|dumbbell row/], ['row', /\brow\b|rematore/],
  ['wristback', /(wrist|polsi).*(behind|dietro)|behind.*wrist/], ['wristcurl', /wrist|polsi/], ['preacher', /preacher|scott/], ['concentration', /concentra/], ['spidercurl', /spider/], ['behindcurl/cable', /bayesian|curl.*(behind|dietro)/], ['curl/hammer', /hammer|martello/], ['curl', /curl|bicipit/],
  ['cablecrunch', /crunch.*(cable|cav[oi])|cable crunch/], ['crunchmachine', /crunch.*(machine|macchin)|machine crunch/], ['crunch/full', /sit ?up/], ['crunch', /crunch/], ['dragonflag', /dragon/], ['lyingraise/legs', /lying leg raise/], ['kneeraise', /(knee|leg) raise.*parallel|captain/], ['hangraise/knees', /knee raise|ginocchia al petto/], ['hangraise/legs', /leg raise|toes to bar/],
  ['hipmachine/out', /abduct|abdutt/], ['hipmachine/in', /adduct|addutt/], ['sidebend', /side bend/], ['treadmill', /treadmill|tapis|running|\bcorsa\b/],
];
const HAS = new Map(), PLAIN = { hack: 'plates', calf: 'body', pullup: 'body', dip: 'body', lunge: 'db', squat: 'bb', pulldown: 'cable', curl: 'db', crunch: 'body', kneeraise: 'body', press: 'db', pressstand: 'bb', chestpress: 'stack', lateral: 'db', skull: 'bb', row: 'bb', bench: 'bb', incline: 'bb', deadlift: 'bb', shrug: 'db', thrust: 'bb', bridge: 'body', backext: 'body', overheadext: 'db', frontraise: 'db', upright: 'bb', machinerow: 'plates' };
for (const k of KINDS) { const [a, b] = k.split('/'); HAS.set(a, [...(HAS.get(a) ?? []), b]); }
/** "row/cable" for this exercise, or null when we have nothing honest to show. */
export function figureFor(id, title = '') {
  if (BY_ID.has(id)) return BY_ID.get(id);
  const name = title.toLowerCase(), hit = NAME.find(([, re]) => re.test(name))?.[0], kit = KIT.find(([, re]) => re.test(name))?.[0];
  if (!hit) return null;
  if (hit.includes('/')) return hit;
  if (hit === 'fly') return kit === 'db' ? 'dbfly/db' : 'pecfly/stack';
  const has = HAS.get(hit), near = kit === 'plates' && has.includes('stack') ? 'stack' : kit === 'stack' && has.includes('plates') ? 'plates' : null;
  return `${hit}/${has.includes(kit) ? kit : near ?? (has.includes(PLAIN[hit]) ? PLAIN[hit] : has[0])}`;
}

/* ---------- moving ---------- */
/** Up in a second, a beat at the top, down a little slower: how a good rep looks. */
export function phase(ms, loop) {
  if (loop) return (1 - Math.cos((ms / 420) * Math.PI)) / 2;
  const c = ms % 3600, s = (x) => x * x * (3 - 2 * x);
  return c < 450 ? 0 : c < 1550 ? s((c - 450) / 1100) : c < 2000 ? 1 : c < 3500 ? 1 - s((c - 2000) / 1500) : 0;
}
let raf = 0, seen = new Set(), watch = null;
export function animate(root) {
  cancelAnimationFrame(raf);
  raf = 0;
  watch?.disconnect();
  seen = new Set();
  const all = [...root.querySelectorAll('canvas[data-fig]')];
  if (!all.length) return;
  const draw = (el, t) => {
    const size = Math.round(el.clientWidth * Math.min(3, devicePixelRatio || 1)), c = el.getContext('2d');
    if (!size) return;
    if (el.width !== size) el.width = el.height = size;
    c.clearRect(0, 0, size, size);
    drawFigure(c, el.dataset.fig, t, size);
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  all.forEach((el) => draw(el, still ? 0.7 : 0));
  if (still) return;
  const tick = (now) => {
    if (!root.isConnected || !seen.size) { raf = 0; return; }
    for (const el of seen) el.isConnected ? draw(el, phase(now + +el.dataset.shift, el.dataset.fig === 'treadmill/run')) : seen.delete(el);
    raf = requestAnimationFrame(tick);
  };
  watch = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    if (seen.size && !raf) raf = requestAnimationFrame(tick);
  });
  all.forEach((el, i) => { el.dataset.shift = i * 430; watch.observe(el); });
}
