// Outer billiards on a polygon: the map, its orbits, and the lines where it breaks (singularities). Pure, no DOM.
//
// From a point x outside the table, look at the table: the corner at one edge of your view is the tangent corner.
//   area map    reflect x through that corner
//   length map  slide along that sight line, to the point given by the circle tangent to both sight lines (flat only)
// The map jumps where the tangent corner changes: on the rays that extend the sides. Pulling those rays back through
// the map again and again gives every line where the 2nd, 3rd, ... step jumps: the web drawn here.
import {CURVATURE, bilinear, cross, dot, unit} from './geometry.js';

const EPS = 1e-9;

/* verts: corners as [x, y] in the chart, counter-clockwise and convex. */
export function makeTable(geometry, verts) {
  const n = verts.length, k = CURVATURE[geometry], v = verts.map(p => [p[0], p[1], 1]);
  const L = v.map((a, i) => unit(cross(a, v[(i + 1) % n])));   // L[i] . x > 0 on the table's side of side i
  return {geometry, k, n, v, L, vv: v.map(a => bilinear(k, a, a))};
}
/* Tangent corner of x: the one the map turns around, or with `back` the one for the inverse map. -1 inside the table. */
export function tangent(t, x, back = false) {
  const s = back ? -1 : 1;
  for (let i = 0; i < t.n; i++) if (s * dot(t.L[(i + t.n - 1) % t.n], x) > 0 && s * dot(t.L[i], x) <= 0) return i;
  return -1;
}
function reflect(t, i, x, lambda) {
  const v = t.v[i], c = (1 + lambda) * bilinear(t.k, x, v) / t.vv[i];
  return [c * v[0] - lambda * x[0], c * v[1] - lambda * x[1], c * v[2] - lambda * x[2]];
}
/* Length map, flat geometry, with the tangent corner o already known. The circle touches the line x-o at o. From the
   image p', the tangent to that circle and the tangent to the table are one line, through another corner w; equal
   tangent lengths give p' in closed form for each w, and the farthest candidate is the one that leaves the whole table on one side. */
function lengthStep(t, x, o, back) {
  const si = tangent(t, x, !back);
  if (si < 0 || si === o) return null;
  const px = x[0], py = x[1], O = t.v[o], S = t.v[si];
  let rx = O[0] - px, ry = O[1] - py, sx = px - S[0], sy = py - S[1];
  const d = Math.hypot(rx, ry), e = Math.hypot(sx, sy);
  if (d < 1e-12 || e < 1e-12) return null;
  rx /= d; ry /= d; sx /= e; sy /= e;
  const lam = d / (1 + rx * sx + ry * sy), cx = px + lam * (rx + sx) - O[0], cy = py + lam * (ry + sy) - O[1];   // centre, from o
  let best = 0;
  for (let i = 0; i < t.n; i++) {
    if (i === o) continue;
    const wx = t.v[i][0] - O[0], wy = t.v[i][1] - O[1], num = -2 * (wx * cx + wy * cy);
    if (num < 1e-13) continue;
    const u = num / (2 * (Math.sqrt(num + wx * wx + wy * wy) - wx * rx - wy * ry));
    if (u > best) best = u;
  }
  return best > 0 ? [O[0] + best * rx, O[1] + best * ry, 1] : null;
}
/* One step of the map: {x, corner}, or null where it is not defined. */
export function step(t, map, x, {lambda = 1, back = false} = {}) {
  const i = tangent(t, x, back);
  if (i < 0) return null;
  const y = map === 'length' ? lengthStep(t, x, i, back) : reflect(t, i, x, lambda);
  return y && {x: y, corner: i};
}

/* pts: the start and its images; corners: the corner used by each step; periodic: the period, 0 if not seen to close. */
export function orbit(t, map, x0, steps, lambda = 1) {
  const pts = [x0], corners = [], b = unit(x0);
  let x = x0, periodic = 0;
  for (let i = 0; i < steps; i++) {
    const s = step(t, map, x, {lambda});
    if (!s) break;
    x = t.k === 1 ? unit(s.x) : [s.x[0] / s.x[2], s.x[1] / s.x[2], 1];
    pts.push(x); corners.push(s.corner);
    const a = unit(x);
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-9) { periodic = i + 1; break; }
  }
  return {pts, corners, periodic};
}

