import test from 'node:test';
import assert from 'node:assert/strict';
import {clipLine, dropHidden, orderStrokes, lineLength, plotWeb} from '../../js/plot.js';
import {outline} from '../../js/geometry.js';
import {makeTable, singularities} from '../../js/engine.js';

test('clipping to a rectangle and a circle', () => {
  const rect = {type: 'rect', x0: 0, y0: 0, x1: 10, y1: 10}, circle = {type: 'circle', cx: 0, cy: 0, r: 5};
  assert.deepEqual(clipLine([-5, 5, 15, 5], rect), [[0, 5, 10, 5]]);
  assert.equal(clipLine([2, 2, 2, 20, 8, 20, 8, 2], rect).length, 2);
  assert.deepEqual(clipLine([-9, 0, 9, 0], circle), [[-5, 0, 5, 0]]);
  assert.equal(clipLine([-9, 6, 9, 6], circle).length, 0);
});

test('a stroke on top of another is dropped, a crossing one is kept', () => {
  const s = xy => ({xy, pen: 0});
  assert.equal(dropHidden([s([1, 5, 20, 5]), s([2, 5.05, 12, 5.05]), s([10, 1, 10, 15])], 30, 30, .3).length, 2);
});

test('ordering keeps the ink, joins touching ends and shortens the travel', () => {
  const lines = [];
  for (let i = 0; i < 400; i++) { const x = i * 73 % 101, y = i * 37 % 97; lines.push([x, y, x + .5, y]); }
  const out = orderStrokes(lines), ink = l => l.reduce((a, b) => a + lineLength(b), 0);
  const travel = l => l.slice(1).reduce((a, b, i) => a + Math.hypot(b[0] - l[i].at(-2), b[1] - l[i].at(-1)), 0);
  assert.equal(out.length, 400);
  assert.ok(Math.abs(ink(lines) - ink(out)) < 1e-6);
  assert.ok(travel(out) < travel(lines) / 4);
  assert.equal(orderStrokes([[0, 0, 1, 0], [2, 0, 1, 0], [2, 0, 2, 1]]).length, 1);
});

test('a page of the pentagon web stays inside its frame', () => {
  const {paths} = singularities(makeTable('flat', outline('regular', {n: 5})), {iterations: 60});
  const r = plotWeb(paths, 'plane', {view: {x: 0, y: 0, s: 20, ox: 105, oy: 148, w: 210, h: 297}, frame: {type: 'circle', cx: 105, cy: 148, r: 90}, W: 210, H: 297, pen: .3, minStroke: .3, hide: true, pens: 1});
  assert.ok(r.pens[0].length > 20);
  for (const l of r.pens[0]) for (let i = 0; i < l.length; i += 2) assert.ok(Math.hypot(l[i] - 105, l[i + 1] - 148) < 90.001);
});
