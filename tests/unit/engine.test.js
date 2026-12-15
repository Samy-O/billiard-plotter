import test from 'node:test';
import assert from 'node:assert/strict';
import {outline, chartRadius, isConvex, tilings, tilingRadius, unproject, project, unit, cross, dot} from '../../js/geometry.js';
import {makeTable, step, orbit, singularities} from '../../js/engine.js';
import {mulberry32} from '../../js/font.js';

const scaled = (g, verts, r = 1) => makeTable(g, verts.map(p => p.map(c => c * chartRadius(g, r))));
const regular = (g, n, r) => scaled(g, outline('regular', {n}), r);
const gap = (a, b) => { a = unit(a); b = unit(b); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
function randomPoint(g, rnd) {
  if (g === 'flat') return [10 * rnd() - 5, 10 * rnd() - 5, 1];
  if (g === 'hyperbolic') { const a = rnd() * 6.283, r = .97 * Math.sqrt(rnd()); return [r * Math.cos(a), r * Math.sin(a), 1]; }
  for (;;) { const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; if (Math.hypot(...v) < 1) return unit(v); }
}

test('the inverse map undoes the map, in every geometry', () => {
  const rnd = mulberry32(1);
  for (const [g, map, r] of [['flat', 'area', 1], ['hyperbolic', 'area', .8], ['spherical', 'area', .6], ['flat', 'length', 1]]) {
    for (const verts of [outline('regular', {n: 5}), outline('kite'), outline('random', {n: 6, random: mulberry32(4)})]) {
      const t = scaled(g, verts, r);
      let tested = 0;
      for (let i = 0; i < 400; i++) {
        const x = randomPoint(g, rnd), y = step(t, map, x);
        if (!y) continue;
        const z = step(t, map, y.x, {back: true});
        assert.ok(z, `${g} ${map}: the image must be in the domain of the inverse`);
        assert.ok(gap(z.x, x) < 1e-6, `${g} ${map}: ${z.x} is not ${x}`);
        tested++;
      }
      assert.ok(tested > 100, `${g} ${map}: ${tested}`);
    }
  }
});

test('on a near-circular table both flat maps keep the distance to the centre', () => {
  const t = regular('flat', 720);
  for (const map of ['area', 'length']) {
    const o = orbit(t, map, [2.3, .1, 1], 300);
    assert.ok(o.pts.length > 100);
    for (const p of o.pts) assert.ok(Math.abs(Math.hypot(p[0], p[1]) - Math.hypot(2.3, .1)) < .02, map);
  }
});

/* Brute force, knowing nothing of the web: which corners do the next n steps use? */
function corners(t, map, x, n) {
  const c = [];
  for (let i = 0; i < n; i++) { const s = step(t, map, x); if (!s) return c.join() + '!'; c.push(s.corner); x = s.x; }
  return c.join();
}
const CASES = [['flat', 'area', 5, 1], ['flat', 'area', 4, 1], ['flat', 'area', 6, 1], ['flat', 'area', 7, 1], ['flat', 'length', 5, 1], ['flat', 'length', 3, 1], ['hyperbolic', 'area', 5, .7], ['spherical', 'area', 5, .5]];
for (const [g, map, n, r] of CASES) {
  const K = 8, t = regular(g, n, r), {paths, done} = singularities(t, {map, iterations: K - 1, reach: 8}), {pts, start, pen} = paths;
  const at = j => [pts[3 * j], pts[3 * j + 1], pts[3 * j + 2]], rim = g === 'flat' ? 8 : .95;
  const outside = m => g !== 'spherical' && Math.hypot(m[0] / m[2], m[1] / m[2]) > rim;

  test(`every line drawn is one where orbits part: ${g}, ${map} map, n = ${n}`, () => {
    assert.equal(done, K - 1);
    const rnd = mulberry32(3);
    let checked = 0, bad = 0;
    for (let i = 0; i < 600; i++) {
      const p = Math.floor(rnd() * pen.length), j = start[p] + Math.floor(rnd() * (start[p + 1] - start[p] - 1)), f = .05 + .9 * rnd(), A = at(j), B = at(j + 1);
      if (gap(A, B) < 1e-3) continue;
      const m = unit(A.map((v, k) => v * (1 - f) + B[k] * f)), N = unit(cross(A, B));
      if (outside(m)) continue;
      const e = map === 'length' ? 1e-3 : 1e-6, side = s => { const x = m.map((c, k) => c + s * e * N[k]); return g === 'spherical' ? x : [x[0] / x[2], x[1] / x[2], 1]; };
      checked++;
      if (corners(t, map, side(1), K) === corners(t, map, side(-1), K)) bad++;
    }
    assert.ok(checked > 60, `checked ${checked}`);
    assert.ok(bad <= (map === 'length' ? checked * .02 : 0), `${bad} of ${checked} lines separate nothing`);
  });

  test(`every place where orbits part has a line: ${g}, ${map} map, n = ${n}`, () => {
    const rnd = mulberry32(5), arcs = [];
    for (let p = 0; p < pen.length; p++) for (let j = start[p]; j < start[p + 1] - 1; j++) { const a = unit(at(j)), b = unit(at(j + 1)), c = cross(a, b); if (Math.hypot(...c) > 1e-9) arcs.push([a, b, unit(c)]); }
    let changes = 0, missed = 0;
    for (let i = 0; i < 200000 && changes < 150; i++) {
      const x = randomPoint(g, rnd), y = [x[0] + 4e-3 * (rnd() - .5), x[1] + 4e-3 * (rnd() - .5), x[2]], cx = corners(t, map, x, K), cy = corners(t, map, y, K);
      if (cx === cy || cx.includes('!') || cy.includes('!')) continue;
      changes++;
      const ux = unit(x);
      const near = arcs.some(([a, b, N]) => {
        if (Math.abs(dot(ux, N)) > .006) return false;
        const d = b.map((v, k) => v - a[k]), l2 = dot(d, d), along = dot(ux.map((v, k) => v - a[k]), d) / l2, slack = .01 / Math.sqrt(l2);
        return along > -slack && along < 1 + slack;
      });
      if (!near) missed++;
    }
    assert.ok(changes > 40, `changes ${changes}`);
    assert.equal(missed, 0, `${missed} of ${changes} changes have no line`);
  });
}

test('merging leaves no overlap: the square table gives long, few lines', () => {
  const {paths, segments} = singularities(regular('flat', 4), {iterations: 60, reach: 8});
  assert.ok(segments > 1000 && paths.pen.length < segments / 3, `${segments} pieces, ${paths.pen.length} strokes`);
});

test('tilings: which ones exist, and a finite web on the sphere', () => {
  assert.deepEqual(tilings('spherical', 3), [3, 4, 5]);
  assert.deepEqual(tilings('flat', 4), [4]);
  assert.ok(tilings('hyperbolic', 5).includes(4));
  const t = regular('spherical', 3, tilingRadius('spherical', 3, 4));
  assert.equal(singularities(t, {iterations: 20}).paths.pen.length, singularities(t, {iterations: 40}).paths.pen.length);
});

test('limits stop a run and say so', () => {
  const r = singularities(regular('hyperbolic', 7, 1), {iterations: 200, limit: 5000});
  assert.equal(r.reason, 'limit');
  assert.ok(r.done < 200 && r.segments <= 5000);
});

test('every pen gets lines, whatever the split', () => {
  for (const split of ['age', 'alternate', 'side']) {
    const {paths} = singularities(regular('flat', 5), {iterations: 30, pens: 3, split});
    assert.deepEqual([...new Set(paths.pen)].sort(), [0, 1, 2], split);
  }
});

test('projections invert, and convexity is checked', () => {
  for (const p of ['plane', 'poincare', 'klein', 'stereo', 'ortho']) { const o = project(p, ...unproject(p, .3, -.4)); assert.ok(Math.hypot(o[0] - .3, o[1] + .4) < 1e-12, p); }
  assert.ok(isConvex(outline('kite')));
  assert.ok(isConvex(outline('trapezoid')));
  assert.ok(!isConvex([[0, 0], [1, 0], [.2, .2], [0, 1]]));   // a dent
  assert.ok(!isConvex([[0, 0], [0, 1], [1, 0]]));             // clockwise
});
