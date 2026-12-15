// Fills the table with a mirror image of the web around it. Pure, no DOM.
//
// Every point outside moves along its line to the table's centre. Its depth g is 0 at the centre and 1 on the outline,
// so the outline stays where it is, and what is farthest away lands on the centre:
//   flat        g -> 1 / g, with infinity at the centre
//   hyperbolic  the edge of the disk at the centre
//   spherical   the point opposite the centre at the centre
// Lines that meet the outline go on inside from the same point.
import {cross, dot} from './geometry.js';

const T0 = Math.tan(Math.PI / 8) ** 2;

/* Returns the function that takes a 3-vector outside the table to its image [x, y, 1] inside. */
export function mirror(t) {
  const cx = t.v.reduce((s, p) => s + p[0], 0) / t.n, cy = t.v.reduce((s, p) => s + p[1], 0) / t.n;
  const side = t.L.map(l => { const d = dot(l, [cx, cy, 1]); return [l[0] / d, l[1] / d, l[2] / d]; });
  return V => {
    const x = t.k === 1 ? V : [V[0] / V[2], V[1] / V[2], 1];           // a point is only defined up to a factor
    let e = -Infinity;                                                 // e / z is the depth g
    for (const l of side) e = Math.max(e, x[2] - dot(l, x));
    const dx = x[0] - x[2] * cx, dy = x[1] - x[2] * cy;
    let f;                                                             // the image is the centre + f (dx, dy)
    if (t.k === 1) {
      const h = T0 * (Math.hypot(e, x[2]) + x[2]) / Math.max(e, 1e-12);   // inversion of tan(angle / 2)
      f = 2 * h / (1 - h * h) / Math.max(e, 1e-12);
    } else if (t.k === -1) {
      const d2 = dx * dx + dy * dy, cd = cx * dx + cy * dy, g = e;
      const far = (Math.sqrt(cd * cd + d2 * (1 - cx * cx - cy * cy)) - cd) / d2;   // 1 on the edge of the disk
      f = Math.sqrt(Math.max(0, (far - 1) * g / (far * g - 1))) / g;
    } else f = 1 / (e * e);
    return [cx + f * dx, cy + f * dy, 1];
  };
}

/* paths: the web. Returns the web and its image together, each line with the same pen as its image.
   density: the share of the image's ink to keep. The shortest lines go first: the fine detail and the crowd at the centre. */
export function fillTable(t, paths, density = 1) {
  const image = mirror(t), {pts, start, pen} = paths;
  const cx = t.v.reduce((s, p) => s + p[0], 0) / t.n, cy = t.v.reduce((s, p) => s + p[1], 0) / t.n;
  const walls = t.v.map(v => cross([cx, cy, 1], v)), size = Math.max(...t.v.map(v => Math.hypot(v[0] - cx, v[1] - cy)));
  const tol = 1e-4 * size, out = [], ends = [], pens = [], lens = [];
  const bend = (A, a, B, b, depth) => {
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], m = depth < 14 ? image(M) : null;
    if (m) {
      const off = Math.hypot(m[0] - (a[0] + b[0]) / 2, m[1] - (a[1] + b[1]) / 2), span = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (off > tol || (depth < 2 && span > .05 * size)) { bend(A, a, M, m, depth + 1); bend(M, m, B, b, depth + 1); return; }
    }
    out.push(b[0], b[1], 1);
  };
  for (let p = 0; p < pen.length; p++) {
    const from = out.length;
    let len = 0;
    for (let i = start[p] + 1; i < start[p + 1]; i++) {
      const A = [pts[3 * i - 3], pts[3 * i - 2], pts[3 * i - 1]], B = [pts[3 * i], pts[3 * i + 1], pts[3 * i + 2]], cuts = [0, 1];
      for (const w of walls) { const a = dot(w, A), b = dot(w, B); if (a * b < 0) cuts.push(a / (a - b)); }   // the image has a corner there
      cuts.sort((a, b) => a - b);
      let P = A, q = image(A);
      if (out.length === from) out.push(q[0], q[1], 1);
      for (const s of cuts) {
        if (!s) continue;
        const Q = s === 1 ? B : [A[0] + s * (B[0] - A[0]), A[1] + s * (B[1] - A[1]), A[2] + s * (B[2] - A[2])], r = image(Q), k = out.length;
        bend(P, q, Q, r, 0);
        for (let j = k; j < out.length; j += 3) len += Math.hypot(out[j] - out[j - 3], out[j + 1] - out[j - 2]);
        P = Q; q = r;
      }
    }
    if (len < 5 * tol) { out.length = from; continue; }                // too small to see
    ends.push(out.length); pens.push(pen[p]); lens.push(len);
  }
  const least = density < 1 ? cutoff(lens, density) : 0, keep = lens.map(l => l >= least);
  let kept = 0;
  ends.forEach((e, i) => { if (keep[i]) kept += e - (ends[i - 1] || 0); });
  const all = new Float64Array(pts.length + kept), starts = [...start], allPens = [...pen];
  let at = pts.length;
  all.set(pts);
  ends.forEach((e, i) => {
    if (!keep[i]) return;
    for (let j = ends[i - 1] || 0; j < e; j++) all[at++] = out[j];
    starts.push(at / 3); allPens.push(pens[i]);
  });
  return {pts: all, start: Uint32Array.from(starts), pen: Uint8Array.from(allPens)};
}
/* The length from which lines stay, so that they hold this share of the ink. Lines of equal length stay or go
   together, which keeps the symmetry of the table. */
function cutoff(lens, density) {
  const order = [...lens].sort((a, b) => b - a), ink = density * order.reduce((a, b) => a + b, 0);
  let sum = 0;
  for (const l of order) { sum += l; if (sum >= ink) return l * (1 - 1e-3); }
  return 0;
}
