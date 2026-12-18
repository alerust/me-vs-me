// Little animated figures, drawn from joint angles. Our own drawings: nothing is copied from Hevy.
// One figure per movement, not per exercise, so a lift nobody here has ever logged still gets the right one.
// Angles are in degrees, 0 is straight down, 90 is to the right. A torso angle of 0 is upright, 90 leans right.
const L = { torso: 25, ua: 13, fa: 12.5, thigh: 18, shin: 18 };
const rad = Math.PI / 180, go = ([x, y], a, d) => [x + Math.sin(a * rad) * d, y + Math.cos(a * rad) * d];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const f = (n) => n.toFixed(1), P = (p) => `${f(p[0])} ${f(p[1])}`;

// Equipment is white with an outline, the body is solid, so the eye follows the movement.
const line = (a, b, c = 'g') => `<path class="${c}" d="M${P(a)}L${P(b)}"/>`;
const plate = (p, r = 9) => `<circle class="w" cx="${f(p[0])}" cy="${f(p[1])}" r="${r}"/><circle class="k" cx="${f(p[0])}" cy="${f(p[1])}" r="${r > 6 ? 2 : 1.3}"/>`;
const bell = (p) => plate(p, 4.6);
const bar = (p, w = 7) => line([p[0], p[1] - w], [p[0], p[1] + w], 'h');
const pad = (p, r = 3.6) => `<circle class="w" cx="${f(p[0])}" cy="${f(p[1])}" r="${r}"/>`;
const cable = (p, x, y) => line(p, [x, y], 'c') + pad([x, y], 3);
const bench = (a, b, legs = true) => line(a, b, 'b') + (legs ? line([a[0] + (b[0] - a[0]) * 0.2, a[1] + 2], [a[0] + (b[0] - a[0]) * 0.2, 92], 'g') + line([a[0] + (b[0] - a[0]) * 0.8, b[1] + 2], [a[0] + (b[0] - a[0]) * 0.8, 92], 'g') : '');
const seat = (x, y, back = -10) => line([x - 8, y + 5], [x + 9, y + 5], 'b') + (back == null ? '' : line([x - 6, y + 2], go([x - 6, y + 2], 180 + back, 26), 'b')) + line([x, y + 7], [x, 92], 'g');

