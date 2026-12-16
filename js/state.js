// The app's settings, the ready-made examples, and which control sections each mode shows.

export const PAPERS = {A5: [148, 210], A4: [210, 297], A3: [297, 420]};   // portrait, mm

const START = {
  geometry: 'flat', map: 'area', shape: 'regular', n: 5, size: .8, kiteA: .236, seed: 1, corners: [], lambda: 1,
  iterations: 60, reach: 8, projection: {flat: 'plane', hyperbolic: 'poincare', spherical: 'stereo'},
  pens: 1, split: 'age', table: true, orbit: false, orbitSteps: 200, connect: 1, start: [1.9, .75, 1],
};
export const state = {
  ...structuredClone(START), example: 'pentagon', mode: 'view', verts: [], view: {x: 0, y: 0, span: 5}, width: 1,
  colors: ['#ffb59e', '#8fd3ff', '#ffe08a'], orbitColor: '#ffffff', bgColor: '#12100f',
  paper: 'A4', orient: 'portrait', margin: 15, frame: 'page', frameLine: false,
  pen: .3, minStroke: .5, hide: true, bgSvg: false, speed: 40, speedUp: 150, lift: .25,
  fill: false, fillDensity: 1, handles: true, cornerView: 'pad', cornerMethod: 'push', drift: false, driftPattern: 'wander', driftColors: 'rainbow', driftAmount: .2, driftSpeed: 1,
  labelOn: false, labelFont: 'plain', labelPos: 'bottom-left', labelSize: 4,
};

/* Each example sets the fields below on top of the starting values. view: what fits in the window. */
export const EXAMPLES = {
  pentagon: {name: 'Pentagon', set: {}},
  octagon: {name: 'Octagon', set: {n: 8, iterations: 90}, span: 4.5},
  heptagon: {name: 'Heptagon, 3 pens', set: {n: 7, iterations: 120, pens: 3}, span: 4},
  kite: {name: 'Penrose kite', set: {shape: 'kite', kiteA: .236, iterations: 120}, span: 4},
  spiral: {name: 'Contracting pentagon', set: {lambda: .8, iterations: 40}, span: 4},
  lengthTriangle: {name: 'Length map, triangle', set: {map: 'length', n: 3, iterations: 30}, span: 4.5},
  lengthSquare: {name: 'Length map, square', set: {map: 'length', n: 4, iterations: 30}, span: 4.5},
  hyperbolic: {name: 'Hyperbolic pentagon', set: {geometry: 'hyperbolic', size: .6, iterations: 30}},
  hyperbolicTiling: {name: 'Hyperbolic tiling {5,4}', set: {geometry: 'hyperbolic', size: .8426, iterations: 20}},
  sphere: {name: 'Spherical pentagon', set: {geometry: 'spherical', size: .4, iterations: 45}, span: 2.6},
  globe: {name: 'Globe, triangle', set: {geometry: 'spherical', n: 3, size: .5, iterations: 60, projection: {...START.projection, spherical: 'ortho'}}},
};
export function applyExample(key) { Object.assign(state, structuredClone(START), structuredClone(EXAMPLES[key].set), {example: key}); }

/* ---------- Layout: which control sections each mode shows, in order ----------
   Section ids match the data-sec attribute in index.html. */
export const LAYOUT = {
  view: ['table', 'web', 'drift', 'orbit', 'color', 'view', 'tools'],
  plot: ['table', 'web', 'orbit', 'view', 'paper', 'color', 'label', 'pen', 'tools'],
};
