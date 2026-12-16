import test from 'node:test';
import assert from 'node:assert/strict';
import {bothWays, makeTable, mergeLines, singularities} from '../../js/engine.js';
import {chartRadius, outline} from '../../js/geometry.js';

const corners = (geometry, n, size) => { const r = chartRadius(geometry, size); return outline('regular', {n}).map(([x, y], i) => [x * r * (1 + .02 * i), y * r]); };
/* Total length (angle seen from the origin) of the lines of each pen, after merging what is on one line */
const inked = (paths, sphere) => {
  const seg = [], meta = [];
  for (let i = 0; i < paths.pen.length; i++) for (let j = paths.start[i] + 1; j < paths.start[i + 1]; j++) { seg.push(...paths.pts.slice(3 * j - 3, 3 * j + 3)); meta.push(paths.pen[i]); }
  const m = mergeLines(seg, meta, sphere), sum = {};
  for (let i = 0; i < m.pen.length; i++) for (let j = m.start[i] + 1; j < m.start[i + 1]; j++) {
    const [a, b] = [j - 1, j].map(k => m.pts.slice(3 * k, 3 * k + 3)), d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b);
    sum[m.pen[i]] = (sum[m.pen[i]] || 0) + Math.acos(Math.max(-1, Math.min(1, d)));
  }
  return sum;
};
const close = (a, b, what) => { assert.deepEqual(Object.keys(a), Object.keys(b), what); for (const k in a) assert.ok(Math.abs(a[k] - b[k]) < 1e-3 * (1 + b[k]), `${what}, pen ${k}: ${a[k]} and ${b[k]}`); };

test('without the merge, the web covers the same lines with the same pens', () => {
  for (const [geometry, n, size, iterations] of [['flat', 5, .8, 30], ['flat', 7, .8, 20], ['hyperbolic', 5, .84, 12], ['spherical', 5, .8, 25], ['spherical', 3, .5, 25]]) {
    const v = corners(geometry, n, size), t = makeTable(geometry, v), sphere = geometry === 'spherical', o = {iterations, pens: 3, aged: true}, name = `${geometry} ${n}`;
    const a = singularities(t, o), b = singularities(t, {...o, merge: false});
    assert.equal(b.paths.pen.length, b.segments, name);
    close(inked(b.paths, sphere), inked(a.paths, sphere), name);
    close(inked(b.aged, sphere), inked(a.aged, sphere), name + ' by age');
    const c = bothWays(geometry, v, 0, o), d = bothWays(geometry, v, 0, {...o, merge: false});
    close(inked(d.paths, sphere), inked(c.paths, sphere), name + ' both ways');
    if (sphere) for (let i = 0; i < b.paths.pen.length; i++) for (let j = b.paths.start[i] + 1; j < b.paths.start[i + 1]; j++) {
      const [p, q] = [j - 1, j].map(k => b.paths.pts.slice(3 * k, 3 * k + 3));
      assert.ok(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] > -1e-6, 'no arc over a quarter turn');
    }
  }
});
