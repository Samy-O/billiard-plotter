// Psychedelic mode: the corners of the table sway slowly around their resting places. Pure, no DOM.
import {validTable} from './corners.js';

const GOLDEN = .6180339887;

/* Distance of the flattest corner from the line through its neighbours: how much room the corners have to move. */
export function slack(pts) {
  const n = pts.length;
  return Math.min(...pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1];
    return Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / (Math.hypot(dx, dy) || 1);
  }));
}

/* wander        every corner has its own rhythm in x and in y, 14 to 30 s per sway, with ratios that never line up, so
                 the motion does not repeat
   wave          a bulge goes round the table, once in 24 s
   squeeze       the table stretches along an axis and narrows across it; the axis turns, and all repeats after 20 s
   kaleidoscope  the corners wander in mirrored pairs, so a table with a mirror axis keeps it; the
                 web is drawn in both directions then (bothWays in engine.js), to be symmetric too */
export const PATTERNS = [['wander', 'Wander'], ['wave', 'Wave'], ['squeeze', 'Squeeze'], ['kaleidoscope', 'Kaleidoscope']];

function wander(i, t) {
  return [0, 1].map(k => {
    const u = ((2 * i + k + 1) * GOLDEN) % 1, v = ((2 * i + k + 1) * GOLDEN * GOLDEN + .37) % 1;
    return Math.sin(2 * Math.PI * (t / (14 + 16 * u) + v));
  });
}
/* Wave and squeeze: how far out corner i is, -1 to 1, at a phase of 0 to 1. Directions are seen from the middle. */
function radial(pattern, rest, phase) {
  const n = rest.length, mx = rest.reduce((s, p) => s + p[0], 0) / n, my = rest.reduce((s, p) => s + p[1], 0) / n;
  return rest.map(([x, y]) => {
    const a = Math.atan2(y - my, x - mx), d = pattern === 'wave' ? a - 2 * Math.PI * phase : 2 * a - 2 * Math.PI * phase;
    const out = pattern === 'wave' ? 1.5 * ((1 + Math.cos(d)) / 2) ** 2 - .5 : Math.cos(d);
    return [out * Math.cos(a), out * Math.sin(a)];
  });
}
/* The mirror axis that fits the table best: which corner each one is paired with, and the reflection of a vector. When
   several fit equally well, the most upright one, so that left matches right. */
export function mirrorAxis(rest) {
  const n = rest.length, mx = rest.reduce((s, p) => s + p[0], 0) / n, my = rest.reduce((s, p) => s + p[1], 0) / n, q = rest.map(p => [p[0] - mx, p[1] - my]);
  const total = q.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0);
  let best = null;
  for (let k = 0; k < n; k++) {
    let A = 0, B = 0;
    for (let i = 0; i < n; i++) { const p = q[i], r = q[(k - i + n) % n]; A += p[0] * r[0] - p[1] * r[1]; B += p[0] * r[1] + p[1] * r[0]; }
    const l = Math.hypot(A, B) || 1, c = A / l, s = B / l, off = 1 - l / total;   // c, s: twice the angle of the axis; c = -1 is upright
    if (!best || off < best.off - 1e-9 || (off < best.off + 1e-9 && c < best.c)) best = {off, c, s, k};
  }
  const {c, s, k, off} = best;
  return {off, shift: k, pair: i => (k - i + n) % n, reflect: ([x, y]) => [c * x + s * y, s * x - c * y]};
}

/* What only depends on the table at rest is worked out once. */
const known = new WeakMap();
function once(rest, key, make) {
  if (!known.has(rest)) known.set(rest, {});
  const k = known.get(rest);
  return key in k ? k[key] : (k[key] = make());
}

/* The corners at time t (seconds). amount: 0 to 1, as a share of the room the corners have. At t = 0 all corners are at
   rest, and the motion grows over the first seconds. The table stays convex, and inside the hyperbolic disk. */
export function sway(rest, t, amount, hyperbolic = false, pattern = 'wander') {
  const ok = pts => validTable(hyperbolic ? 'hyperbolic' : 'flat', pts), grow = amount * (1 - Math.exp(-t / 3));
  const moved = (off, s) => rest.map((p, i) => [p[0] + s * off[i][0], p[1] + s * off[i][1]]);
  let off, size;
  if (pattern === 'wave' || pattern === 'squeeze') {
    off = radial(pattern, rest, t / (pattern === 'wave' ? 24 : 20));
    size = grow * once(rest, pattern + hyperbolic, () => {             // the room in the tightest phase, so the motion is never cut short
      const turns = Array.from({length: 72}, (_, i) => radial(pattern, rest, i / 72));
      return .9 * share(s => turns.every(o => ok(moved(o, s))), .6 * Math.max(...rest.map(p => Math.hypot(...p))));
    });
  } else {
    off = rest.map((_, i) => wander(i, t)); size = .5 * grow * once(rest, 'slack', () => slack(rest));
    if (pattern === 'kaleidoscope') {
      const {pair, reflect} = once(rest, 'axis', () => mirrorAxis(rest));
      off = off.map((w, i) => { const j = pair(i); if (i < j) return w; const r = reflect(off[j]); return i > j ? r : [(w[0] + r[0]) / 2, (w[1] + r[1]) / 2]; });
    }
  }
  return moved(off, share(s => ok(moved(off, s)), size));              // too far: the largest share that keeps the table valid
}
/* The largest s up to max that is ok. */
function share(ok, max) {
  if (ok(max)) return max;
  let lo = 0, hi = max;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
  return lo;
}
