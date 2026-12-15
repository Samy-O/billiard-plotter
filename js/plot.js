// From paths in a geometry to pen strokes on a page: projection, clipping, clean-up and stroke order. Pure, no DOM.
import {project, isCurved} from './geometry.js';

/* view: {x, y, s, ox, oy, w, h}: the model point (x, y) lands on (ox, oy), with s output units per model unit, y up.
   Calls emit([x, y, x, y, ...], pen) for each polyline near the w by h output area. tol: distance from the true curve. */
export function flatten(paths, proj, view, tol, emit) {
  const {pts, start, pen} = paths, curved = isCurved(proj), {x: cx, y: cy, s, ox, oy, w, h} = view, globe = proj === 'ortho';
  const put = V => { const P = project(proj, V[0], V[1], V[2]); return [ox + (P[0] - cx) * s, oy - (P[1] - cy) * s]; };
  const misses = (a, b, pad) => Math.max(a[0], b[0]) < -pad || Math.min(a[0], b[0]) > w + pad || Math.max(a[1], b[1]) < -pad || Math.min(a[1], b[1]) > h + pad;
  let line = null, p = 0;
  const flush = () => { if (line) emit(line, pen[p]); line = null; };
  const push = (a, b) => { if (misses(a, b, 2)) { flush(); return; } if (!line) line = [a[0], a[1]]; line.push(b[0], b[1]); };
  const curve = (A, a, B, b, depth) => {
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], m = put(M);
    const bend = Math.hypot(m[0] - (a[0] + b[0]) / 2, m[1] - (a[1] + b[1]) / 2);
    if (depth < 14 && bend > tol && !misses(a, b, 2 * bend + 1)) { curve(A, a, M, m, depth + 1); curve(M, m, B, b, depth + 1); } else push(a, b);
  };
  for (p = 0; p < pen.length; p++) {
    for (let i = start[p] + 1; i < start[p + 1]; i++) {
      let A = [pts[3 * i - 3], pts[3 * i - 2], pts[3 * i - 1]], B = [pts[3 * i], pts[3 * i + 1], pts[3 * i + 2]];
      if (globe) {   // keep the visible half of the sphere
        if (A[2] < 0 && B[2] < 0) { flush(); continue; }
        if (A[2] < 0 || B[2] < 0) {
          const f = A[2] / (A[2] - B[2]), C = [A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1]), 0];
          if (A[2] < 0) { flush(); A = C; } else B = C;
        }
      }
      if (curved) curve(A, put(A), B, put(B), 0); else push(put(A), put(B));
    }
    flush();
  }
}

/* frame: {type: 'rect', x0, y0, x1, y1} or {type: 'circle', cx, cy, r}. Returns the parts of the polyline inside it. */
export function clipLine(xy, frame) {
  const out = [];
  let cur = null;
  for (let i = 2; i < xy.length; i += 2) {
    const ax = xy[i - 2], ay = xy[i - 1], dx = xy[i] - ax, dy = xy[i + 1] - ay;
    if (!dx && !dy) continue;
    let t0 = 0, t1 = 1;
    if (frame.type === 'circle') {
      const fx = ax - frame.cx, fy = ay - frame.cy, a = dx * dx + dy * dy, b = fx * dx + fy * dy, D = b * b - a * (fx * fx + fy * fy - frame.r * frame.r);
      if (D <= 0) { cur = null; continue; }
      t0 = Math.max(0, (-b - Math.sqrt(D)) / a); t1 = Math.min(1, (-b + Math.sqrt(D)) / a);
    } else {
      for (const [d, lo, hi, o] of [[dx, frame.x0, frame.x1, ax], [dy, frame.y0, frame.y1, ay]]) {
        if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) t1 = -1; continue; }
        const u = (lo - o) / d, v = (hi - o) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
    }
    if (t1 <= t0) { cur = null; continue; }
    if (!cur || t0 > 0) { cur = [ax + t0 * dx, ay + t0 * dy]; out.push(cur); }
    cur.push(ax + t1 * dx, ay + t1 * dy);
    if (t1 < 1) cur = null;
  }
  return out;
}

export function lineLength(xy) { let l = 0; for (let i = 2; i < xy.length; i += 2) l += Math.hypot(xy[i] - xy[i - 2], xy[i + 1] - xy[i - 1]); return l; }

/* Drops strokes that would only go over ink already on the page: in a fractal, thousands of lines end up closer
   together than the pen is wide. Longer strokes are laid down first. strokes: [{xy, pen}]. */
