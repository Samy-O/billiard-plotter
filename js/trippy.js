// The colours of psychedelic mode: rings that flow outwards from the middle of the table. Pure, no DOM.
// The rings get wider with the distance, each one GROW times the last, like the walls of a tunnel: so they look the same
// at every zoom, and go on inside a filled table, where everything is smaller towards the centre.
import {hexRgb, mixHex} from './color.js';

/* Each palette is a loop: the last colour runs into the first. */
export const PALETTES = {
  rainbow: {name: 'Rainbow', colors: ['#ff3b6b', '#ff9a2e', '#ffe94a', '#3df58c', '#2fc6ff', '#a65bff']},
  acid: {name: 'Acid', colors: ['#d4ff00', '#00ff9d', '#00d0ff', '#ff2bd6', '#ff7a00']},
  lava: {name: 'Lava lamp', colors: ['#ff2e4d', '#ff7b1c', '#ffd23f', '#ff5fa2', '#b04bff']},
  aurora: {name: 'Aurora', colors: ['#2bffc6', '#39a0ff', '#9a6bff', '#ff7ad9', '#6dffa0']},
};
const GROW = 4.5, SECONDS = 12;                                          // one loop: in distance, and in time at 1x speed

export const isLight = bg => { const [r, g, b] = hexRgb(bg); return .3 * r + .59 * g + .11 * b > 140; };
/* The colour at u, where u = 0 and 1 are the same place in the loop. Darkened when the background is light. */
export function colorAt(key, u, bg) {
  const c = PALETTES[key].colors, x = (u - Math.floor(u)) * c.length, i = Math.min(c.length - 1, Math.floor(x));
  const color = mixHex(c[(i + 1) % c.length], c[i], x - i);
  return isLight(bg) ? mixHex(color, '#000000', .62) : color;
}
/* The colour at a distance r from the middle; unit: the size of one model unit on the same scale. */
export const ringAt = (key, r, {unit, t, shift = 0, bg}) => colorAt(key, Math.log(Math.max(r, 1e-9) / unit) / Math.log(GROW) - t / SECONDS + shift, bg);
/* The same colour, with no channel darker than the background (lighter, on a light one): blended over the controls with
   "darken" ("lighten"), it then leaves the background exactly as it is. */
export function clearOf(color, bg) {
  const b = hexRgb(bg), pick = isLight(bg) ? Math.min : Math.max;
  return '#' + hexRgb(color).map((c, i) => pick(c, b[i]).toString(16).padStart(2, '0')).join('');
}
/* Stops for a radial gradient of radius R around the middle: [[offset, colour], ...]. unit: the size of one model unit
   on the same scale as R; t: seconds; shift: a head start, as a share of the loop, to tell the pens apart. */
export function rings(key, {R, unit, t, shift = 0, bg}) {
  const out = [], N = 96, deep = 400;                                    // down to R / deep; closer in, one colour
  for (let i = 0; i <= N; i++) { const r = R * deep ** (i / N - 1); out.push([r / R, ringAt(key, r, {unit, t, shift, bg})]); }
  return out;
}
