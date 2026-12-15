import test from 'node:test';
import assert from 'node:assert/strict';
import {sway} from '../../js/drift.js';
import {outline, isConvex} from '../../js/geometry.js';

const far = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
const TABLES = [3, 5, 8, 12].map(n => outline('regular', {n})).concat([outline('kite'), outline('trapezoid')]);

test('starts at rest, moves, and comes back near its place', () => {
  for (const rest of TABLES) {
    assert.ok(far(sway(rest, 0, .5), rest) < 1e-12);
    assert.ok(far(sway(rest, 20, .5), rest) > 1e-3);
    const mean = rest.map(() => [0, 0]), N = 20000;
    for (let i = 0; i < N; i++) sway(rest, 100 + i * .5, .3).forEach((p, j) => { mean[j][0] += p[0] / N; mean[j][1] += p[1] / N; });
    assert.ok(far(mean, rest) < 5e-3, `mean is off by ${far(mean, rest)}`);
  }
});

test('the table stays convex at full amount, and the motion is smooth', () => {
  for (const rest of TABLES) {
    let last = sway(rest, 0, 1);
    for (let t = 1 / 30; t < 300; t += 1 / 30) {
      const now = sway(rest, t, 1);
      assert.ok(isConvex(now, 5e-4), `t = ${t}`);
      assert.ok(far(now, last) < .02, `jump of ${far(now, last)} at t = ${t}`);
      last = now;
    }
  }
});

test('a hyperbolic table stays inside the disk', () => {
  const rest = outline('regular', {n: 5}).map(p => p.map(c => c * .99));
  for (let t = 0; t < 200; t += .5) for (const p of sway(rest, t, 1, true)) assert.ok(Math.hypot(...p) < .995);
});