/** Side view. a and b are [torso, upper arm, forearm, thigh, shin]; at pins one joint to the stage. */
function side(m, t) {
  const [to, ua, fa, th, sh] = mix(m.a, m.b, t), at = mix(m.at.slice(1), (m.to ?? m.at).slice(1), t);
  let hip = [0, 0];
  const build = () => {
    const sho = go(hip, 180 - to, L.torso), elb = go(sho, ua, L.ua), hand = go(elb, fa, L.fa), knee = go(hip, th, L.thigh), ank = go(knee, sh, L.shin);
    return { hip, sho, elb, hand, knee, ank, head: go(sho, 180 - to - mix(m.nod?.[0] ?? 0, m.nod?.[1] ?? 0, t), 9.5), toe: go(ank, mix(m.foot?.[0] ?? 90, m.foot?.[1] ?? 90, t), 6) };
  };
  const j0 = build()[m.at[0]];
  hip = [at[0] - j0[0], at[1] - j0[1]];
  const j = build();
  let back = '';
  if (m.leg2) { const [t2, s2] = mix(m.leg2[0], m.leg2[1], t), k = go(j.hip, t2, L.thigh), a = go(k, s2, L.shin); back = `<path class="l2" d="M${P(j.hip)}L${P(k)}L${P(a)}L${P(go(a, m.foot2 ?? 90, 5))}"/>`; }
  return (m.behind?.(j, t) ?? '') + back
    + `<path class="l" d="M${P(j.hip)}L${P(j.knee)}L${P(j.ank)}L${P(j.toe)}"/><path class="t" d="M${P(j.sho)}L${P(j.hip)}"/><circle class="k" cx="${f(j.head[0])}" cy="${f(j.head[1])}" r="6.2"/>`
    + (m.front?.(j, t) ?? '') + `<path class="a" d="M${P(j.sho)}L${P(j.elb)}L${P(j.hand)}"/>` + (m.over?.(j, t) ?? '');
}
/** Front view, both sides alike. a and b are [upper arm, forearm, upper arm length, forearm length, shoulder lift]. */
function face(m, t) {
  const [ua, fa, ul = 1, fl = 1, up = 0] = mix(m.a, m.b, t), y = m.y ?? 34, sit = m.sit, kx = m.knees ? mix(m.knees[0], m.knees[1], t) : 11;
  const arms = [1, -1].map((s) => {
    const sho = [50 + s * 8.5, y - up], elb = go(sho, s * ua, L.ua * ul), hand = go(elb, s * fa, L.fa * fl);
    return { s, sho, elb, hand };
  });
  const hipY = y + 25, legs = [1, -1].map((s) => (sit ? `<path class="l" d="M${50 + s * 4} ${hipY}L${f(50 + s * kx)} ${hipY + 8}L${f(50 + s * kx)} ${hipY + 25}"/>` : `<path class="l" d="M${50 + s * 4} ${hipY}L${50 + s * 6} ${hipY + 17}L${50 + s * 7} 91"/>`)).join('');
  return (m.behind?.(arms, t) ?? '') + legs + `<path class="t" d="M50 ${f(y + 2 - up)}L50 ${hipY}"/><path class="s" d="M41.5 ${f(y - up)}L58.5 ${f(y - up)}"/><circle class="k" cx="50" cy="${f(y - 12)}" r="6.2"/>`
    + arms.map((a) => `<path class="a" d="M${P(a.sho)}L${P(a.elb)}L${P(a.hand)}"/>`).join('') + (m.over?.(arms, t) ?? '');
}

