// Drawing: two weight plates, you and past you. The distance between them is the gap in reps.
export const INK = '#17150d', STAGE = '#f5c400';
const WIDE = '"Archivo Wide", "Archivo", "Arial Black", sans-serif', TEXT = '"Archivo", system-ui, sans-serif';

export function gapAt(points, t) {
  if (!points.length || t <= 0) return 0;
  if (t >= points.length) return points.at(-1).total;
  const i = Math.floor(t), f = t - i, e = f * f * (3 - 2 * f), a = i ? points[i - 1].total : 0;
  return a + (points[i].total - a) * e;
}

function ring(ctx, word, r, size, spin) {
  ctx.font = `${size}px ${WIDE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k < 2; k++) {
    const widths = [...word].map((c) => ctx.measureText(c).width + size * 0.12), sum = widths.reduce((a, b) => a + b, 0);
    let a = spin + k * Math.PI - sum / r / 2;
    [...word].forEach((c, i) => {
      a += widths[i] / r / 2;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -r);
      ctx.fillText(c, 0, 0);
      ctx.restore();
      a += widths[i] / r / 2;
    });
  }
}

export function plate(ctx, x, y, R, angle, ghost) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, 7);
  ctx.closePath();
  ctx.moveTo(R * 0.11, 0);
  ctx.arc(0, 0, R * 0.11, 0, 7);
  if (ghost) {
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fill('evenodd');
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, R * 0.03);
    ctx.setLineDash([R * 0.11, R * 0.075]);
    ctx.beginPath();
    ctx.arc(0, 0, R - ctx.lineWidth / 2, angle, angle + 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = INK;
    ctx.fill('evenodd');
  }
  ctx.lineWidth = Math.max(1, R * 0.018);
  ctx.strokeStyle = ghost ? 'rgba(23,21,13,.4)' : 'rgba(245,196,0,.55)';
  for (const q of [0.9, 0.5, 0.2]) {
    ctx.beginPath();
    ctx.arc(0, 0, R * q, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = ghost ? 'rgba(23,21,13,.5)' : STAGE;
  ring(ctx, 'ME', R * 0.7, R * 0.27, angle);
  ctx.restore();
}

const clip = (ctx, text, room) => {
  let s = text;
  while (s.length > 3 && ctx.measureText(s).width > room) s = s.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
  return s;
};

/** The road. t runs from 0 to the number of sets. */
export function drawRoad(ctx, W, H, race, t, o) {
  const P = race.points, n = P.length, peak = Math.max(4, ...P.map((p) => Math.abs(p.total)));
  const R = Math.min(H * 0.28, W * 0.17), ground = H * 0.82, step = R * 1.5, gap = gapAt(P, t), mid = W / 2;
  const px = Math.min(R * 0.5, (W - 2 * R - 28 * o.k) / peak);
  const yx = mid + (gap * px) / 2, gx = mid - (gap * px) / 2, spin = (t * step) / R;
  ctx.fillStyle = INK;
  ctx.fillRect(0, ground, W, 2.5 * o.k);
  ctx.textBaseline = 'alphabetic';
  // The track goes by: a tick per set, a sign where each lift begins.
  for (let i = 0; i <= n; i++) {
    const x = mid + (i - t) * step, starts = i < n && (i === 0 || P[i].lift !== P[i - 1].lift);
    if (x > W * 1.2 || x < -W * 3) continue;
    ctx.fillRect(x, ground, 2 * o.k, (starts || i === n ? 14 : 6) * o.k);
    if (starts) {
      let end = i;
      while (end < n && P[end].lift === P[i].lift) end++;
      ctx.font = `600 ${13 * o.k}px ${TEXT}`;
      ctx.textAlign = 'left';
      ctx.fillText(clip(ctx, P[i].title, (end - i) * step - 12 * o.k), x + 6 * o.k, ground + 19 * o.k);
    }
    if (i === n) for (let a = 0; a < 2; a++) for (let b = 0; b < 9; b++) if ((a + b) % 2) ctx.fillRect(x + a * 7 * o.k, ground - (b + 1) * 7 * o.k, 7 * o.k, 7 * o.k);
  }
  const turn = (gap * px) / 2 / R;
  plate(ctx, gx, ground - R, R, spin - turn, true);
  plate(ctx, yx, ground - R, R, spin + turn, false);
  // The gap, measured.
  const top = ground - 2 * R - 14 * o.k, shown = Math.abs(gap) < 0.5 ? 0 : Math.round(Math.abs(gap));
  ctx.fillStyle = INK;
  ctx.font = `${Math.round(R * 0.62)}px ${WIDE}`;
  ctx.textAlign = 'center';
  ctx.fillText(shown ? (gap > 0 ? '+' : '−') + shown : '0', mid, top - 12 * o.k);
  ctx.fillRect(Math.min(gx, yx), top, Math.max(2 * o.k, Math.abs(yx - gx)), 2 * o.k);
  for (const x of [gx, yx]) ctx.fillRect(x - o.k, top - 5 * o.k, 2 * o.k, 12 * o.k);
}

/** The whole race as one line: above the middle you lead, below it past you does. */
export function drawTrace(ctx, W, H, race, t, o) {
  const P = race.points, n = P.length, pad = 8 * o.k;
  const hi = Math.max(1.5, ...P.map((p) => p.total)), lo = Math.min(-1.5, ...P.map((p) => p.total));
  const X = (i) => pad + (i / n) * (W - 2 * pad), Y = (v) => pad + ((hi - v) / (hi - lo)) * (H - 2 * pad), zero = Y(0);
  const pts = [[X(0), zero]];
  for (let i = 1; i <= Math.min(n, Math.floor(t)); i++) pts.push([X(i), Y(P[i - 1].total)]);
  if (t < n) pts.push([X(t), Y(gapAt(P, t))]);
  ctx.fillStyle = 'rgba(23,21,13,.22)';
  for (let i = 1; i < n; i++) if (P[i].lift !== P[i - 1].lift) ctx.fillRect(X(i), pad, o.k, H - 2 * pad);
  const area = (y, h, fill) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, h);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], zero);
    pts.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(pts.at(-1)[0], zero);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  };
  area(0, zero, INK);
  area(zero, H, 'rgba(255,255,255,.75)');
  ctx.fillStyle = INK;
  for (let x = pad; x < W - pad; x += 9 * o.k) ctx.fillRect(x, zero - 0.75 * o.k, 5 * o.k, 1.5 * o.k);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5 * o.k;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
  const [hx, hy] = pts.at(-1);
  for (const [r, c] of [[6, INK], [2.5, STAGE]]) {
    ctx.beginPath();
    ctx.arc(hx, hy, r * o.k, 0, 7);
    ctx.fillStyle = c;
    ctx.fill();
  }
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}

/** A 1080 x 1920 story. */
export function drawStory(canvas, race, s) {
  const W = (canvas.width = 1080), H = (canvas.height = 1920), ctx = canvas.getContext('2d'), M = 80;
  ctx.fillStyle = STAGE;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 38px ${TEXT}`;
  ctx.fillText(clip(ctx, s.sub, W - 2 * M), M, 210);
  let size = 108, lines;
  do {
    size -= 4;
    ctx.font = `${size}px ${WIDE}`;
    lines = wrap(ctx, s.headline, W - 2 * M);
  } while (size > 60 && (lines.length * size > 370 || lines.some((l) => ctx.measureText(l).width > W - 2 * M)));
  let y = 250 + size * 0.8;
  for (const l of lines) { ctx.fillText(l, M, y); y += size * 1.06; }
  const n = race.points.length, shift = (y0, w, h, x0, fn) => { ctx.save(); ctx.translate(x0, y0); fn(w, h); ctx.restore(); };
  shift(706, W, 545, 0, (w, h) => drawRoad(ctx, w, h, race, n, { k: 2.6 }));
  shift(1262, W - 2 * M + 40, 160, M - 20, (w, h) => drawTrace(ctx, w, h, race, n, { k: 2.4 }));
  y = 1500;
  for (const [name, gap] of s.rows) {
    ctx.fillStyle = INK;
    ctx.font = `600 40px ${TEXT}`;
    ctx.textAlign = 'left';
    ctx.fillText(clip(ctx, name, 720), M, y);
    ctx.textAlign = 'right';
    ctx.font = `44px ${WIDE}`;
    ctx.fillText(gap, W - M, y);
    y += 66;
  }
  ctx.textAlign = 'left';
  ctx.font = `44px ${WIDE}`;
  ctx.fillText('Me vs Me', M, 1770);
  ctx.textAlign = 'right';
  ctx.font = `600 34px ${TEXT}`;
  ctx.fillText(s.tag, W - M, 1768);
}
