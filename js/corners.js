// The distance of each corner from the origin, as a factor of its place in the chosen shape (1 = where the shape has
// it), and the polygon that sets them all at once. Pure, no DOM.
import {isConvex} from './geometry.js';

export const STEP = .001, LOW = .4, HIGH = 2;

export const scaled = (base, f) => base.map((p, i) => [p[0] * f[i], p[1] * f[i]]);
/* Can this be a table? Convex, by a margin that goes with its size, and inside the hyperbolic disk. */
export const validTable = (geometry, pts) => isConvex(pts, 1e-3 * Math.max(...pts.map(p => Math.hypot(p[0], p[1])))) && (geometry !== 'hyperbolic' || pts.every(p => Math.hypot(p[0], p[1]) < .995));

/* The farthest of a (valid) towards b that stays valid, as a share from 0 to 1. */
function reach(ok) {
  if (ok(1)) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
  return lo * (1 - 1e-6);   // just short of the limit, so that rounding cannot put it past
}
const mix = (a, b, s) => a + s * (b - a);

/* Moves one corner, or all of them from the shape's own places, as far as the table stays valid. */
export function moveOne(geometry, base, f, i, v) {
  const at = s => f.map((x, j) => j === i ? mix(x, v, s) : x);
  return at(reach(s => validTable(geometry, scaled(base, at(s)))));
}
export function moveAll(geometry, base, f) {
  const at = s => f.map(x => mix(1, x, s));
  return at(reach(s => validTable(geometry, scaled(base, at(s)))));
}

/* ---------- How the point in the polygon moves the corners ----------
   push          the nearest corner goes out, the others come in (weights of the polygon: the centre is 1/n for each)
   proportional  all corners go out: fully in the direction of the point, down to nothing on the opposite side
   mirror        the corners towards the point and opposite to it go out, those to the sides come in
   symbiotic     all corners go out (point up) or come in (point down) by the same share of the distance they have */
export const METHODS = [['push', 'Push / pull'], ['proportional', 'Proportional'], ['mirror', 'Mirror'], ['symbiotic', 'Symbiotic']];
/* Where the point may be: anywhere in the polygon, or for symbiotic on its vertical axis only. */
export const confine = (method, poly, x, y) => method === 'symbiotic' ? [0, climb(poly, y)] : poly.clampIn(x, y);
function climb(poly, y) { const at = poly.depth(0, y); return at > 1 ? y / at : y; }
export function displace(method, poly, r, x, y) {
  const n = poly.V.length;
  if (method === 'push') return poly.weights(x, y).map((w, i) => valueOf(r[i], w, n));
  if (method === 'symbiotic') { const a = Math.min(1, poly.depth(0, y)); return r.map(q => mix(q.rest, y < 0 ? q.min : q.max, a)); }
  const size = poly.depth(x, y), l = Math.hypot(x, y) || 1;
  return poly.V.map((v, i) => {
    const c = (v[0] * x + v[1] * y) / l, a = size * (method === 'mirror' ? 2 * c * c - 1 : (1 + c) / 2);   // cos 2t, or (1 + cos t) / 2
    return a < 0 ? mix(1, r[i].min, -a) : mix(1, r[i].max, a);
  });
}
/* The point that gives these factors, or comes closest. off: the largest difference left, as a share of a spoke. */
export function locate(method, poly, r, f, from = [0, 0]) {
  if (method === 'symbiotic') {   // one number to find: the share that fits all corners
    const total = k => r.reduce((s, q) => s + q[k], 0), sum = f.reduce((a, b) => a + b, 0), up = sum >= total('rest');
    const a = Math.max(0, Math.min(1, (sum - total('rest')) / (total(up ? 'max' : 'min') - total('rest')) || 0)), y = up ? a : -a, pos = [0, a ? y / poly.depth(0, Math.sign(y)) : 0];
    return {pos, off: Math.max(...displace(method, poly, r, ...pos).map((v, i) => Math.abs(v - f[i]) / f[i]))};
  }
  const want = f.map((v, i) => spokeOf(r[i], v));
  const gaps = p => displace(method, poly, r, ...p).map((v, i) => Math.abs(spokeOf(r[i], v) - want[i]));
  const cost = p => gaps(p).reduce((s, d) => s + d * d, 0);
  let best = from, least = cost(from);
  const look = p => { const q = poly.clampIn(...p), c = cost(q); if (c < least - 1e-15) { least = c; best = q; return true; } return false; };
  look([0, 0]);
  for (let i = 0; i < 24; i++) for (let j = 1; j <= 5; j++) look([j / 5 * Math.cos(i * Math.PI / 12), j / 5 * Math.sin(i * Math.PI / 12)]);
  for (let s = .1; s > 1e-5;) {
    const [x, y] = best;
    if (![[s, 0], [-s, 0], [0, s], [0, -s], [s, s], [-s, -s], [s, -s], [-s, s]].some(([dx, dy]) => look([x + dx, y + dy]))) s /= 2;
  }
  return {pos: best, off: Math.max(...gaps(best))};
}