export function dropHidden(strokes, W, H, pen, share = .92) {
  const c = pen / 2, gw = Math.ceil(W / c) + 2, gh = Math.ceil(H / c) + 2, ink = new Uint8Array(gw * gh), kept = [];
  const order = strokes.map(s => [lineLength(s.xy), s]).sort((a, b) => b[0] - a[0]);
  for (const [, s] of order) {
    const cells = [];
    let hit = 0;
    for (let i = 2; i < s.xy.length; i += 2) {
      const ax = s.xy[i - 2], ay = s.xy[i - 1], dx = s.xy[i] - ax, dy = s.xy[i + 1] - ay, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / c));
      for (let j = 0; j < m; j++) {
        const x = Math.floor((ax + dx * (j + .5) / m) / c), y = Math.floor((ay + dy * (j + .5) / m) / c);
        if (x < 1 || y < 1 || x >= gw - 1 || y >= gh - 1) continue;
        const k = y * gw + x;
        if (ink[k]) hit++;
        cells.push(k);
      }
    }
    if (cells.length && hit >= share * cells.length) continue;
    kept.push(s);
    for (const k of cells) ink[k] = ink[k - 1] = ink[k + 1] = ink[k - gw] = ink[k + gw] = 1;
  }
  return kept;
}

/* Greedy stroke order: from the end of each stroke go to the nearest unused end, drawing that stroke backwards if
   needed. Ends closer than `join` are drawn without lifting the pen. */
export function orderStrokes(lines, join = .05) {
  const n = lines.length, used = new Uint8Array(n), out = [];
  let left = n, built = 0, x = 0, y = 0, cur = null, grid, cell, gw, gh, x0, y0;
  const build = () => {
    const ends = [];
    let x1 = -Infinity, y1 = -Infinity;
    x0 = y0 = Infinity; built = left; grid = new Map();
    for (let i = 0; i < n; i++) if (!used[i]) {
      const l = lines[i], m = l.length;
      ends.push([2 * i, l[0], l[1]], [2 * i + 1, l[m - 2], l[m - 1]]);
    }
    for (const [, a, b] of ends) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); }
    cell = Math.max(Math.sqrt((x1 - x0) * (y1 - y0) / ends.length) * 1.5, Math.max(x1 - x0, y1 - y0) / 2000, 1e-3);
    gw = Math.floor((x1 - x0) / cell) + 1; gh = Math.floor((y1 - y0) / cell) + 1;
    for (const e of ends) { const k = Math.floor((e[2] - y0) / cell) * gw + Math.floor((e[1] - x0) / cell), g = grid.get(k); if (g) g.push(e); else grid.set(k, [e]); }
  };
  while (left) {
    if (!grid || left < built / 4) build();
    const gx = Math.max(0, Math.min(gw - 1, Math.floor((x - x0) / cell))), gy = Math.max(0, Math.min(gh - 1, Math.floor((y - y0) / cell)));
    let best = Infinity, id = -1;
    const look = k => {
      const g = grid.get(k);
      if (!g) return;
      for (let q = g.length - 1; q >= 0; q--) {
        const e = g[q];
        if (used[e[0] >> 1]) { g[q] = g[g.length - 1]; g.pop(); continue; }
        const d = (e[1] - x) ** 2 + (e[2] - y) ** 2;
        if (d < best) { best = d; id = e[0]; }
      }
    };
    for (let r = 0; r <= Math.max(gw, gh) && (id < 0 || ((r - 1) * cell) ** 2 < best); r++) {
      for (let j = Math.max(0, gy - r); j <= Math.min(gh - 1, gy + r); j++) {
        if (j === gy - r || j === gy + r) for (let i = Math.max(0, gx - r); i <= Math.min(gw - 1, gx + r); i++) look(j * gw + i);
        else { if (gx - r >= 0) look(j * gw + gx - r); if (gx + r < gw) look(j * gw + gx + r); }
      }
    }
    let l = lines[id >> 1];
    if (id & 1) { const r = []; for (let i = l.length - 2; i >= 0; i -= 2) r.push(l[i], l[i + 1]); l = r; }
    used[id >> 1] = 1; left--;
    if (cur && best <= join * join) for (let i = 2; i < l.length; i++) cur.push(l[i]);
    else { cur = Array.from(l); out.push(cur); }
    x = l[l.length - 2]; y = l[l.length - 1];
  }
  return out;
}

/* The whole chain for one page, in mm. Returns {pens: [[xy, ...], ...], hidden, short}: the strokes of each pen in
   drawing order, and how many strokes were left out because they were under other ink or shorter than minStroke. */
export function plotWeb(paths, proj, {view, frame, W, H, pen, minStroke, hide, pens}) {
  let strokes = [], short = 0;
  flatten(paths, proj, view, .03, (xy, p) => { for (const l of clipLine(xy, frame)) strokes.push({xy: l, pen: p}); });
  const before = strokes.length;
  if (hide) strokes = dropHidden(strokes, W, H, pen);
  const hidden = before - strokes.length, by = Array.from({length: pens}, () => []);
  for (const s of strokes) by[s.pen].push(s.xy);
  const long = l => lineLength(l) >= minStroke || (short++, false);
  return {pens: by.map(list => orderStrokes(orderStrokes(list, Math.min(.05, pen / 4)).filter(long), Math.min(.05, pen / 4))), hidden, short};
}