/* ---------- Singularities ---------- */
/* The rays where the map jumps: each side, extended beyond its second corner. */
function firstRays(t, far) {
  return t.v.map((a, i) => {
    const b = t.v[(i + 1) % t.n];
    if (t.k === 1) return [b, [-a[0], -a[1], -a[2]]];                 // as far as the mirror table on the other side
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    let s = far;
    if (t.k === -1) { const h = b[0] * ux + b[1] * uy; s = -h + Math.sqrt(h * h + 1 - b[0] * b[0] - b[1] * b[1]); }   // the edge of the disk
    return [b, [b[0] + s * ux, b[1] + s * uy, 1]];
  });
}
/* The part of segment p-q where the inverse map uses corner i, as [t0, t1], or null. A segment lying exactly on a
   border belongs to one side only. */
function clipTo(t, i, p, q) {
  const A = t.L[(i + t.n - 1) % t.n], B = t.L[i];
  let t0 = 0, t1 = 1;
  for (let h = 0; h < 2; h++) {
    const N = h ? B : A, s = h ? 1 : -1, a = s * dot(N, p), b = s * dot(N, q);
    if (Math.abs(a) < EPS && Math.abs(b) < EPS) { if (h) continue; return null; }
    if (a <= 0 && b <= 0) return null;
    if (a < 0) t0 = Math.max(t0, a / (a - b)); else if (b < 0) t1 = Math.min(t1, a / (a - b));
  }
  return t1 - t0 > 1e-11 ? [t0, t1] : null;
}
const lerp = (p, q, s) => [p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1]), p[2] + s * (q[2] - p[2])];
function nearest(p, q) {   // distance from the origin to a flat segment
  const dx = q[0] - p[0], dy = q[1] - p[1], l2 = dx * dx + dy * dy, s = l2 ? Math.max(0, Math.min(1, -(p[0] * dx + p[1] * dy) / l2)) : 0;
  return Math.hypot(p[0] + s * dx, p[1] + s * dy);
}
function tooShort(t, p, q) {
  if (t.k === 0) return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5;
  const pp = bilinear(t.k, p, p), qq = bilinear(t.k, q, q), pq = bilinear(t.k, p, q);
  return Math.abs(pq * pq - pp * qq) < 1e-9 * Math.abs(pp * qq);      // sin^2 or sinh^2 of the length
}

/* Returns {paths, done, segments, reason}. paths: {pts: Float64Array of 3-vectors, start: Uint32Array, the index of each
   path's first point plus one final end, pen: Uint8Array}; the points of a path are joined by geodesics.
   done: generations finished; fewer than asked when the segment limit or the time budget (ms) stops the run, with the
   reason 'limit' or 'time'. reach: radius that the flat web must cover. aged: also return the web cut up by age, as
   `aged`: paths whose pen is 4 * the step they come from + their pen. Where steps overlap, the earliest counts.
   aged 'only': saves time, `paths` is then that web too, in more pieces than needed but with the same lines.
   merge: false saves most of the time: pieces that lie on one line stay apart, also where they overlap. Good enough to
   look at for a moment, not to plot. */
