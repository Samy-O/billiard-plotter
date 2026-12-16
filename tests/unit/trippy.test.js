import test from 'node:test';
import assert from 'node:assert/strict';
import {PALETTES, colorAt, rings, clearOf, isLight} from '../../js/trippy.js';
import {hexRgb} from '../../js/color.js';

const gap = (a, b) => Math.max(...hexRgb(a).map((v, i) => Math.abs(v - hexRgb(b)[i])));
/* WCAG contrast ratio */
const light = c => hexRgb(c).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

for (const key of Object.keys(PALETTES)) {
  test(`${key}: the colours run in a loop without a jump, and stand out from dark and light backgrounds`, () => {
    for (const bg of ['#12100f', '#fbf7ef']) for (let u = 0; u < 1; u += .005) {
      assert.ok(gap(colorAt(key, u, bg), colorAt(key, u + .005, bg)) < 12);
      assert.ok(gap(colorAt(key, u, bg), colorAt(key, u - 3, bg)) <= 1);
      assert.ok(contrast(colorAt(key, u, bg), bg) > (bg === '#12100f' ? 4 : 2), `${bg} ${u}: ${contrast(colorAt(key, u, bg), bg)}`);
    }
  });
}

test('rings flow outwards, go with the zoom, and repeat after 12 seconds', () => {
  const o = {R: 900, unit: 90, t: 3, bg: '#000000'}, at = (list, r) => list.reduce((a, b) => Math.abs(b[0] - r) < Math.abs(a[0] - r) ? b : a)[1];
  const s = rings('rainbow', o);
  assert.ok(s.every(([x], i) => x > 0 && x <= 1 && (!i || x > s[i - 1][0])) && s.at(-1)[0] === 1);
  assert.deepEqual(rings('rainbow', {...o, t: 15}).map(([, c]) => c).filter((c, i) => gap(c, s[i][1]) > 1), []);
  assert.deepEqual(rings('rainbow', {...o, R: 1800, unit: 180}), s);
  const step = 400 ** (1 / 96), later = 12 * Math.log(step) / Math.log(4.5);   // the time to go from one stop to the next
  rings('rainbow', {...o, t: 3 + later}).slice(1).forEach(([, c], i) => assert.ok(gap(c, s[i][1]) <= 1));
  assert.ok(gap(at(s, .5), at(rings('rainbow', {...o, shift: .5}), .5)) > 30);
});

test('the colours over the controls leave every background as it is', () => {
  for (const key of Object.keys(PALETTES)) for (const bg of ['#12100f', '#000000', '#1b1f3a', '#808080', '#fbf7ef', '#ffffff']) {
    const blend = isLight(bg) ? Math.max : Math.min, b = hexRgb(bg);
    for (const [, c] of rings(key, {R: 900, unit: 80, t: 3, bg})) assert.deepEqual(hexRgb(clearOf(c, bg)).map((x, i) => blend(x, b[i])), b, `${key} on ${bg}`);
  }
});
