import test from 'node:test';
import assert from 'node:assert/strict';
import {readLink, writeLink} from '../../js/share.js';
import {state, EXAMPLES, applyExample} from '../../js/state.js';

const fresh = over => ({...structuredClone(state), ...over});
/* What the app has after opening the link of s. verts is worked out from the rest; n, seed... stay as they are. */
const opened = (s, base = [], t = 0) => { const r = readLink('#' + writeLink(s, base, t)); return {...r, state: r && {...structuredClone(state), ...r.settings}}; };

test('every example comes back as it was', () => {
  for (const k of Object.keys(EXAMPLES)) {
    applyExample(k);
    const s = fresh({view: {x: .1, y: -.25, span: EXAMPLES[k].span || 5}}), back = opened(s).state;
    back.projection = {...s.projection, [s.geometry]: back.projection[s.geometry]};
    assert.deepEqual(back, s);
  }
  applyExample('pentagon');
});

test('every setting is in the link', () => {
  const other = {example: 'custom', mode: 'plot', geometry: 'spherical', shape: 'random', n: 7, size: 1.1234567891, kiteA: .4, seed: 123456, corners: [1, 1.2, .9, 1, 1, 1.05, 1], iterations: 33, reach: 12, pens: 2, split: 'side',
    table: false, orbit: true, orbitSteps: 777, connect: 3, start: [.5, -.25, -.8], projection: {flat: 'plane', hyperbolic: 'poincare', spherical: 'ortho'}, view: {x: .5, y: -1.25, span: .75}, width: 2.5,
    colors: ['#010203', '#040506', '#070809'], orbitColor: '#0a0b0c', bgColor: '#fbf7ef', paper: 'A3', orient: 'landscape', margin: 7, frame: 'circle', frameLine: true, pen: .7, minStroke: 1.5, hide: false, bgSvg: true, speed: 55, speedUp: 200, lift: .4,
    fill: true, fillDensity: .35, handles: false, cornerView: 'sliders', cornerMethod: 'mirror', drift: true, driftPattern: 'kaleidoscope', driftColors: 'acid', driftAmount: .6, driftSpeed: 2, labelOn: true, labelFont: 'hand', labelPos: 'top-right', labelSize: 6};
  const s = fresh(other), r = opened(s, [], 12.5);
  assert.deepEqual(r.state, s);
  assert.equal(r.driftT, 12.5);
  // a setting added to the state must be added to the link too
  const same = Object.keys(state).filter(k => JSON.stringify(s[k]) === JSON.stringify(state[k]));
  assert.deepEqual(same.sort(), ['lambda', 'map', 'verts'], 'this test gives every other setting a new value');
  assert.deepEqual([opened(fresh({lambda: .55})).state.lambda, opened(fresh({map: 'length'})).state.map], [.55, 'length']);
});

test('a custom shape comes with its corners', () => {
  const base = [[0, -1], [1.1234567890123457, 0], [.2, .9], [-1, .1]], r = opened(fresh({shape: 'custom', corners: [1, .9, 1, 1]}), base);
  assert.deepEqual(r.base, base);
  assert.deepEqual(r.state.corners, [1, .9, 1, 1]);
});

test('old links keep their meaning', () => {   // never change these: such links are out there
  const {settings: s} = readLink('#n=7&iterations=120&pens=3&view=0,0,4&drift=1&driftPattern=wave&fill=1&fillDensity=0.5');
  assert.deepEqual([s.geometry, s.map, s.shape, s.n, s.iterations, s.pens, s.split, s.view.span, s.driftPattern, s.driftAmount, s.driftColors, s.fillDensity, s.colors[0], s.bgColor, s.paper],
    ['flat', 'area', 'regular', 7, 120, 3, 'age', 4, 'wave', .2, 'rainbow', .5, '#ffb59e', '#12100f', 'A4']);
});

test('what is not valid in a link is dropped', () => {
  assert.equal(readLink(''), null);
  assert.equal(readLink('#controls'), null);
  assert.equal(readLink('#n=abc&geometry=__proto__&color0=red;x'), null);
  const {settings: s, base} = readLink('#n=99999&iterations=-4&size=NaN&color0=url(x)&shape=custom&base=0,0,1,1,2,2&geometry=hyperbolic&map=length&start=5,5,1&view=1,2,0&projection=ortho&paper=A0&corners=1,x,3&evil=1&__proto__=1');
  assert.deepEqual([s.n, s.iterations, s.size, s.colors[0], s.shape, base, s.map, s.view.span, s.projection.hyperbolic, s.paper, s.corners, s.evil], [12, 1, .8, '#ffb59e', 'regular', null, 'area', 5, 'poincare', 'A4', [], undefined]);
  assert.ok(Math.hypot(s.start[0], s.start[1]) < s.start[2] * 5);
  assert.equal(writeLink(fresh({}), [], 0), 'example=pentagon', 'a drawing with the starting settings has a short link');
});
