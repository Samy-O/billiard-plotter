import test from 'node:test';
import assert from 'node:assert/strict';
import {mirror, fillTable} from '../../js/fill.js';
import {outline, unit, dot} from '../../js/geometry.js';
import {sway} from '../../js/drift.js';
import {makeTable, singularities, tangent} from '../../js/engine.js';

const tables = [['flat', 1], ['hyperbolic', .55], ['spherical', .4]].flatMap(([g, r]) =>
  ['regular', 'kite', 'trapezoid'].map(s => [g + ' ' + s, makeTable(g, outline(s, {n: 5}).map(p => [p[0] * r, p[1] * r]))]));
const centre = t => [0, 1].map(k => t.v.reduce((s, p) => s + p[k], 0) / t.n);

for (const [name, t] of tables) {
  test(`${name}: the outline stays in place and the far end lands on the centre`, () => {
    const image = mirror(t), c = centre(t);
    t.v.forEach((a, i) => {
      const b = t.v[(i + 1) % t.n];
      for (const s of [0, .3, .5, 1]) {
        const x = a.map((v, k) => v + s * (b[k] - v)), y = image(x);
        assert.ok(Math.hypot(x[0] - y[0], x[1] - y[1]) < 1e-9);
      }
    });
    for (let i = 0; i < 24; i++) {
      const u = Math.cos(i), v = Math.sin(i), far = t.k === 1 ? [-c[0] + 1e-6 * u, -c[1] + 1e-6 * v, -1] : t.k ? [u * (1 - 1e-12), v * (1 - 1e-12), 1] : [1e6 * u, 1e6 * v, 1];
      const y = image(far);
      assert.ok(Math.hypot(y[0] - c[0], y[1] - c[1]) < 1e-4, `${y} is not at ${c}`);
    }
  });
  test(`${name}: the image does not depend on how the point is scaled`, () => {
    const image = mirror(t), x = [.9, .4, 1], a = image(x), b = image(x.map(v => v * .3));
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9);
  });
  test(`${name}: the web is kept, and all of its image is inside the table`, () => {
    const {paths} = singularities(t, {iterations: 12}), r = fillTable(t, paths), n = paths.pts.length;
    assert.deepEqual(r.pts.slice(0, n), paths.pts);
    assert.deepEqual(r.start.slice(0, paths.start.length), paths.start);
    assert.equal(r.start.length, r.pen.length + 1);
    assert.equal(r.start.at(-1) * 3, r.pts.length);
    assert.ok(r.pen.length > 1.5 * paths.pen.length);
    for (let i = n; i < r.pts.length; i += 3) {
      const p = [r.pts[i], r.pts[i + 1], r.pts[i + 2]];
      assert.ok(p.every(Number.isFinite));
      assert.equal(tangent(t, p.map((v, k) => k < 2 ? centre(t)[k] + (v - centre(t)[k]) * (1 - 1e-6) : v)), -1);
    }
  });
}

test('a lower density keeps the lines of the first steps, and the symmetry', () => {
  const t = makeTable('flat', outline('regular', {n: 5})), {paths, aged} = singularities(t, {iterations: 40, aged: true, pens: 3}), n = paths.pen.length;
  const total = r => { let l = 0; for (let p = n; p < r.pen.length; p++) for (let i = r.start[p] + 1; i < r.start[p + 1]; i++) l += Math.hypot(r.pts[3 * i] - r.pts[3 * i - 3], r.pts[3 * i + 1] - r.pts[3 * i - 2]); return l; };
  const all = total(fillTable(t, paths)), got = [.8, .5, .2, .02].map(d => fillTable(t, paths, d, aged));
  got.forEach((r, i) => {
    assert.equal(r.start.at(-1) * 3, r.pts.length);
    assert.ok(r.pen.length > n && (r.pen.length - n) % 5 === 0 && r.pen.every(p => p < 3));
    assert.ok(i === 0 || total(r) <= total(got[i - 1]));
    assert.ok(Math.abs(total(r) / all - [.8, .5, .2, .02][i]) < .15, `${total(r) / all}`);
  });
});

test('cut up by age, the web has the same ink', () => {
  for (const [g, o] of [['flat', {iterations: 20}], ['spherical', {iterations: 10}], ['flat', {iterations: 10, map: 'length'}]]) {
    const t = makeTable(g, outline('regular', {n: 5}).map(p => p.map(c => c * (g === 'flat' ? 1 : .4)))), {paths, aged} = singularities(t, {...o, aged: true});
    const ink = ({pts, start, pen}) => { let l = 0; for (let p = 0; p < pen.length; p++) for (let i = start[p] + 1; i < start[p + 1]; i++) { const a = unit([...pts.slice(3 * i - 3, 3 * i)]), b = unit([...pts.slice(3 * i, 3 * i + 3)]); l += Math.acos(Math.min(1, dot(a, b))); } return l; };
    assert.ok(Math.abs(ink(paths) - ink(aged)) < 1e-3 * ink(paths));
    assert.ok(new Set(aged.pen).size > 5);
    const only = singularities(t, {...o, aged: 'only', pens: 3}).paths;
    assert.ok(Math.abs(ink(paths) - ink(only)) < 1e-3 * ink(paths) && only.pen.every(p => p < 3));
  }
});

/* Share of the ink of a that b does not have near by, counting how solid both are. */
function popped(a, b, from, near = .012) {
  const points = r => { const out = []; for (let p = from(r); p < r.pen.length; p++) for (let i = r.start[p] + 1; i < r.start[p + 1]; i++) { const [x, y, , u, v] = r.pts.slice(3 * i - 3, 3 * i + 3), l = Math.hypot(u - x, v - y), m = Math.ceil(l / .006); for (let j = 0; j < m; j++) out.push([x + (j + .5) / m * (u - x), y + (j + .5) / m * (v - y), l / m, r.fade ? r.fade[p] / 255 : 1]); } return out; };
  const cell = (x, y) => Math.floor(x / near) + ',' + Math.floor(y / near), grid = new Map();
  for (const [x, y, , s] of points(b)) for (const dx of [-near, 0, near]) for (const dy of [-near, 0, near]) { const k = cell(x + dx, y + dy); grid.set(k, Math.max(grid.get(k) || 0, s)); }
  let miss = 0, all = 0;
  for (const [x, y, l, s] of points(a)) { all += l * s; miss += l * Math.max(0, s - (grid.get(cell(x, y)) || 0)); }
  return miss / all;
}
test('no line blinks inside a moving table', () => {
  const rest = outline('regular', {n: 5});
  for (const [t0, density] of [[0, .15], [40, .5], [40, .15]]) {
    const moving = {}, count = new Map();
    let last = null;
    for (let f = 0; f < 30; f++) {
      const t = makeTable('flat', sway(rest, t0 + f / 30, .2)), w = singularities(t, {iterations: 40, aged: true}), r = fillTable(t, w.paths, density, w.aged, moving);
      count.set(r, w.paths.pen.length);
      if (last) for (const [a, b] of [[last, r], [r, last]]) { const p = popped(a, b, r => count.get(r)); assert.ok(p < .04, `${(100 * p).toFixed(1)} % at frame ${f}, density ${density}`); }
      last = r;
    }
  }
});

test('the length map is filled too', () => {
  const t = makeTable('flat', outline('regular', {n: 4})), {paths} = singularities(t, {map: 'length', iterations: 10});
  assert.ok(fillTable(t, paths).pen.length > paths.pen.length);
});
