// Psychedelic mode: the corners of the table sway slowly around their resting places. Pure, no DOM.
import {isConvex} from './geometry.js';

const GOLDEN = .6180339887;

/* Distance of the flattest corner from the line through its neighbours: how much room the corners have to move. */
export function slack(pts) {
  const n = pts.length;
  return Math.min(...pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1];
    return Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / (Math.hypot(dx, dy) || 1);
  }));
}

/* The corners at time t (seconds). amount: 0 to 1, as a share of the room the corners have. Every corner has its own
   rhythm in x and in y, 14 to 30 s per sway, with ratios that never line up, so the motion does not repeat. At t = 0
   all corners are at rest, and the sway grows over the first seconds. The table stays convex, and inside the
   hyperbolic disk. */
export function sway(rest, t, amount, hyperbolic = false) {
  const size = .5 * amount * slack(rest) * (1 - Math.exp(-t / 3));
  const off = rest.map((_, i) => [0, 1].map(k => {
    const u = ((2 * i + k + 1) * GOLDEN) % 1, v = ((2 * i + k + 1) * GOLDEN * GOLDEN + .37) % 1;
    return size * Math.sin(2 * Math.PI * (t / (14 + 16 * u) + v));
  }));
  const at = s => rest.map((p, i) => [p[0] + s * off[i][0], p[1] + s * off[i][1]]);
  const ok = pts => isConvex(pts) && (!hyperbolic || pts.every(p => Math.hypot(p[0], p[1]) < .995));
  const full = at(1);
  if (ok(full)) return full;
  let lo = 0, hi = 1;   // too far: the largest share of the move that keeps the table valid
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ok(at(m))) lo = m; else hi = m; }
  return at(lo);
}