export function singularities(t, {map = 'area', iterations = 50, reach = 8, lambda = 1, pens = 1, split = 'age', limit = 400000, budget = 8000, aged = false, merge = true} = {}) {
  if (map === 'length' && t.k) throw new Error('The length map is only available in flat geometry');
  const t0 = performance.now(), late = () => performance.now() - t0 > budget;
  const far = lambda < 1 ? Math.max(200, 4 * reach) : 2.5 * reach + 2, prune = t.k === 0 && lambda === 1 ? far : Infinity;
  const penOf = (gen, side) => pens < 2 ? 0 : split === 'side' ? side % pens : split === 'alternate' ? gen % pens
    : Math.min(pens - 1, Math.floor(pens * Math.sqrt(gen / (iterations + 1))));
  if (map === 'length') return lengthWeb(t, {iterations, far, penOf, limit, late, aged});

  const seg = [], meta = [], ages = [];                               // 6 numbers per segment, its pen, and 4 * step + pen
  let front = firstRays(t, far).map(([p, q], side) => ({p, q, side})), done = 0, reason = '';
  outer: for (let gen = 0; ; gen++) {
    for (const {p, q, side} of front) { seg.push(p[0], p[1], p[2], q[0], q[1], q[2]); meta.push(penOf(gen, side)); if (aged) ages.push(4 * gen + penOf(gen, side)); }
    done = gen;
    if (gen >= iterations || !front.length) { done = iterations; break; }
    const next = [];
    for (let j = 0; j < front.length; j++) {
      if ((j & 1023) === 1023 && late()) { reason = 'time'; break outer; }
      const s = front[j];
      for (let i = 0; i < t.n; i++) {
        const c = clipTo(t, i, s.p, s.q);
        if (!c) continue;
        let p = reflect(t, i, c[0] > 0 ? lerp(s.p, s.q, c[0]) : s.p, lambda), q = reflect(t, i, c[1] < 1 ? lerp(s.p, s.q, c[1]) : s.q, lambda);
        if (t.k === -1) { p = [p[0] / p[2], p[1] / p[2], 1]; q = [q[0] / q[2], q[1] / q[2], 1]; }
        else if (t.k === 1) { p = unit(p); q = unit(q); }
        if (tooShort(t, p, q) || (prune < Infinity && nearest(p, q) > prune)) continue;
        next.push({p, q, side: s.side});
      }
    }
    if (meta.length + next.length > limit) { reason = 'limit'; break; }
    if (late()) { reason = 'time'; break; }
    front = next;
  }
  const join = merge ? mergeLines : pieces, old = aged && join(seg, ages, t.k === 1);
  return {paths: aged === 'only' ? plain(old) : join(seg, meta, t.k === 1), ...(aged && {aged: old}), done, segments: meta.length, reason};
}

/* The pieces as they are, in the form that mergeLines returns. On the sphere, a long arc is cut: its ends alone do not say
   well enough where it runs. */
function pieces(seg, meta, sphere) {
  if (!sphere) return {pts: Float64Array.from(seg), start: Uint32Array.from({length: meta.length + 1}, (_, i) => 2 * i), pen: Uint16Array.from(meta)};
  const pts = [], start = [0];
  for (let s = 0; s < seg.length; s += 6) {
    const p = unit([seg[s], seg[s + 1], seg[s + 2]]), q = unit([seg[s + 3], seg[s + 4], seg[s + 5]]);
    pts.push(...p);
    if (dot(p, q) < 0) pts.push(...unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]));
    pts.push(...q); start.push(pts.length / 3);
  }
  return {pts: Float64Array.from(pts), start: Uint32Array.from(start), pen: Uint16Array.from(meta)};
}
const plain = aged => ({...aged, pen: aged.pen.map(c => c % 4)});   // a web by age, with just the pens

/* The web of the map and that of its inverse, which goes round the table the other way, in one. Each is the mirror image
   of the other on the mirrored table, so a table with a mirror axis gets a web with the same axis: one direction alone
   does not. shift: corner i is paired with corner shift - i (see mirrorAxis in drift.js); the pens are paired the same way. */
export function bothWays(geometry, verts, shift, options) {
  const n = verts.length, half = {...options, limit: (options.limit || 400000) / 2, budget: (options.budget || 8000) / 2};
  const a = singularities(makeTable(geometry, verts), half);
  const b = singularities(makeTable(geometry, verts.map((_, i) => { const [x, y] = verts[(shift - i + n) % n]; return [-x, y]; })), half);
  for (const p of new Set([b.paths.pts, b.aged?.pts])) if (p) for (let i = 0; i < p.length; i += 3) p[i] *= -1;
  const all = {done: Math.min(a.done, b.done), segments: a.segments + b.segments, reason: a.done <= b.done ? a.reason || b.reason : b.reason};
  const join = key => {
    const p = a[key], q = b[key], m = p.pts.length;
    if (options.map === 'length' || options.merge === false) {
      const pts = new Float64Array(m + q.pts.length);
      pts.set(p.pts); pts.set(q.pts, m);
      return {pts, start: Uint32Array.from([...p.start, ...q.start.slice(1).map(s => s + m / 3)]), pen: Uint16Array.from([...p.pen, ...q.pen])};
    }
    const seg = [], meta = [];                                        // many lines are in both: merge again
    for (const {pts, start, pen} of [p, q]) for (let i = 0; i < pen.length; i++) for (let j = start[i] + 1; j < start[i + 1]; j++) {
      for (let k = 3 * j - 3; k < 3 * j + 3; k++) seg.push(pts[k]);
      meta.push(pen[i]);
    }
    return mergeLines(seg, meta, geometry === 'spherical');
  };
  const old = options.aged && join('aged');
  return {...all, paths: options.aged === 'only' ? plain(old) : join('paths'), ...(options.aged && {aged: old})};
}

