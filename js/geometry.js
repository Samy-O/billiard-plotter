// The three geometries, seen through one formula. Pure, no DOM.
//
// A point is a 3-vector (x, y, z), defined up to a positive factor:
//   flat        (x, y, 1)
//   hyperbolic  (x, y, 1) with (x, y) in the Klein disk, where geodesics are straight lines
//   spherical   a direction in space; the table sits around (0, 0, 1)
// In all three a geodesic is a plane through the origin, so cutting one by another is linear algebra, and the
// reflection through a point v is  x -> 2 B(x,v)/B(v,v) v - x  with  B(a,b) = k (ax bx + ay by) + az bz,
// where k is the sign of the curvature.

export const CURVATURE = {flat: 0, hyperbolic: -1, spherical: 1};
export const PROJECTIONS = {
  flat: [['plane', 'Plane']],
  hyperbolic: [['poincare', 'Poincaré disk'], ['klein', 'Klein disk']],
  spherical: [['stereo', 'Stereographic'], ['ortho', 'Globe, from above']],
};

export const bilinear = (k, a, b) => k * (a[0] * b[0] + a[1] * b[1]) + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------- Tables ---------- */
/* Radius, in the (x, y, 1) chart, of a circle of intrinsic radius r. */
export const chartRadius = (geometry, r) => geometry === 'hyperbolic' ? Math.tanh(r) : geometry === 'spherical' ? Math.tan(r) : 1;

/* Unit-size outlines, counter-clockwise, as [x, y]. */
export function outline(shape, {n = 5, kiteA = .236, random = Math.random} = {}) {
  if (shape === 'kite') return [[0, 1], [-1, 0], [0, -1], [kiteA, 0]];
  if (shape === 'trapezoid') { const h = Math.sqrt(3) / 4; return [[-1, -h], [1, -h], [.5, h], [-.5, h]]; }
  const out = [];
  if (shape === 'random') {   // corners on a circle: always convex
    const gaps = Array.from({length: n}, () => .35 + random()), total = gaps.reduce((a, b) => a + b, 0);
    let a = random() * 2 * Math.PI;
    for (const g of gaps) { out.push([Math.cos(a), Math.sin(a)]); a += g / total * 2 * Math.PI; }
    return out;
  }
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n - Math.PI / 2 - Math.PI / n; out.push([Math.cos(a), Math.sin(a)]); }
  return out;
}

/* Strictly convex and counter-clockwise? Holds for the curved tables too: lines stay lines in the chart. */
export function isConvex(pts, eps = 1e-3) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], lx = b[0] - a[0], ly = b[1] - a[1], l = Math.hypot(lx, ly);
    if (l < eps) return false;
    for (let j = 0; j < n; j++) {
      if (j === i || j === (i + 1) % n) continue;
      if ((lx * (pts[j][1] - a[1]) - ly * (pts[j][0] - a[0])) / l < eps) return false;
    }
  }
  return true;
}

/* Regular n-gons, m around each corner, tile the sphere, the plane or the hyperbolic plane.
   tilings: the m that work in this geometry. tilingRadius: the intrinsic radius that n-gon must have. */
export function tilings(geometry, n, maxM = 12) {
  const out = [];
  for (let m = 3; m <= maxM; m++) {
    const s = 1 / n + 1 / m - .5, g = Math.abs(s) < 1e-12 ? 'flat' : s > 0 ? 'spherical' : 'hyperbolic';
    if (g === geometry) out.push(m);
  }
  return out;
}
export function tilingRadius(geometry, n, m) {
  const c = 1 / (Math.tan(Math.PI / n) * Math.tan(Math.PI / m));
  return geometry === 'hyperbolic' ? Math.acosh(c) : geometry === 'spherical' ? Math.acos(c) : 1;
}

/* ---------- Projections onto the drawing plane ---------- */
export function project(proj, x, y, z) {
  let d = z;
  if (proj === 'poincare') d = z + Math.sqrt(Math.max(0, z * z - x * x - y * y));
  else if (proj === 'stereo') d = Math.max(Math.hypot(x, y, z) + z, 1e-9);
  else if (proj === 'ortho') d = Math.hypot(x, y, z);
  return [x / d, y / d];
}
/* Back from the drawing plane to a 3-vector; null outside the disk. */
export function unproject(proj, x, y) {
  const r2 = x * x + y * y;
  if (proj === 'plane') return [x, y, 1];
  if (proj === 'stereo') return [2 * x, 2 * y, 1 - r2];
  if (r2 >= .9999) return null;
  if (proj === 'klein') return [x, y, 1];
  if (proj === 'poincare') return [2 * x / (1 + r2), 2 * y / (1 + r2), 1];
  return [x, y, Math.sqrt(1 - r2)];
}
export const hasDisk = proj => proj === 'poincare' || proj === 'klein' || proj === 'ortho';
export const isCurved = proj => proj === 'poincare' || proj === 'stereo' || proj === 'ortho';
