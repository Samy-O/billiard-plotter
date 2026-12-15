import test from 'node:test';
import assert from 'node:assert/strict';
import {METHODS, confine, ranges, polygon, heading, displace, locate, valueOf, spokeOf, scaled, validTable, moveOne, moveAll} from '../../js/corners.js';
import {outline, chartRadius} from '../../js/geometry.js';
import {mulberry32} from '../../js/font.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const bases = [];
for (let n = 3; n <= 12; n++) for (const [g, r] of [['flat', 1], ['hyperbolic', .6], ['hyperbolic', 1.5], ['spherical', .5]]) bases.push([`${g} ${n} ${r}`, g, outline('regular', {n}).map(p => p.map(c => c * chartRadius(g, r)))]);
for (const s of ['kite', 'trapezoid']) bases.push([s, 'flat', outline(s)]);

test('polygon weights: 1 at the corner, equal at the centre, and they give the point back', () => {
  for (let n = 3; n <= 12; n++) {
    const p = polygon(n, .4);
    p.V.forEach((v, i) => p.weights(...v).forEach((w, j) => near(w, i === j ? 1 : 0, 1e-6)));
    p.weights(0, 0).forEach(w => near(w, 1 / n));
    const q = [.2, -.31], w = p.weights(...q);
    for (const k of [0, 1]) near(w.reduce((s, x, i) => s + x * p.V[i][k], 0), q[k]);
    near(polygon(n).weights(...polygon(n).clampIn(5, 1)).reduce((a, b) => a + b, 0), 1);
  }
});

test('weight and spoke run from the minimum, through 1, to the maximum', () => {
  const r = {min: .5, max: 1.8};
  assert.deepEqual([.5, 1, 1.8].map(v => spokeOf(r, v)), [0, .5, 1]);
  assert.deepEqual([0, 1 / 5, 1].map(w => valueOf(r, w, 5)), [.5, 1, 1.8]);
});

test('every table the polygon gives is valid, and every corner has room both ways', () => {
  for (const [method] of METHODS) for (const [name, g, base] of bases) {
    const n = base.length, r = ranges(g, base, method), p = polygon(n, heading(base)), random = mulberry32(n);
    r.forEach(({min, max}) => assert.ok(min < .985 && max > 1.004, `${method} ${name}: ${min} to ${max}`));
    for (let k = 0; k < 1500; k++) {
      const f = displace(method, p, r, ...p.clampIn(2 * random() - 1, 2 * random() - 1));
      assert.ok(validTable(g, scaled(base, f)), `${method} ${name}: ${f}`);
    }
  }
});

test('what each method does when the top of a hexagon is pushed', () => {
  const base = outline('regular', {n: 6}).map(([x, y]) => [-y, x]), p = polygon(6, heading(base)), r = base.map(() => ({min: .5, max: 1.5, rest: 1}));   // corners at 90, 270 and +-30 degrees
  const run = m => { const f = displace(m, p, r, 0, 1), by = {}; base.forEach(([, y], i) => { by[y > .9 ? 'top' : y > 0 ? 'upper' : y > -.9 ? 'lower' : 'bottom'] = f[i]; }); return by; };
  const push = run('push'), prop = run('proportional'), mirror = run('mirror');
  for (const f of [push, prop, mirror]) near(f.top, 1.5, 1e-6);
  for (const k of ['upper', 'lower', 'bottom']) near(push[k], .5, 1e-6);
  near(prop.upper, 1.375); near(prop.lower, 1.125); near(prop.bottom, 1);
  near(mirror.bottom, 1.5); near(mirror.upper, .75); near(mirror.lower, .75);
  for (const [m] of METHODS) displace(m, p, r, 0, 0).forEach(v => near(v, 1));
});

test('symbiotic keeps the shape, and scales the distances the corners have now', () => {
  for (const [name, g, base] of bases) {
    const f = moveAll(g, base, base.map((_, i) => 1 - .05 * (i % 3))), p = polygon(base.length, heading(base)), r = ranges(g, base, 'symbiotic', f);
    for (const y of [-1, -.6, -.2, 0, .3, .8, 1]) {
      const pos = confine('symbiotic', p, .4, y), got = displace('symbiotic', p, r, ...pos), share = got.map((v, i) => v / f[i]);
      share.forEach(s => near(s, share[0]));
      if (y) assert.ok((share[0] - 1) * y > 0, `${name} ${y}: ${share[0]}`); else near(share[0], 1);
      assert.ok(validTable(g, scaled(base, got)), name);
      const back = locate('symbiotic', p, r, got);
      near(back.pos[0], 0); near(back.pos[1], pos[1], 1e-6); assert.ok(back.off < 1e-9);
    }
  }
});

test('a table stretched to its limit can still shrink', () => {
  for (const [name, g, base] of bases) for (const v of [.1, 3]) {
    const f = moveOne(g, base, base.map(() => 1), 1, v), r = ranges(g, base, 'symbiotic', f);
    assert.ok(r[0].min < .42 * f[0], `${name}: ${r[0].min}`);
    const small = r.map(q => q.min);
    moveAll(g, base, small).forEach((v, i) => near(v, small[i], 1e-12));   // nothing holds it back
  }
});

test('the point is found back from the distances', () => {
  const base = outline('regular', {n: 5}), p = polygon(5, heading(base)), random = mulberry32(3);
  for (const [m] of METHODS) {
    const r = ranges('flat', base, m);
    for (let k = 0; k < 40; k++) {
      const f = displace(m, p, r, ...p.clampIn(2 * random() - 1, 2 * random() - 1)), got = locate(m, p, r, f);
      assert.ok(got.off < .01, `${m}: ${got.off}`);
      displace(m, p, r, ...got.pos).forEach((v, i) => near(v, f[i], .02));
    }
    assert.ok(locate(m, p, r, [1.5, 1, .6, 1.5, 1]).off > .02);
  }
});

test('a move that would break the table stops on the way', () => {
  const base = outline('regular', {n: 8}), one = base.map(() => 1);
  const f = moveOne('flat', base, one, 2, .1);
  assert.ok(validTable('flat', scaled(base, f)) && f[2] > .7 && f[2] < .72);
  assert.deepEqual(f.filter((_, i) => i !== 2), one.slice(1));
  assert.ok(validTable('flat', scaled(base, moveAll('flat', base, one.map((_, i) => i % 2 ? .4 : 2)))));
  assert.equal(moveOne('flat', base, one, 2, 1.1)[2], 1.1);
});
