// The optional label on the plotted page, as single-stroke text that plots with the same pen. Pure, no DOM.
import {FONTS, handXform} from './font.js';

/* Height the label takes from the drawing area, in mm. */
export const labelBand = s => s.labelOn ? s.labelSize * 1.3 + 4 : 0;

export function labelText(s) {
  const num = v => String(Number(v.toFixed(3))), parts = [(s.geometry === 'flat' ? '' : s.geometry.toUpperCase() + ' ') + 'OUTER BILLIARD'];
  if (s.map === 'length') parts.push('LENGTH MAP');
  parts.push(s.shape === 'kite' ? 'KITE A=' + num(s.kiteA) : 'N=' + s.verts.length);
  if (s.geometry !== 'flat') parts.push('R=' + num(s.size));
  if (s.lambda < 1 && s.map === 'area' && s.geometry === 'flat') parts.push('L=' + num(s.lambda));
  parts.push('K=' + s.iterations);
  return parts.join('  ');
}
export function buildLabel(s, W, H) {
  const text = labelText(s), font = FONTS[s.labelFont] || FONTS.plain, glyph = ch => font.g[ch];
  let units = -font.gap;
  for (const ch of text) units += (glyph(ch)?.w ?? 3) + font.gap;
  const k = Math.min(s.labelSize / 8, Math.max(W - 2 * s.margin, 1) / units), wide = units * k;   // shrink to fit the page
  const base = s.labelPos.startsWith('top') ? s.margin + 8 * k : H - s.margin;
  const x0 = s.labelPos.endsWith('left') ? s.margin : s.labelPos.endsWith('right') ? W - s.margin - wide : (W - wide) / 2;
  const strokes = [];
  let cur = 0, i = 0;
  for (const ch of text) {
    const g = glyph(ch), wobble = font.hand && g ? handXform(ch, i++) : null;
    if (g) for (const raw of g.s) strokes.push((wobble ? wobble(raw) : raw).flatMap(([x, y]) => [x0 + (cur + x) * k, base - y * k]));
    cur += (g?.w ?? 3) + font.gap;
  }
  return strokes;
}