/* The range of each corner, [{min, max}], narrowed for all of them by the same share until the whole polygon control
   gives valid tables. It starts from how far each corner can go with the others at rest. The two smooth methods move
   neighbours together, which often leaves more room: they also try the full range, and take the wider result.
   symbiotic starts from the distances the corners have now, f, and adds them as `rest`. */
export function ranges(geometry, base, method = 'push', f = base.map(() => 1)) {
  if (method === 'symbiotic') {
    const to = v => mix(1, v, (v > 1 ? .98 : 1) * reach(s => validTable(geometry, scaled(base, f.map(x => x * mix(1, v, s)))))), lo = to(LOW), hi = to(HIGH);
    return f.map(x => ({min: x * lo, max: x * hi, rest: x}));
  }
  const n = base.length, one = base.map(() => 1), poly = polygon(n, heading(base));
  const m = Math.ceil(48 / n), spots = [];                            // all around the outline, and part of the way in
  poly.V.forEach((v, i) => { const w = poly.V[(i + 1) % n]; for (let j = 0; j < m; j++) for (const s of [1, .7, .4]) spots.push([s * mix(v[0], w[0], j / m), s * mix(v[1], w[1], j / m)]); });
  const narrow = (wide, least) => {
    const at = s => wide.map(r => ({min: Math.min(1, Math.ceil(mix(1, r.min, s * .98) / STEP) * STEP), max: Math.max(1, Math.floor(mix(1, r.max, s * .98) / STEP) * STEP)}));
    const s = reach(s => { const r = at(s); return spots.every(p => validTable(geometry, scaled(base, displace(method, poly, r, ...p)))); });
    return at(Math.max(least, s < 1 ? .95 * s : 1));                   // a margin, for the points between the spots
  };
  const alone = narrow(base.map((_, i) => ({min: moveOne(geometry, base, one, i, LOW)[i], max: moveOne(geometry, base, one, i, HIGH)[i]})), 1 / 3);
  if (method === 'push') return alone;
  const full = narrow(base.map(p => ({min: LOW, max: geometry === 'hyperbolic' ? Math.max(1, Math.min(HIGH, .99 / Math.hypot(...p))) : HIGH})), 0);
  const room = list => list.reduce((s, r) => s + r.max - (method === 'mirror' ? r.min : 1), 0);
  return room(full) > room(alone) ? full : alone;
}

/* The angle at which a regular polygon lines up best with these corners. */
export function heading(base) {
  const turn = base.map((p, i) => Math.atan2(p[1], p[0]) - 2 * Math.PI * i / base.length);
  return Math.atan2(turn.reduce((s, a) => s + Math.sin(a), 0), turn.reduce((s, a) => s + Math.cos(a), 0));
}

/* A regular polygon of radius 1 around (0, 0), counter-clockwise with y up, its first corner at angle a0.
   weights(x, y): Wachspress coordinates: 1 at their own corner, 0 on the sides that do not touch it, 1/n at the centre;
   they add up to 1, and the corners times their weights give the point back. clampIn: the nearest point inside.
   depth: 0 at the centre, 1 on the outline. */
export function polygon(n, a0 = 0) {
  const V = Array.from({length: n}, (_, i) => [Math.cos(a0 + 2 * Math.PI * i / n), Math.sin(a0 + 2 * Math.PI * i / n)]);
  const sides = (x, y) => V.map((a, j) => { const b = V[(j + 1) % n]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); });
  function weights(x, y) {
    const E = sides(x, y).map(v => Math.max(0, v)), w = V.map((_, i) => E.reduce((m, e, j) => j === i || j === (i + n - 1) % n ? m : m * e, 1));
    const t = w.reduce((a, b) => a + b, 0) || 1;
    return w.map(v => v / t);
  }
  function clampIn(x, y) {
    if (sides(x, y).every(v => v >= 0)) return [x, y];
    let best = null, bd = Infinity;
    V.forEach((a, i) => {
      const b = V[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
      const p = [a[0] + t * dx, a[1] + t * dy], d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  const depth = (x, y) => Math.max(...sides(x, y).map(v => 1 - v / Math.sin(2 * Math.PI / n)));
  return {V, weights, clampIn, depth};
}

/* Weight to factor: 0 is the minimum, 1/n (the centre) is 1, and 1 is the maximum. */
export const valueOf = (r, w, n) => w * n <= 1 ? mix(r.min, 1, w * n) : mix(1, r.max, (w * n - 1) / (n - 1));
/* Where a factor sits on its spoke: 0 the minimum (centre), .5 the shape's own place, 1 the maximum (corner). */
export const spokeOf = (r, v) => Math.max(0, Math.min(1, v <= 1 ? (r.min < 1 ? .5 * (v - r.min) / (1 - r.min) : .5) : (r.max > 1 ? .5 + .5 * (v - 1) / (r.max - 1) : .5)));
