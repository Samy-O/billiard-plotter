// A link that holds a whole drawing: the settings, written after the # of the address. Pure, no DOM.
// Only what differs from the defaults below is written, with all the digits: a rounded corner can change which lines are drawn. Links are kept and shared, so THE NAMES AND DEFAULTS IN THIS
// TABLE MUST NEVER CHANGE, even when the app starts with other values: new settings can be added, with a default that
// draws what links without them drew. What comes in from a link is checked, and dropped when it is not valid.
import {PAPERS, EXAMPLES} from './state.js';
import {PROJECTIONS} from './geometry.js';
import {METHODS, validTable} from './corners.js';
import {PATTERNS} from './drift.js';
import {PALETTES} from './trippy.js';
import {parseHex} from './color.js';

const num = (def, min, max) => ({def, read: s => { const v = s.trim() === '' ? NaN : Number(s); return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : undefined; }, write: String});
const int = (def, min, max) => { const n = num(def, min, max); return {...n, read: s => { const v = n.read(s); return v === undefined ? v : Math.round(v); }}; };
const yes = def => ({def, read: s => s === '1' ? true : s === '0' ? false : undefined, write: v => v ? '1' : '0'});
const one = (def, list) => ({def, read: s => list.includes(s) ? s : undefined, write: String});
const hex = def => ({def, read: s => parseHex(s) ?? undefined, write: v => v.slice(1)});
const list = (def, min, max, limit) => ({def, read: s => { const v = s.split(',').map(x => x.trim() === '' ? NaN : Number(x)); return v.length >= min && v.length <= max && v.every(x => Math.abs(x) <= limit) ? v : undefined; }, write: v => v.join(',')});

const VIEWS = {flat: 'plane', hyperbolic: 'poincare', spherical: 'stereo'};   // the projection when the link has none
const FIELDS = {
  mode: one('view', ['view', 'plot']), example: one('custom', [...Object.keys(EXAMPLES), 'custom']),
  geometry: one('flat', ['flat', 'hyperbolic', 'spherical']), map: one('area', ['area', 'length']),
  shape: one('regular', ['regular', 'kite', 'trapezoid', 'random', 'custom']), n: int(5, 3, 12), size: num(.8, .05, 3), kiteA: num(.236, .02, 1), seed: int(1, 0, 1e9),
  base: list([], 6, 24, 100), corners: list([], 3, 12, 100),              // base: x, y of the corners of a custom shape
  lambda: num(1, .3, 1), iterations: int(60, 1, 1000), reach: num(8, 2, 30), pens: int(1, 1, 3), split: one('age', ['age', 'alternate', 'side']), table: yes(true),
  fill: yes(false), fillDensity: num(1, .02, 1), handles: yes(true), cornerView: one('pad', ['pad', 'sliders']), cornerMethod: one('push', METHODS.map(([k]) => k)),
  drift: yes(false), driftPattern: one('wander', PATTERNS.map(([k]) => k)), driftColors: one('rainbow', [...Object.keys(PALETTES), 'pens']), driftAmount: num(.2, .01, 1), driftSpeed: num(1, .1, 5), driftT: num(0, 0, 1e7),
  orbit: yes(false), orbitSteps: int(200, 1, 20000), connect: int(1, 0, 12), start: list([1.9, .75, 1], 3, 3, 1e4),
  projection: one('', Object.values(PROJECTIONS).flat().map(([k]) => k)), view: list([0, 0, 5], 3, 3, 1e3), width: num(1, .3, 4),   // view: x, y, span
  color0: hex('#ffb59e'), color1: hex('#8fd3ff'), color2: hex('#ffe08a'), orbitColor: hex('#ffffff'), bgColor: hex('#12100f'),
  paper: one('A4', Object.keys(PAPERS)), orient: one('portrait', ['portrait', 'landscape']), margin: num(15, 0, 50), frame: one('page', ['page', 'square', 'circle']), frameLine: yes(false),
  pen: num(.3, .1, 1.5), minStroke: num(.5, 0, 5), hide: yes(true), bgSvg: yes(false), speed: num(40, 1, 500), speedUp: num(150, 1, 1000), lift: num(.25, 0, 5),
  labelOn: yes(false), labelFont: one('plain', ['plain', 'block', 'hand']), labelPos: one('bottom-left', ['bottom-left', 'bottom-center', 'bottom-right', 'top-left', 'top-center', 'top-right']), labelSize: num(4, 2, 12),
};

/* state: the app's settings. base: the corners of the chosen shape, [[x, y], ...]; driftT: the clock of psychedelic mode. */
export function writeLink(state, base, driftT) {
  const v = {...state, base: state.shape === 'custom' ? base.flat() : [], corners: state.corners.some(f => Math.abs(f - 1) > 1e-6) ? state.corners : [], driftT: state.drift ? driftT : 0,
    projection: state.projection[state.geometry] === VIEWS[state.geometry] ? '' : state.projection[state.geometry], view: [state.view.x, state.view.y, state.view.span], color0: state.colors[0], color1: state.colors[1], color2: state.colors[2]};
  const out = [];
  for (const [k, f] of Object.entries(FIELDS)) { const s = f.write(v[k]); if (s !== f.write(f.def)) out.push(k + '=' + s); }
  return out.join('&');
}

/* Returns {settings, base, driftT}: settings to put on top of the state; base: null unless the shape is custom. Returns
   null when there is nothing of ours in the text. */
export function readLink(text) {
  const given = new URLSearchParams(text.replace(/^#/, '')), v = {};
  let any = false;
  for (const [k, f] of Object.entries(FIELDS)) {
    const got = given.has(k) ? f.read(given.get(k)) : undefined;
    if (got !== undefined) any = true;
    v[k] = got === undefined ? structuredClone(f.def) : got;
  }
  if (!any) return null;
  const {base: flat, driftT, view: [x, y, span], color0, color1, color2, projection, ...settings} = v, g = v.geometry;
  if (g !== 'flat') settings.map = 'area';
  if (g === 'spherical') settings.size = Math.min(settings.size, 1.4);
  let base = null;
  if (v.shape === 'custom') {
    if (flat.length >= 6 && flat.length % 2 === 0) base = Array.from({length: flat.length / 2}, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
    if (!base || !validTable(g, base)) { base = null; settings.shape = 'regular'; settings.corners = []; }
  }
  if (!settings.corners.every(f => f > 0)) settings.corners = [];
  const s = v.start;
  if (!s.some(Boolean) || (g !== 'spherical' && s[2] <= 0) || (g === 'hyperbolic' && Math.hypot(s[0], s[1]) >= .999 * s[2])) settings.start = [...FIELDS.start.def];
  settings.view = {x, y, span: span > 0 ? Math.max(.002, Math.min(30, span)) : 5};
  settings.colors = [color0, color1, color2];
  settings.projection = {...VIEWS};
  if (PROJECTIONS[g].some(([k]) => k === projection)) settings.projection[g] = projection;
  return {settings, base, driftT};
}