const STAND = [0, 0], flat = (j) => bench([24, 70], [68, 70]);
const M = {
  squat: { a: [4, -35, 150, 2, 0], b: [38, -5, 168, 82, -28], at: ['ank', 46, 90], front: (j) => plate([j.sho[0] - 1, j.sho[1] - 1]) },
  goblet: { a: [4, 25, 150, 2, 0], b: [28, 45, 160, 84, -28], at: ['ank', 46, 90], over: (j) => bell([j.hand[0] + 2, j.hand[1]]) },
  hack: { a: [-28, 35, 150, 18, 2], b: [-28, 35, 150, 118, -8], at: ['ank', 62, 88], behind: () => line([18, 22], [66, 92], 'b') },
  deadlift: { a: [66, 0, 0, 62, -22], b: [2, 2, 4, 2, 0], at: ['ank', 44, 90], over: (j) => plate([j.hand[0] + 1, j.hand[1] + 1]) },
  hinge: { a: [2, 2, 4, 2, 0], b: [78, 0, 0, 22, -10], at: ['ank', 44, 90], over: (j) => plate([j.hand[0] + 1, j.hand[1] + 1], 8) },
  goodmorning: { a: [4, -35, 150, 2, 0], b: [76, 30, 215, 22, -10], at: ['ank', 44, 90], front: (j) => plate([j.sho[0] - 1, j.sho[1] - 1], 8) },
  swing: { a: [66, -18, -18, 40, -14], b: [0, 86, 88, 2, 0], at: ['ank', 40, 90], over: (j) => bell(go(j.hand, 90, 4)) },
  lunge: { a: [2, 0, 2, 16, 2], b: [6, 0, 2, 86, -4], at: ['ank', 64, 90], leg2: [[-22, -24], [-14, -88]], foot2: 60, over: (j) => bell([j.hand[0], j.hand[1] + 2]) },
  legpress: { a: [-58, 20, 60, 172, 62], b: [-58, 20, 60, 124, 122], at: ['hip', 42, 72], foot: [170, 170], behind: () => line([18, 54], [44, 82], 'b') + line([38, 84], [54, 84], 'b') + line([46, 86], [46, 92], 'g') + line([62, 80], [94, 46], 'g'), over: (j) => { const c = j.ank; return line([c[0] - 4, c[1] + 12], [c[0] + 8, c[1] - 12], 'b'); } },
  legext: { a: [-10, 5, 10, 90, -8], b: [-10, 5, 10, 90, 84], at: ['hip', 36, 56], behind: (j) => seat(36, 56), over: (j) => pad([j.ank[0] + 1, j.ank[1] - 4]) },
  legcurlseated: { a: [-10, 5, 10, 90, 80], b: [-10, 5, 10, 90, -24], at: ['hip', 36, 56], behind: (j) => seat(36, 56), over: (j) => pad([j.ank[0] - 2, j.ank[1] + 2]) },
  legcurl: { a: [-92, 20, 60, 88, 92], b: [-92, 20, 60, 88, 205], at: ['hip', 46, 60], foot: [10, 120], nod: [0, 0], behind: () => bench([12, 66], [58, 66]), over: (j) => pad([j.ank[0], j.ank[1] - 3]) },
  calf: { a: [0, 0, 2, 0, 0], b: [0, 0, 2, 0, 0], at: ['toe', 54, 88], foot: [104, 42], behind: () => line([51, 92], [66, 92], 'b'), over: (j) => bell([j.hand[0], j.hand[1] + 2]) },
  calfseated: { a: [0, 40, 60, 92, 2], b: [0, 40, 60, 100, 2], at: ['hip', 32, 64], foot: [96, 50], behind: () => line([22, 69], [42, 69], 'b') + line([32, 71], [32, 92], 'g') + line([52, 92], [66, 92], 'b'), over: (j) => plate([j.knee[0] - 4, j.knee[1] - 8], 6) },
  thrust: { a: [-50, 60, 100, 128, 2], b: [-84, 60, 100, 94, 0], at: ['ank', 68, 90], behind: () => line([18, 66], [34, 66], 'b') + line([26, 68], [26, 92], 'g'), over: (j) => plate([j.hip[0] + 1, j.hip[1] - 4], 8) },
  backext: { a: [118, 60, 200, -36, -36], b: [42, -10, 110, -36, -36], at: ['hip', 50, 50], behind: () => line([42, 56], [56, 52], 'b') + line([48, 56], [56, 92], 'g') },
  bench: { a: [-90, 48, 180, 66, 4], b: [-90, 176, 180, 66, 4], at: ['hip', 62, 64], behind: flat, over: (j) => plate(j.hand) },
  incline: { a: [-48, 44, 178, 84, 4], b: [-48, 172, 180, 84, 4], at: ['hip', 56, 68], behind: () => line([32, 50], [58, 74], 'b') + line([54, 75], [68, 75], 'b') + line([46, 66], [46, 92], 'g') + line([62, 77], [62, 92], 'g'), over: (j) => plate(j.hand, 8) },
  chestpress: { a: [-8, -26, 92, 88, 4], b: [-8, 84, 90, 88, 4], at: ['hip', 34, 62], behind: () => seat(34, 62, -8), over: (j) => bar(j.hand, 6) + line([j.hand[0], j.hand[1]], [j.hand[0] + 8, j.hand[1]], 'g') },
  press: { a: [-4, 28, 168, 88, 4], b: [-4, 172, 180, 88, 4], at: ['hip', 42, 64], behind: () => seat(42, 64, -4), over: (j) => plate(j.hand, 7) },
  pushup: { a: [70, 6, 4, -70, -70], b: [81, -96, 26, -81, -81], at: ['ank', 14, 86], foot: [20, 20], nod: [-6, -6] },
  dip: { a: [4, 2, 2, 8, -50], b: [26, -78, 18, 14, -50], at: ['hand', 50, 52], foot: [40, 40], behind: () => line([40, 54], [66, 54], 'h') + line([60, 54], [60, 92], 'g') },
  pullup: { a: [2, 178, 180, 8, -62], b: [-8, 34, 168, 14, -66], at: ['hand', 52, 20], foot: [10, 10], nod: [0, 4], behind: () => `<circle class="k" cx="52" cy="19" r="2.6"/>` + line([34, 19], [70, 19], 'g') },
  pulldown: { a: [-6, 160, 172, 88, 4], b: [-16, 18, 158, 88, 4], at: ['hip', 38, 66], behind: () => line([28, 71], [48, 71], 'b') + line([38, 73], [38, 92], 'g') + line([46, 59], [56, 59], 'b'), over: (j) => cable(j.hand, 52, 6) + `<circle class="k" cx="${f(j.hand[0])}" cy="${f(j.hand[1])}" r="2.4"/>` },
  straightarm: { a: [22, 118, 120, 8, -8], b: [10, 14, 18, 4, -4], at: ['ank', 34, 90], over: (j) => cable(j.hand, 84, 10) },
  pullover: { a: [-90, -100, -96, 66, 4], b: [-90, -184, -180, 66, 4], at: ['hip', 62, 64], behind: flat, over: (j) => bell(j.hand) },
  cablerow: { a: [16, 78, 86, 78, 70], b: [-8, -44, 82, 78, 70], at: ['hip', 30, 68], foot: [150, 150], behind: () => line([18, 73], [44, 73], 'b') + line([30, 75], [30, 92], 'g') + line([68, 64], [72, 88], 'b'), over: (j) => cable(j.hand, 92, 54) },
  row: { a: [64, 2, 2, 34, -20], b: [60, -92, 8, 34, -20], at: ['ank', 38, 90], over: (j) => plate([j.hand[0], j.hand[1] + 1], 8) },
  supportedrow: { a: [50, 2, 2, 20, -24], b: [50, -86, 6, 20, -24], at: ['hip', 34, 61], behind: () => line([38, 67], [62, 41], 'b') + line([50, 55], [50, 92], 'g'), over: (j) => bell([j.hand[0], j.hand[1] + 1]) },
  machinerow: { a: [4, 80, 88, 88, 4], b: [0, -52, 84, 88, 4], at: ['hip', 34, 64], behind: (j) => line([24, 69], [44, 69], 'b') + line([34, 71], [34, 92], 'g') + line([45, 38], [45, 54], 'b'), over: (j) => bar(j.hand, 5) + line(j.hand, [j.hand[0] + 9, j.hand[1]], 'g') },
  curl: { a: [0, 2, 8, 0, 0], b: [0, 6, 148, 0, 0], at: ['ank', 46, 90], over: (j) => plate(j.hand, 6.5) },
  dbcurl: { a: [0, 2, 8, 0, 0], b: [0, 6, 148, 0, 0], at: ['ank', 46, 90], over: (j) => bell(j.hand) },
  cablecurl: { a: [0, 2, 10, 0, 0], b: [0, 6, 146, 0, 0], at: ['ank', 38, 90], over: (j) => cable(j.hand, 76, 88) },
  preacher: { a: [14, 46, 52, 84, 4], b: [14, 46, 168, 84, 4], at: ['hip', 32, 66], behind: () => line([22, 71], [42, 71], 'b') + line([32, 73], [32, 92], 'g') + line([44, 48], [58, 62], 'b') + line([52, 57], [52, 92], 'g'), over: (j) => plate(j.hand, 6) },
  pushdown: { a: [8, 2, 104, 4, -2], b: [8, 2, 8, 4, -2], at: ['ank', 40, 90], over: (j) => cable(j.hand, 66, 8) },
  overheadext: { a: [0, 172, -46, 0, 0], b: [0, 176, -176, 0, 0], at: ['ank', 50, 92], over: (j) => bell(j.hand) },
  skull: { a: [-90, 190, -76, 66, 4], b: [-90, 184, -178, 66, 4], at: ['hip', 62, 64], nod: [0, 0], behind: flat, over: (j) => plate(j.hand, 6.5) },
  kickback: { a: [62, -84, 4, 30, -18], b: [62, -84, -84, 30, -18], at: ['ank', 44, 90], over: (j) => bell(j.hand) },
  frontraise: { a: [0, 2, 4, 0, 0], b: [0, 88, 90, 0, 0], at: ['ank', 40, 90], over: (j) => bell(j.hand) },
  crunch: { a: [-88, 195, 130, 138, 24], b: [-56, 195, 130, 138, 24], at: ['hip', 48, 86] },
  crunchmachine: { a: [-6, 150, 200, 88, 4], b: [34, 150, 200, 88, 4], at: ['hip', 38, 64], behind: () => seat(38, 64, -8) },
  cablecrunch: { a: [28, 60, 160, 4, -88], b: [82, 60, 160, 10, -88], at: ['knee', 40, 89], foot: [-80, -80], over: (j) => cable(j.hand, 70, 8) },
  kneeraise: { a: [-2, -8, 92, 2, 0], b: [-8, -8, 92, 104, 8], at: ['sho', 44, 30], foot: [60, 60], behind: () => line([40, 46], [64, 46], 'b') + line([37, 22], [37, 62], 'b') + line([37, 62], [37, 92], 'g') },
  legraise: { a: [-2, 178, 180, 4, 0], b: [-12, 168, 190, 92, 84], at: ['hand', 40, 9], foot: [50, 120], behind: () => `<circle class="k" cx="40" cy="8" r="2.6"/>` + line([22, 8], [58, 8], 'g') },
  lyingraise: { a: [-90, 90, 90, 90, 90], b: [-90, 90, 90, 168, 172], at: ['hip', 46, 86], foot: [150, 220] },
  situp: { a: [-88, 195, 130, 138, 24], b: [-12, 150, 200, 138, 24], at: ['hip', 44, 86] },
  wrist: { a: [18, 18, 78, 88, 4], b: [18, 18, 78, 88, 4], at: ['hip', 32, 62], behind: () => line([22, 67], [42, 67], 'b') + line([32, 69], [32, 92], 'g'), over: (j, t) => { const h = go(j.hand, 40 + t * 110, 5.5); return line(j.hand, h, 'hand') + plate(h, 6); } },
  wristback: { a: [0, -10, -8, 0, 0], b: [0, -10, -8, 0, 0], at: ['ank', 52, 90], over: (j, t) => { const h = go(j.hand, 20 - t * 95, 5.5); return line(j.hand, h, 'hand') + plate(h, 7); } },
  concentration: { a: [42, 22, 24, 86, 2], b: [42, 22, 152, 86, 2], at: ['hip', 34, 66], behind: () => line([22, 71], [42, 71], 'b') + line([32, 73], [32, 92], 'g'), over: (j) => bell(j.hand) },
  behindcurl: { a: [2, -24, -18, 0, 0], b: [2, -20, 122, 0, 0], at: ['ank', 56, 90], over: (j) => cable(j.hand, 14, 88) },
  beltsquat: { a: [4, 60, 84, 2, 0], b: [26, 70, 84, 82, -28], at: ['ank', 46, 90], front: (j) => line(j.hip, [j.hip[0] + 6, j.hip[1] + 8], 'c') + bell([j.hip[0] + 6, j.hip[1] + 10]) },
  dragonflag: { a: [-90, 200, 200, 90, 90], b: [-134, 235, 235, 134, 134], at: ['sho', 30, 62], foot: [110, 150], nod: [0, -44], behind: () => bench([14, 70], [66, 70]) },
  // front view
  facepull: { front: 1, a: [84, 98, 0.35, 0.4], b: [94, 172, 1, 1] },
  abduction: { front: 1, sit: 1, y: 38, a: [12, -14], b: [12, -14], knees: [5, 19], over: (a, t) => [1, -1].map((s) => pad([50 + s * (9 + 14 * t), 70], 3.4)).join('') },
  adduction: { front: 1, sit: 1, y: 38, a: [12, -14], b: [12, -14], knees: [19, 5], over: (a, t) => [1, -1].map((s) => pad([50 + s * (14 - 13 * t), 70], 3.4)).join('') },
  lateral: { front: 1, a: [10, 6], b: [86, 84], over: (a) => a.map((x) => bell(x.hand)).join('') },
  cablelateral: { front: 1, a: [10, -10], b: [86, 84], over: (a) => cable(a[0].hand, 20, 88) + '' },
  shrug: { front: 1, a: [8, 2, 1, 1, 0], b: [8, 2, 1, 1, 6], over: (a) => a.map((x) => bell(x.hand)).join('') },
  upright: { front: 1, a: [16, -22], b: [104, -62], over: (a) => line([40, a[0].hand[1]], [60, a[0].hand[1]], 'h') },
  pecdeck: { front: 1, sit: 1, y: 40, a: [92, 180, 1, 1], b: [92, 180, 0.2, 1], over: (a) => a.map((x) => bar([x.hand[0] + x.s * 2, x.hand[1] + 6], 7)).join('') },
  reversefly: { front: 1, sit: 1, y: 40, a: [88, 92, 0.3, 0.35], b: [88, 88, 1, 1], over: (a) => a.map((x) => bell(x.hand)).join('') },
  cablefly: { front: 1, a: [98, 84], b: [34, -34], over: (a) => a.map((x) => cable(x.hand, x.s > 0 ? 94 : 6, 10)).join('') },
  lowcablefly: { front: 1, a: [42, 30], b: [64, -132, 0.7, 0.9], over: (a) => a.map((x) => cable(x.hand, x.s > 0 ? 94 : 6, 88)).join('') },
};

