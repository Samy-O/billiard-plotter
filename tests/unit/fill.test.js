import test from 'node:test';
import assert from 'node:assert/strict';
import {mirror, fillTable} from '../../js/fill.js';
import {outline} from '../../js/geometry.js';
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

test('a lower density keeps the longest lines, and the symmetry', () => {
  const t = makeTable('flat', outline('regular', {n: 5})), {paths} = singularities(t, {iterations: 40});
  const n = paths.pen.length, lengths = r => Array.from(r.pen.slice(n), (_, p) => {
    let l = 0;
    for (let i = r.start[n + p] + 1; i < r.start[n + p + 1]; i++) l += Math.hypot(r.pts[3 * i] - r.pts[3 * i - 3], r.pts[3 * i + 1] - r.pts[3 * i - 2]);
    return l;
  });
  const sum = l => l.reduce((a, b) => a + b, 0), all = lengths(fillTable(t, paths));
  let before = Infinity;
  for (const d of [.8, .5, .2, .02]) {
    const r = fillTable(t, paths, d), some = lengths(r), gone = [...all].sort((a, b) => b - a).slice(some.length);
    assert.ok(some.length < before && some.length >= 5); before = some.length;
    assert.equal(some.length % 5, 0);
    assert.ok(sum(some) >= d * sum(all) - 1e-9);
    assert.ok(Math.min(...some) >= gone[0] - 1e-9);
    assert.equal(r.start.at(-1) * 3, r.pts.length);
  }
});

test('the length map is filled too', () => {
  const t = makeTable('flat', outline('regular', {n: 4})), {paths} = singularities(t, {map: 'length', iterations: 10});
  assert.ok(fillTable(t, paths).pen.length > paths.pen.length);
});
