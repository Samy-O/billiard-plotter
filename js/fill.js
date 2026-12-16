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
   density: the share of the image's ink to keep, below 1 only with `aged`, the same web by age (see engine.js). The lines
   of the first steps stay. The age of a line does not change when the table moves, unlike its length: pieces on one line
   join and part all the time. So nothing blinks in a moving table.
   moving: an object to keep from frame to frame while the table moves. The last steps kept are then faint, more so the
   later, instead of there or not, and the limit follows slowly when the amount of ink jumps. The result then has `fade`, one number per line, 0 to 255 (solid). */
export function fillTable(t, paths, density = 1, aged = null, moving = null) {
  const thin = density < 1 && aged, from = image(t, thin ? aged : paths), n = from.pen.length;
  const solid = thin ? bySteps(from, density, moving) : from.lens.map(() => 255), starts = [...paths.start], pens = [...paths.pen], fade = pens.map(() => 255);
  let size = paths.pts.length;
  for (let i = 0; i < n; i++) if (solid[i]) size += from.ends[i] - (from.ends[i - 1] || 0);
  const all = new Float64Array(size);
  let at = paths.pts.length;
  all.set(paths.pts);
  for (let i = 0; i < n; i++) if (solid[i]) {
    for (let j = from.ends[i - 1] || 0; j < from.ends[i]; j++) all[at++] = from.out[j];
    starts.push(at / 3); pens.push(thin ? from.pen[i] % 4 : from.pen[i]); fade.push(solid[i]);
  }
  return {pts: all, start: Uint32Array.from(starts), pen: Uint8Array.from(pens), ...(thin && moving && {fade: Uint8Array.from(fade)})};
}
/* How solid each line is. Whole steps stay, up to the one where the share of the ink is reached. Moving: over a few steps
   around that one, down from 255 to 0. */
function bySteps({pen, lens}, density, moving) {
  const ink = [];
  let total = 0;
  for (let i = 0; i < pen.length; i++) { const g = pen[i] >> 2; ink[g] = (ink[g] || 0) + lens[i]; total += lens[i]; }
  let last = 0, sum = 0;                                               // a step, with a fraction
  for (; last < ink.length && sum + (ink[last] || 0) < density * total; last++) sum += ink[last] || 0;
  const part = last < ink.length ? (density * total - sum) / ink[last] : 0;
  if (!moving) return Array.from(pen, c => (c >> 2) <= Math.max(0, part < .5 ? last - 1 : last) ? 255 : 0);
  const goal = last + part, mid = moving.step = moving.step === undefined ? goal : moving.step + (goal - moving.step) * .04, half = Math.min(2, mid);
  return Array.from(pen, c => { const u = Math.max(0, Math.min(1, (mid + half - (c >> 2)) / (2 * half || 1))); return Math.round(255 * u * u * (3 - 2 * u)); });
}
/* The image of a web inside the table: {out: numbers of 3-vectors, ends: where each line ends in it, pen, lens}. */
function image(t, paths) {
  const inside = mirror(t), {pts, start, pen} = paths;
  const cx = t.v.reduce((s, p) => s + p[0], 0) / t.n, cy = t.v.reduce((s, p) => s + p[1], 0) / t.n;
  const walls = t.v.map(v => cross([cx, cy, 1], v)), size = Math.max(...t.v.map(v => Math.hypot(v[0] - cx, v[1] - cy)));
  const tol = 1e-4 * size, out = [], ends = [], pens = [], lens = [];
  const bend = (A, a, B, b, depth) => {
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], m = depth < 14 ? inside(M) : null;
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
      let P = A, q = inside(A);
      if (out.length === from) out.push(q[0], q[1], 1);
      for (const s of cuts) {
        if (!s) continue;
        const Q = s === 1 ? B : [A[0] + s * (B[0] - A[0]), A[1] + s * (B[1] - A[1]), A[2] + s * (B[2] - A[2])], r = inside(Q), k = out.length;
        bend(P, q, Q, r, 0);
        for (let j = k; j < out.length; j += 3) len += Math.hypot(out[j] - out[j - 3], out[j + 1] - out[j - 2]);
        P = Q; q = r;
      }
    }
    if (len < 5 * tol) { out.length = from; continue; }                // too small to see
    ends.push(out.length); pens.push(pen[p]); lens.push(len);
  }
  return {out, ends, pen: pens, lens};
}
