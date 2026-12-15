import test from 'node:test';
import assert from 'node:assert/strict';
import {PATTERNS, mirrorAxis, sway} from '../../js/drift.js';
import {singularities, bothWays, makeTable} from '../../js/engine.js';
import {outline, isConvex} from '../../js/geometry.js';
import {mulberry32} from '../../js/font.js';

const far = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
const EVEN = [3, 4, 5, 8, 12].map(n => outline('regular', {n})).concat([outline('kite'), outline('trapezoid')]);
const TABLES = EVEN.concat([outline('random', {n: 6, random: mulberry32(4)})]);
const names = PATTERNS.map(([p]) => p);

for (const pattern of names) {
  const at = (rest, t, amount, hyperbolic = false) => sway(rest, t, amount, hyperbolic, pattern);
  test(`${pattern}: starts at rest, moves, and stays around its place`, () => {
    for (const rest of TABLES) {
      assert.ok(far(at(rest, 0, .5), rest) < 1e-12);
      const mean = rest.map(() => [0, 0]), N = 20000;
      let most = 0;
      for (let i = 0; i < N; i++) { const now = at(rest, 100 + i * .5, .3); most = Math.max(most, far(now, rest)); now.forEach((p, j) => { mean[j][0] += p[0] / N; mean[j][1] += p[1] / N; }); }
      assert.ok(most > .01, `moves only ${most}`);
      assert.ok(far(mean, rest) < .08 * most + 1e-3, `mean is off by ${far(mean, rest)} of ${most}`);
    }
  });
  test(`${pattern}: the table stays convex at full amount, and the motion is smooth`, () => {
    for (const rest of TABLES) {
      let last = at(rest, 0, 1);
      for (let t = 1 / 30; t < 200; t += 1 / 30) {
        const now = at(rest, t, 1);
        assert.ok(isConvex(now, 2e-4), `t = ${t}`);
        assert.ok(far(now, last) < .02, `jump of ${far(now, last)} at t = ${t}`);
        last = now;
      }
    }
  });
  test(`${pattern}: a hyperbolic table stays inside the disk`, () => {
    const rest = outline('regular', {n: 5}).map(p => p.map(c => c * .99));
    for (let t = 0; t < 200; t += .5) for (const p of at(rest, t, 1, true)) assert.ok(Math.hypot(...p) < .995);
  });
}

test('wave and squeeze repeat exactly', () => {
  for (const [pattern, T] of [['wave', 24], ['squeeze', 20]]) for (const rest of TABLES) {
    let half = 0;
    for (let t = 100; t < 130; t += 1.7) {
      assert.ok(far(sway(rest, t, .7, false, pattern), sway(rest, t + T, .7, false, pattern)) < 1e-9);
      half = Math.max(half, far(sway(rest, t, .7, false, pattern), sway(rest, t + T / 2, .7, false, pattern)));
    }
    assert.ok(half > .01, 'and not sooner');
  }
});

test('wave pushes each corner of a regular table out in turn', () => {
  const rest = outline('regular', {n: 7}), turn = [];
  for (let t = 48; t < 72; t += .05) { const r = sway(rest, t, 1, false, 'wave').map(p => Math.hypot(...p)), i = r.indexOf(Math.max(...r)); if (turn.at(-1) !== i) turn.push(i); }
  for (let i = 1; i < turn.length; i++) assert.equal(turn[i], (turn[i - 1] + 1) % 7);
  assert.ok(turn.length >= 7);
});

test('kaleidoscope keeps the mirror axis of a symmetric table, upright where it can be', () => {
  for (const rest of EVEN) {
    const m = mirrorAxis(rest), c = [0, 1].map(k => rest.reduce((s, p) => s + p[k], 0) / rest.length);
    assert.ok(m.off < 1e-9);
    if (rest !== EVEN[5]) assert.ok(Math.hypot(m.reflect([1, 0])[0] + 1, m.reflect([1, 0])[1]) < 1e-9, 'left matches right');
    for (let t = 0; t < 120; t += .7) {
      const now = sway(rest, t, 1, false, 'kaleidoscope');
      now.forEach((p, i) => { const q = now[m.pair(i)], r = m.reflect([q[0] - c[0], q[1] - c[1]]); assert.ok(Math.hypot(p[0] - c[0] - r[0], p[1] - c[1] - r[1]) < 1e-9); });
    }
  }
});

test('kaleidoscope: the web drawn in both directions has the mirror axis too, pens included', () => {
  // every point of the mirrored web must lie on a line of the web with the same pen
  const misses = (geometry, verts, {pts, start, pen}) => {
    const segs = [], flat = i => [pts[3 * i] / pts[3 * i + 2], pts[3 * i + 1] / pts[3 * i + 2]];
    for (let p = 0; p < pen.length; p++) for (let i = start[p] + 1; i < start[p + 1]; i++) segs.push([...flat(i - 1), ...flat(i), pen[p]]);
    let bad = 0, n = 0;
    for (let k = 0; k < segs.length; k += 7) {
      const [a, b, c, d, pen1] = segs[k], x = -(a + .37 * (c - a)), y = b + .37 * (d - b);
      if (Math.hypot(x, y) > 5) continue;
      n++;
      if (!segs.some(([a, b, c, d, pen2]) => { if (pen2 !== pen1) return false; const l = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)); return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y) < 1e-5; })) bad++;
    }
    assert.ok(n > 10);
    return bad / n;
  };
  for (const [geometry, r, o] of [['flat', 1, {iterations: 25}], ['flat', 1, {iterations: 25, pens: 3, split: 'side'}], ['hyperbolic', .5, {iterations: 12}]]) {
    const rest = outline('regular', {n: 5}).map(p => p.map(c => c * r)), verts = sway(rest, 37, 1, r < 1, 'kaleidoscope');
    const both = bothWays(geometry, verts, mirrorAxis(rest).shift, o);
    assert.equal(misses(geometry, verts, both.paths), 0);
    assert.ok(misses(geometry, verts, singularities(makeTable(geometry, verts), o).paths) > .2, 'one direction alone is not symmetric');
  }
});