/* The length map bends lines, so each generation is a set of polylines, refined where the map bends them. */
function lengthWeb(t, {iterations, far, penOf, limit, late, aged}) {
  const pts = [], start = [0], pen = [], ages = [];
  let front = firstRays(t, far).map((xy, side) => ({xy, side})), done = 0, reason = '';
  outer: for (let gen = 0; ; gen++) {
    for (const l of front) { for (const p of l.xy) pts.push(p[0], p[1], 1); start.push(pts.length / 3); pen.push(penOf(gen, l.side)); ages.push(4 * gen + penOf(gen, l.side)); }
    done = gen;
    if (gen >= iterations || !front.length) { done = iterations; break; }
    const next = [];
    let made = 0;
    for (const line of front) {
      if (late()) { reason = 'time'; break outer; }
      let open = null, openCorner = -1;
      const close = () => {
        if (open && open.length > 1) {
          let len = 0, near = Infinity;
          for (let i = 1; i < open.length; i++) { len += Math.hypot(open[i][0] - open[i - 1][0], open[i][1] - open[i - 1][1]); near = Math.min(near, nearest(open[i - 1], open[i])); }
          if (len > 1e-3 && near < far) { const xy = thin(open, 2e-4); next.push({xy, side: line.side}); made += xy.length; }
        }
        open = null;
      };
      for (let j = 1; j < line.xy.length; j++) {
        const p = line.xy[j - 1], q = line.xy[j], parts = [];
        for (let i = 0; i < t.n; i++) { const c = clipTo(t, i, p, q); if (c) parts.push([c[0], c[1], i]); }
        parts.sort((a, b) => a[0] - b[0]);
        if (!parts.length) close();
        for (const [a, b, i] of parts) {
          const f = s => lengthStep(t, lerp(p, q, s), i, true), near = (s, d) => f(s + d * 1e-9) || f(s + d * 1e-6);   // just inside: the map jumps on the border
          const fa = near(a, 1), fb = near(b, -1);
          if (i !== openCorner || a > 1e-9) close();
          openCorner = i;
          if (!fa || !fb) { close(); continue; }
          if (!open) open = [fa];
          refine(f, a, fa, b, fb, open, 0);
          if (b < 1 - 1e-9) close();
        }
      }
      close();
    }
    if (pts.length / 3 + made > limit) { reason = 'limit'; break; }
    front = next;
  }
  const paths = {pts: Float64Array.from(pts), start: Uint32Array.from(start), pen: Uint8Array.from(pen)};
  return {paths, ...(aged && {aged: {...paths, pen: Uint16Array.from(ages)}}), done, segments: pts.length / 3 - pen.length, reason};
}
function refine(f, a, fa, b, fb, out, depth) {
  const m = (a + b) / 2, fm = depth < 10 ? f(m) : null;
  if (fm) {
    const bend = Math.hypot(fm[0] - (fa[0] + fb[0]) / 2, fm[1] - (fa[1] + fb[1]) / 2), span = Math.hypot(fa[0] - fb[0], fa[1] - fb[1]);
    if (bend > 4e-4 || (depth < 3 && span > .5)) { refine(f, a, fa, m, fm, out, depth + 1); refine(f, m, fm, b, fb, out, depth + 1); return; }
  }
  out.push(fb);
}
function thin(p, tol) {   // drop points that lie on the line between their neighbours
  const out = [p[0]];
  let anchor = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[anchor], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let keep = i - anchor > 40;
    for (let j = anchor + 1; j <= i && !keep; j++) keep = Math.abs(dx * (p[j][1] - a[1]) - dy * (p[j][0] - a[0])) / l > tol;
    if (keep) { out.push(p[i]); anchor = i; }
  }
  out.push(p[p.length - 1]);
  return out;
}