const ID = {
  squat: 'D04AC939 5046D0A9 1283BBA6 CC35A01F 70D4EBBF 30E293E3', goblet: '3D0C7C75 A127DA73', hack: 'AC5A4C58 1E42FD5F',
  deadlift: 'C6272009 5F4E6DD3 99507114 D20D7BBE FE389074 FA5D0DE1', hinge: '2B4B7310 72CFFAD5 0B9B92BA 93472AC1 937292AB 8C331CD8', goodmorning: '4180C405', swing: 'F8A0FCCA',
  lunge: '5E1A7777 6E6EE645 B537D09F 0F24286A B5D3A742 5CC07A1F', legpress: 'C7973E0E 0EB695C9 3FD83744', legext: '75A4F6C4 629AE73D', legcurlseated: '11A123F3', legcurl: 'B8127AD1',
  beltsquat: '3D1CDC75', wristback: 'DDB29047', concentration: '724CDE60 1FF4097B', behindcurl: '2DBCA395', dragonflag: 'B7192800', facepull: 'BE640BA0',
  abduction: 'F4B4C6EE', adduction: '8BEBFED6', calf: '47B9DF13 06745E58 E53CCBE5 6DA40660 E05C2C38 238BA231 E51CCBE5', calfseated: '062AB91A', thrust: '92B8C7E1 D57C2EC7 DA5430FC 68CE0B9B 291ABA92 CDA23948 49C922A1 FBEE8279 CBC0D834', backext: '4F5866F8 091737FA',
  bench: '79D0BB3A 99C1F2AD 3601968B 0FBF7195 D53F2886 DA0F0470 18487FA7 FFC106CB', incline: '50DFDFAB 07B38369 3A6FA3D1', chestpress: '7EB3F7C3 24706DCD EAC7D9C5 FAF31231 FBF92739',
  press: 'A69FF221 7B8D84E8 6AC96645 B09A1304 91AF29E0 9930DF71 9237BAD1 878CD1D0 059E835D 6433CD93', pushup: '392887AA C43825EA 10D76E8F 19372ABC', dip: '6FCD7755 E9E4089F 28BB4A95 10347BAC 29472BE1 4B4BF8C2 51A0EDAA',
  pullup: '1B2B1E7C 2C37EC5E 56808FD2 729237D1 29083183 D23C609B 023943F1 F60BDDF8 A91838C0', pulldown: '6A6C31A5 473CF5B8 4E5257DE 2EE45F81 046E25A2 D2FE7B2E 72880C57 BC3492DA', straightarm: 'D2387AB1 9273BA17', pullover: '67280085',
  cablerow: 'F1D60854 C3BCABB3 0393F233 D0C4A899', row: '55E6546F 23E92538 EB813C91 EA820646 08A2974E F1E57334', supportedrow: '914F3A96 6A8D3193 7E93E23F', machinerow: 'AA1EB7D8 91FAFBA3',
  curl: 'A5AC6449 01A35BF9 3BC06AD3 112FC6B7', dbcurl: '37FCC2BB 7E3BC8B6 32C4D4A2 1D4B3D6B 72297E8C C01F58D1', cablecurl: 'ADA8623C B33B526E 36E8F14E 9F48F858', preacher: '4F942934 FAB6EB2F 1E9A6B8E AF328E3D 2348AB72',
  pushdown: '93A552C6 CDC472B1 94B7239B 552AB030 8B5BED30', overheadext: 'B5EFBF9C 2F8D3067 21310F5F 3765684D 8347DFD1', skull: '875F585F 68F8A292', kickback: '6127A3AD EC3B69A3', frontraise: 'BD86EFD5 DBB91A3C 8293E554 47B036EF DBF9273A',
  crunch: 'DCF3B31B D928C232', crunchmachine: 'EB43ADD4', cablecrunch: '23A48484', kneeraise: '98237BA2', legraise: '08590920 F8356514', lyingraise: '09C9F635', situp: '022DF610 9237BA12', wrist: '1006DF48 95F2E076 D8460FA6',
  lateral: '422B08F1 D5D0354D DF200976', cablelateral: 'BE289E45', shrug: '0B841777 FFABC123 ABEC557F 19A38071', upright: '7AB9A362 286C1D0B 797F0782', pecdeck: '9DCE2D64 78683336 6B4C797E', reversefly: 'C315DC2A E5988A0A D8281C62 E8D86EE8', cablefly: '651F844C 8372BBCC', lowcablefly: '293483AD',
};
const BY_ID = new Map(Object.entries(ID).flatMap(([k, v]) => v.split(' ').map((id) => [id, k])));
// Custom exercises have no known id, so their name decides. First match wins; no match, no figure.
const BY_NAME = [
  ['beltsquat', /belt squat/], ['wristback', /(wrist|polsi).*(behind|dietro)|behind.*wrist/], ['behindcurl', /curl.*(behind|dietro la schiena)/], ['concentration', /concentra/], ['dragonflag', /dragon/], ['facepull', /face ?pull/], ['abduction', /hip abd|abdu|abdutt/], ['adduction', /hip add|addu|addutt/],
  ['hack', /hack/], ['goblet', /goblet/], ['lunge', /lunge|affond|split squat|bulgar/], ['legpress', /leg press|pressa/], ['squat', /squat/], ['hinge', /romanian|rumen|rdl|stiff/], ['goodmorning', /good ?morning/], ['deadlift', /deadlift|stacc/], ['swing', /swing/],
  ['legext', /leg ext/], ['legcurlseated', /(leg curl|femoral).*(seated|seduto)|seated leg curl/], ['legcurl', /leg curl|hamstring curl/], ['calfseated', /calf.*(seated|sedut)|seated calf/], ['calf', /calf|polpacc/], ['thrust', /hip thrust|glute bridge/], ['backext', /back ext|hyperext|iperext/],
  ['skull', /skull|french/], ['overheadext', /(overhead|sopra la testa).*(tri|ext|est)|tricep.*ext|(estension).*tricip/], ['pushdown', /push ?down|press ?down/], ['kickback', /kick ?back/],
  ['lowcablefly', /(low|bass).*(fly|cross|croci)|croci.*bass/], ['cablefly', /(cable|cav).*(fly|cross|croci)|croci.*cav|cross ?over/], ['reversefly', /rear delt|reverse fly|deltoidi post/], ['pecdeck', /pec ?deck|butterfly|chest fly|croci/],
  ['incline', /(incline|inclinat).*(press|panca|bench)|panca inclin/], ['chestpress', /chest press/], ['bench', /bench press|panca piana|distensioni su panca/], ['pushup', /push ?up|piegament/], ['dip', /\bdips?\b|parallele.*(petto|tricip)/],
  ['cablelateral', /(lateral raise|alzate lateral).*(cable|cav)/], ['lateral', /lateral raise|alzate lateral/], ['frontraise', /front raise|alzate front/], ['upright', /upright row|tirate al mento/], ['shrug', /shrug|scroll/], ['press', /shoulder press|overhead press|military|lento avanti|lento in avanti|arnold/],
  ['straightarm', /straight arm/], ['pulldown', /pull ?down|lat machine/], ['pullover', /pull ?over/], ['pullup', /pull ?up|chin ?up|trazion/], ['supportedrow', /(chest supported|petto appogg).*(row|remat)|remat.*petto appogg/], ['cablerow', /(cable|cav).*(row|remat)|remat.*cav|pulley/], ['machinerow', /(machine|macchin).*(row|remat)|remat.*macchin|low row/], ['row', /\brow\b|rematore/],
  ['wrist', /wrist|polsi/], ['preacher', /preacher|scott/], ['cablecurl', /curl.*(cable|cav)|(cable).*curl/], ['curl', /curl.*(barbell|bilanciere|ez)|(barbell|ez).*curl/], ['dbcurl', /curl|bicipiti/],
  ['cablecrunch', /crunch.*(cable|cav)|cable crunch/], ['crunchmachine', /crunch.*(machine|macchin)/], ['crunch', /crunch/], ['kneeraise', /knee raise/], ['lyingraise', /lying leg raise/], ['legraise', /leg raise/], ['situp', /sit ?up/],
];
export const figureFor = (id, title = '') => BY_ID.get(id) ?? BY_NAME.find(([, re]) => re.test(title.toLowerCase()))?.[0] ?? null;
export const KINDS = Object.keys(M);
export const drawFigure = (kind, t) => `<path class="g" d="M8 93L92 93"/>` + (M[kind].front === 1 ? face(M[kind], t) : side(M[kind], t));

