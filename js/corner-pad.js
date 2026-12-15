// The polygon that moves all corners of the table at once: the counterpart of Attractor Plotter's parameter polygon.
// Two things share its centre, the origin. The table, drawn as in the view and true to scale: a dot on each corner, on
// a dashed line as long as that corner can go. And the point: at the centre it leaves the shape as chosen; how the
// corners follow when it moves depends on the method (see corners.js).
import {el} from './controls.js';
import {polygon, heading, confine, displace, locate, scaled} from './corners.js';

const HINTS = {
  push: 'Towards a corner, that corner moves out and the others move in.',
  proportional: 'All corners move out, most of all the ones in the direction of the point.',
  mirror: 'The corners towards the point and opposite to it move out, the ones to the sides move in.',
  symbiotic: 'Up, all corners move out; down, all move in, each by the same share of its distance. The shape stays.',
};
const NS = 'http://www.w3.org/2000/svg', R = 100;

/* base: the corners of the shape; ranges: see corners.js; get(): the factors; now(): where the corners are at
   this moment, which differs while they sway; text(p): what to print for a corner at p;
   draw(p): a point of the table's plane, as the view shows it; curved: whether the view bends the sides.
   from: where the point was, if it should stay there. */
export function makeCornerPad(box, {base, ranges, method, get, now, text, draw, curved, onMove, from}) {
  const poly = polygon(base.length, heading(base)), {V} = poly, upright = method === 'symbiotic';
  const X = p => p[0] * R, Y = p => -p[1] * R, svg = document.createElementNS(NS, 'svg');
  const mk = (tag, cls, at) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); for (const k in at) e.setAttribute(k, at[k]); svg.append(e); return e; };
  svg.setAttribute('viewBox', `${-R - 50} ${-R - 24} ${2 * R + 100} ${2 * R + 48}`);
  svg.setAttribute('class', 'pad'); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'group');
  mk('polygon', 'tri', {points: V.map(v => X(v) + ',' + Y(v)).join(' ')});
  const far = base.map((p, i) => draw([p[0] * ranges[i].max, p[1] * ranges[i].max])), room = Math.max(...far.map(p => Math.hypot(...p)));
  const way = base.map(p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l]; });   // the direction of each corner
  const spokes = V.map(() => mk('line', 'med', {x1: 0, y1: 0})), table = mk('polygon', 'tbl');
  mk('path', 'ctr', {d: 'M-4 0h8M0 -4v8'});
  if (upright) mk('line', 'ctr', {x1: 0, y1: Y(confine(method, poly, 0, 2)), x2: 0, y2: Y(confine(method, poly, 0, -2))});   // the track of the point
  const feet = V.map(() => mk('circle', 'foot', {r: 2.5})), knob = mk('circle', 'knob', {r: 7});
  const labels = way.map(v => mk('text', null, {x: X(v) + 9 * v[0], y: Y(v) - 13 * v[1] + 4, 'text-anchor': Math.abs(v[0]) < .3 ? 'middle' : v[0] < 0 ? 'end' : 'start'}));
  const note = el('p', 'hint');
  box.append(svg, note);

  let pos = [0, 0], drag = false, matched = true;
  function drawTable() {
    const at = now(), m = curved ? 12 : 1, pts = at.map(draw), line = [];
    const k = .94 / Math.max(room, ...scaled(base, get()).map(p => Math.hypot(...draw(p)))),   // from the places at rest, so the scale holds still
      fit = p => [p[0] * k, p[1] * k];
    at.forEach((p, i) => { const q = at[(i + 1) % at.length]; for (let j = 0; j < m; j++) line.push(fit(draw([p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m]))); });
    far.map(fit).forEach((p, i) => { spokes[i].setAttribute('x2', X(p)); spokes[i].setAttribute('y2', Y(p)); });
    pts.map(fit).forEach((p, i) => { feet[i].setAttribute('cx', X(p)); feet[i].setAttribute('cy', Y(p)); labels[i].textContent = text(at[i]); });
    table.setAttribute('points', line.map(p => X(p).toFixed(2) + ',' + Y(p).toFixed(2)).join(' '));
  }
  function render() {
    drawTable(); knob.setAttribute('cx', X(pos)); knob.setAttribute('cy', Y(pos));
    svg.setAttribute('aria-label', 'Distance of each corner from the origin: ' + scaled(base, get()).map(text).join(', ') + '. Drag the point or use the arrow keys; Home returns to the ' + (upright ? 'size it had.' : 'chosen shape.'));
  }
  function say(off) { note.textContent = off ? 'These distances are not on the shape, so the point shows the nearest match. Drag it to take over.' : HINTS[method] + (upright ? ' Double-click for the size it had.' : ' Double-click for the original shape.'); matched = !off; }
  function moveTo(x, y) {
    pos = confine(method, poly, x, y);
    onMove(displace(method, poly, ranges, ...pos)); say(false); render();
  }
  function sync() {   // place the point from the distances, after something else changed them
    if (drag) return;
    const r = locate(method, poly, ranges, get(), pos);
    pos = r.pos; say(r.off > .02); render();
  }
  const where = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x / R, -p.y / R]; };
  svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); svg.focus({preventScroll: true}); moveTo(...where(e)); e.preventDefault(); });
  svg.addEventListener('pointermove', e => { if (drag) moveTo(...where(e)); });
  const end = () => { drag = false; };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('dblclick', () => moveTo(0, 0));
  svg.addEventListener('keydown', e => {
    if (e.key === 'Home') { e.preventDefault(); moveTo(0, 0); return; }
    const s = e.shiftKey ? .12 : .03, d = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s]}[e.key];
    if (d) { e.preventDefault(); moveTo(pos[0] + d[0], pos[1] + d[1]); }
  });
  if (from) moveTo(...from); else sync();
  return {sync, drawTable, place: () => matched ? pos : null};   // place: null when the distances come from elsewhere
}