/* ---------- Merge ---------- */
/* Pieces of the web often lie along the same line, end to end or on top of each other. Group them by line, then cut
   each line into stretches, so that every stretch is drawn once (by the lowest pen that wants it), as long as possible. */
export function mergeLines(seg, meta, sphere) {
  const Q = 1e6, lines = new Map(), list = [], key = (a, b, c) => a + ',' + b + ',' + c;
  const find = N => {   // rounding may put one line's normal in a neighbouring cell: look there too when close to the border
    const c = N.map(v => v * Q), r = c.map(Math.round), alt = c.map((v, i) => { const f = v - r[i]; return f > .4 ? r[i] + 1 : f < -.4 ? r[i] - 1 : r[i]; });
    for (let m = 0; m < 8; m++) {
      if ((m & 1 && alt[0] === r[0]) || (m & 2 && alt[1] === r[1]) || (m & 4 && alt[2] === r[2])) continue;
      const hit = lines.get(key(m & 1 ? alt[0] : r[0], m & 2 ? alt[1] : r[1], m & 4 ? alt[2] : r[2]));
      if (hit) return hit;
    }
    return null;
  };
  for (let s = 0; s < meta.length; s++) {
    const p = [seg[6 * s], seg[6 * s + 1], seg[6 * s + 2]], q = [seg[6 * s + 3], seg[6 * s + 4], seg[6 * s + 5]];
    let N = unit(cross(p, q));
    if (N[2] < 0) N = N.map(v => -v);
    let line = find(N) || (N[2] < 2e-6 && find(N.map(v => -v)));
    if (!line) {   // u and w: a basis of the line's plane, with u level and w upwards
      const h = Math.hypot(N[0], N[1]), u = h > 1e-9 ? [N[1] / h, -N[0] / h, 0] : [1, 0, 0];
      let w = cross(N, u);
      if (w[2] < 0) w = w.map(v => -v);
      line = {u, w, iv: []};
      lines.set(key(...N.map(v => Math.round(v * Q))), line); list.push(line);
    }
    let a = Math.atan2(dot(p, line.w), dot(p, line.u)), b = Math.atan2(dot(q, line.w), dot(q, line.u));
    if (a > b) [a, b] = [b, a];
    if (sphere && b - a > Math.PI) line.iv.push([b, Math.PI, meta[s]], [-Math.PI, a, meta[s]]);
    else line.iv.push([a, b, meta[s]]);
  }
  const pts = [], start = [0], pen = [], TOL = 1e-7, MAXARC = sphere ? Math.PI / 2 : Math.PI, open = [];
  const add = (l, a, b, c) => {
    const m = Math.max(1, Math.ceil((b - a) / MAXARC));
    for (let i = 0; i <= m; i++) { const x = a + (b - a) * i / m, cs = Math.cos(x), sn = Math.sin(x); pts.push(cs * l.u[0] + sn * l.w[0], cs * l.u[1] + sn * l.w[1], cs * l.u[2] + sn * l.w[2]); }
    start.push(pts.length / 3); pen.push(c);
  };
  for (const l of list) {
    const ev = [];
    for (const [a, b, c] of l.iv) ev.push([a, 1, c], [b, -1, c]);
    ev.sort((x, y) => Math.abs(x[0] - y[0]) < TOL ? y[1] - x[1] : x[0] - y[0]);   // open before closing, to bridge rounding gaps
    open.length = 0;
    let cur = -1, from = 0;
    for (const [x, d, c] of ev) {
      if (d > 0) open.push(c); else { const i = open.indexOf(c); open[i] = open[open.length - 1]; open.pop(); }
      let top = -1;
      for (const v of open) if (top < 0 || v < top) top = v;
      if (top === cur) continue;
      if (cur >= 0 && x - from > 2 * TOL) add(l, from, x, cur);
      from = x; cur = top;
    }
  }
  return {pts: Float64Array.from(pts), start: Uint32Array.from(start), pen: Uint16Array.from(pen)};
}