/** Up in a second, a beat at the top, down a little slower: how a good rep looks. */
function phase(ms) {
  const c = ms % 3300, s = (x) => x * x * (3 - 2 * x);
  return c < 300 ? 0 : c < 1400 ? s((c - 300) / 1100) : c < 1750 ? 1 : c < 3150 ? 1 - s((c - 1750) / 1400) : 0;
}
let raf = 0, seen = new Set(), watch = null;
export function animate(root) {
  cancelAnimationFrame(raf);
  raf = 0;
  watch?.disconnect();
  seen = new Set();
  const all = root.querySelectorAll('svg[data-fig]');
  if (!all.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return all.forEach((s) => (s.innerHTML = drawFigure(s.dataset.fig, 0.6)));
  all.forEach((s) => (s.innerHTML = drawFigure(s.dataset.fig, 0)));
  const tick = (now) => {
    if (!root.isConnected || !seen.size) { raf = 0; return; }
    for (const s of seen) s.isConnected ? (s.innerHTML = drawFigure(s.dataset.fig, phase(now + +s.dataset.shift))) : seen.delete(s);
    raf = requestAnimationFrame(tick);
  };
  watch = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    if (seen.size && !raf) raf = requestAnimationFrame(tick);
  });
  all.forEach((s, i) => { s.dataset.shift = i * 430; watch.observe(s); });
}
