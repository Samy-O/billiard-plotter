// App wiring: controls, the View and Plot canvases, the worker, theme and export.
import {state, EXAMPLES, applyExample, LAYOUT, PAPERS} from './state.js';
import {PROJECTIONS, chartRadius, outline, tilings, tilingRadius, project, unproject, hasDisk, isCurved, unit} from './geometry.js';
import {makeTable, orbit, tangent} from './engine.js';
import {flatten, clipLine, lineLength, orderStrokes} from './plot.js';
import {mulberry32} from './font.js';
import {PATTERNS, mirrorAxis, sway} from './drift.js';
import {STEP, METHODS, ranges, scaled, validTable, moveOne, moveAll} from './corners.js';
import {makeCornerPad} from './corner-pad.js';
import {PALETTES, clearOf, isLight, ringAt, rings} from './trippy.js';
import {readLink, writeLink} from './share.js';
import {buildLabel, labelBand} from './label.js';
import {buildSvg} from './svg.js';
import {hexRgb, mixHex} from './color.js';
import {$, el, addSlider, addCheck, enhanceSelect} from './controls.js';
import {enhanceColor} from './color-picker.js';
import {wireAbout} from './about.js';

const ctl = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const proj = () => state.projection[state.geometry];
const lambda = () => state.map === 'area' && state.geometry === 'flat' ? state.lambda : 1;
const HOME = {plane: 5, poincare: 1.04, klein: 1.04, stereo: 2.6, ortho: 1.04};

let table = null, web = null, info = null, plotted = null, orbitInfo = null;   // info: last web result; plotted: last page from the worker

/* ---------- Worker: one job at a time, and only the newest waiting job of each kind ---------- */
const worker = new Worker(new URL('./worker.js', import.meta.url), {type: 'module'});
const waiting = {web: null, plot: null};
let busy = false, jobId = 0, latest = {web: 0, plot: 0};
function post(job) { job.id = latest[job.kind] = ++jobId; waiting[job.kind] = job; pump(); }
function pump() {
  if (busy) return;
  const job = waiting.web || waiting.plot;
  $('busy').hidden = !job || drifting();   // while drifting there is always a job: no flicker
  if (!job) return;
  waiting[job.kind] = null; busy = true; worker.postMessage(job);
}
worker.onmessage = ({data: r}) => {
  busy = false; pump();
  if (r.error) { notice('Could not compute this web: ' + r.error); return; }
  if (r.kind === 'web') {
    if (r.id === driftJob?.id) { if (r.reason) driftDepth = Math.min(driftDepth, Math.max(10, r.done)); driftShow(); } else if (driftJob) return;   // an answer from before a change
    web = r.paths; info = r; redraw();
    if (r.id === latest.web) { updateNotice(); if (state.mode === 'plot') requestPlot(); }
  } else if (r.id === latest.plot && !waiting.web) { plotted = r; finishPage(); redraw(); updateStats(); }
};
worker.onerror = e => { busy = false; $('busy').hidden = true; notice('The computation failed to start: ' + (e.message || 'is the page served over http?')); };

const webOptions = () => ({map: state.map, iterations: state.iterations, reach: state.reach, lambda: lambda(), pens: state.pens, split: state.split, both: state.drift && state.driftPattern === 'kaleidoscope' ? mirrorAxis(rest).shift : -1, fill: state.fill ? state.fillDensity : 0, soft: drifting(), merge: !drifting()});

/* A quick, shorter run while something is being dragged; the full one when it rests. */
let restTimer = 0;
function compute(quick = false) {
  clearTimeout(restTimer);
  if (drifting()) { driftRestart(); redraw(); return; }
  driftJob = null;
  table = makeTable(state.geometry, state.verts); updateOrbit(); plotted = null;
  const options = webOptions();
  post({kind: 'web', geometry: state.geometry, verts: state.verts, options: quick ? {...options, budget: 50, limit: 30000} : options});
  if (quick) restTimer = setTimeout(() => compute(), 220);
  redraw();
}

/* ---------- Psychedelic mode: the corners sway, and the web is computed again for every frame ----------
   rest: the corners at rest; state.verts: where they are now. A frame is shown when its web is ready, so table and web
   always match. The clock runs in real time, so a slow web gives fewer frames, not slower motion; when there are too
   few, the number of steps drawn goes down. Plot mode holds the table as it is at that moment, with all the steps.
   driftHeld: the time of the table on screen, a little behind the clock. */
let rest = [], driftT = 0, driftHeld = 0, driftJob = null, driftLast = 0, driftDepth = 0, driftFrame = 0, driftShown = 0, driftGap = 0;
const drifting = () => state.drift && state.mode === 'view';
const swayed = () => state.drift ? sway(rest, driftT, state.driftAmount, state.geometry === 'hyperbolic', state.driftPattern) : rest.map(p => [...p]);
function driftRestart() {   // a setting changed: show the current table now, and find the right depth again
  clearTimeout(restTimer); latest.web = ++jobId; waiting.web = null; driftJob = {id: 0}; plotted = null;
  state.verts = swayed(); driftHeld = driftT; table = makeTable(state.geometry, state.verts); updateOrbit();
  driftDepth = state.iterations; driftShown = driftGap = 0; notice('');
  if (!driftFrame) { driftLast = performance.now(); driftFrame = requestAnimationFrame(driftTick); }
}
function driftTick(now) {
  driftFrame = 0;
  if (!drifting()) return;
  driftT += Math.min(Math.max(now - driftLast, 0), 250) / 1000 * state.driftSpeed; driftLast = now;
  if (!busy && !waiting.web) {
    const verts = swayed();
    post({kind: 'web', geometry: state.geometry, verts, options: {...webOptions(), iterations: driftDepth, limit: 150000, budget: 600}});
    driftJob = {id: latest.web, verts, t: driftT};
  }
  driftFrame = requestAnimationFrame(driftTick);
}
function driftShow() {
  state.verts = driftJob.verts; driftHeld = driftJob.t; table = makeTable(state.geometry, state.verts); updateOrbit();
  const now = performance.now(), gap = Math.min(now - driftShown, 500);
  if (driftShown) driftGap = driftGap ? driftGap * .8 + gap * .2 : gap;
  driftShown = now;
  if (driftGap > 60 && driftDepth > 10) { driftDepth = Math.max(10, Math.floor(driftDepth * .85)); driftShown = driftGap = 0; }
  $('driftInfo').textContent = driftDepth < state.iterations ? `Showing ${driftDepth} of ${state.iterations} steps, to keep it moving. Plot mode draws them all.` : 'Switch to Plot to hold this shape and draw it.';
}
function setDrift(on) {
  state.drift = on; driftT = 0; $('driftOpts').hidden = !on;
  state.verts = swayed(); driftHeld = driftT; compute();   // off: back to the table at rest
}

/* ---------- Table ---------- */
function buildVerts(keepCorners = false) {
  const r = chartRadius(state.geometry, state.size);
  setBase(outline(state.shape, {n: state.n, kiteA: state.kiteA, random: mulberry32(state.seed)}).map(p => p.map(c => c * r)), keepCorners);
}

/* Corner distances. base: the corners of the chosen shape; state.corners: how far out each one is, as a factor of that. */
let base = [], cornerPad = null, cornerCtl = [];
const uneven = () => state.corners.some(f => Math.abs(f - 1) > 1e-6);
function setBase(pts, keep) {
  base = pts;
  state.corners = keep && state.corners.length === pts.length ? moveAll(state.geometry, base, state.corners) : pts.map(() => 1);
  placeCorners(); buildCornerControls();
}
function placeCorners() { rest = scaled(base, state.corners); state.verts = swayed(); driftHeld = driftT; }
function setCorners(f) { state.corners = f; edited(); placeCorners(); compute(true); syncExample(); syncTiling(); }
function cornerText(p) {   // true distance from the origin, in table radii or units of curvature
  const d = Math.hypot(p[0], p[1]);
  return (state.geometry === 'hyperbolic' ? Math.atanh(Math.min(d, .99999)) : state.geometry === 'spherical' ? Math.atan(d) : d).toFixed(2);
}
function buildCornerPad(from = null) {
  $('cornerPadBox').textContent = '';
  cornerPad = makeCornerPad($('cornerPadBox'), {base, method: state.cornerMethod, ranges: ranges(state.geometry, base, state.cornerMethod, state.corners), get: () => state.corners, now: () => state.verts, text: cornerText, from,
    draw: p => project(proj(), p[0], p[1], 1), curved: isCurved(proj()),
    onMove: f => { setCorners(moveAll(state.geometry, base, f)); syncCorners(); }});
}
function buildCornerControls() {
  const r = ranges(state.geometry, base), sliders = $('cornerSliders');
  buildCornerPad(); sliders.textContent = '';
  cornerCtl = base.map((_, i) => addSlider(sliders, {id: 'corner' + i, label: 'Corner ' + (i + 1), min: Math.min(r[i].min, state.corners[i]), max: Math.max(r[i].max, state.corners[i]), step: STEP, value: state.corners[i], fmt: v => cornerText([base[i][0] * v, base[i][1] * v]),
    onInput: v => { setCorners(moveOne(state.geometry, base, state.corners, i, v)); if (state.corners[i] !== v) cornerCtl[i].set(state.corners[i]); if (state.cornerMethod === 'symbiotic') buildCornerPad(); else cornerPad.sync(); }}));
}
function syncCorners() {   // another method can go past the sliders' own range: let them follow
  cornerCtl.forEach((c, i) => { const inp = $('corner' + i), v = state.corners[i]; if (v < +inp.min) inp.min = v; if (v > +inp.max) inp.max = v; c.set(v); });
}
function showCorners(v) {
  state.cornerView = v;
  for (const b of document.querySelectorAll('[data-corners]')) { const on = b.dataset.corners === v; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; }
  redraw();
}
function resetView(span) { state.view = {x: 0, y: 0, span: span || HOME[proj()]}; ctl.zoom?.set(zoomOf()); }
const zoomOf = () => clamp(HOME[proj()] / state.view.span, .2, 400);

/* ---------- Orbit ---------- */
function updateOrbit() {
  orbitInfo = null;
  const out = $('orbitInfo');
  if (!state.orbit) return;
  if (tangent(table, state.start) < 0) { out.textContent = 'The start point is inside the table: drag it out.'; return; }
  const o = orbit(table, state.map, state.start, state.orbitSteps, lambda()), {pts, periodic} = o, flat = [], start = [0];
  out.textContent = periodic ? `Closes after ${periodic} steps.` : pts.length <= state.orbitSteps ? `Stops after ${pts.length - 1} steps: it meets a line of the web.` : `Not closed after ${state.orbitSteps} steps.`;
  if (state.connect) for (let j = 0; j < Math.min(state.connect, pts.length - 1); j++) {
    const closed = periodic && periodic % state.connect === 0;
    if (periodic && !closed && j) break;   // one strand visits every point
    const stops = [];
    if (periodic) { const m = closed ? periodic / state.connect : periodic; for (let i = 0; i <= m; i++) stops.push(pts[(j + i * state.connect) % periodic]); }
    else for (let i = j; i < pts.length; i += state.connect) stops.push(pts[i]);
    if (stops.length < 2) continue;
    stops.forEach((p, i) => {
      if (i) { const a = unit(stops[i - 1]), b = unit(p), m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; if (Math.hypot(...m) > 1e-6) flat.push(...m); }
      flat.push(...p);
    });
    start.push(flat.length / 3);
  }
  orbitInfo = {dots: state.connect ? [] : pts, paths: {pts: flat, start, pen: new Uint8Array(start.length - 1)}};
}

/* ---------- Drawing ---------- */
let frame = 0;
function redraw() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (state.mode === 'view') drawView(); else drawPage(); followTable(); tintPanel(); }); }
let followed = null;   // the corners last shown in the polygon control: it moves in step with the drawing
function followTable() { if (followed !== state.verts && state.cornerView === 'pad') { followed = state.verts; cornerPad.drawTable(); } }
const tablePaths = () => ({pts: [...state.verts, state.verts[0]].flatMap(p => [p[0], p[1], 1]), start: [0, state.verts.length + 1], pen: [0]});
const onScreen = (v, V) => { const P = project(proj(), ...V); return [v.ox + (P[0] - v.x) * v.s, v.oy - (P[1] - v.y) * v.s]; };
function trace(ctx, xy) { ctx.moveTo(xy[0], xy[1]); for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]); }

const trippy = () => drifting() && state.driftColors !== 'pens';
function middle(v) { const at = state.verts.map(p => onScreen(v, [p[0], p[1], 1])); return [0, 1].map(k => at.reduce((s, p) => s + p[k], 0) / at.length); }   // of the table
/* The colours of psychedelic mode, one gradient per pen, or null when the pens keep their own. On screen only: a pen has
   one colour. */
function flowing(ctx, v) {
  if (!trippy()) return null;
  const [x, y] = middle(v);
  const R = Math.hypot(Math.max(x, v.w - x), Math.max(y, v.h - y));
  return Array.from({length: state.pens}, (_, i) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    for (const [r, c] of rings(state.driftColors, {R, unit: v.s, t: driftT, shift: i / state.pens, bg: state.bgColor})) g.addColorStop(r, c);
    return g;
  });
}
/* The rings go on through the controls. These are drawn in white (black on a light background), and a canvas on top, filled
   with the same gradient, blends with "darken" ("lighten"): white becomes the colour above it, the background stays. */
const TINT = 8;                                                          // that canvas is small, and stretched: the colours are smooth
let tinted = false, tintClip = '';
function tintPanel() {
  const cv = $('tint'), on = trippy() && !!screen;
  if (on !== tinted) { tinted = on; applyTheme(); }
  cv.hidden = !on;
  if (!on) return;
  const panel = document.querySelector('.panel'), w = panel.offsetWidth, h = panel.offsetHeight, box = panel.getBoundingClientRect(), from = $('cvView').getBoundingClientRect();
  const W = Math.ceil(w / TINT), H = Math.ceil(h / TINT);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  for (const [k, v] of [['left', panel.offsetLeft], ['top', panel.offsetTop], ['width', w], ['height', h]]) cv.style[k] = v + 'px';
  cv.style.mixBlendMode = isLight(state.bgColor) ? 'lighten' : 'darken';
  const [mx, my] = middle(screen), look = {unit: screen.s, t: driftT, bg: state.bgColor}, x = from.left + mx - box.left, y = from.top + my - box.top, R = Math.hypot(Math.max(Math.abs(x), Math.abs(w - x)), Math.max(Math.abs(y), Math.abs(h - y)));
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(x, y, 0, x, y, R);
  for (const [r, c] of rings(state.driftColors, {R, ...look})) g.addColorStop(r, clearOf(c, state.bgColor));
  ctx.setTransform(W / w, 0, 0, H / h, 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  let holes = '';                                                          // the swatches show their true colour
  for (const s of panel.querySelectorAll('.cpSw')) { const q = s.getBoundingClientRect(); if (q.width) holes += `M${q.left - box.left} ${q.top - box.top}h${q.width}v${q.height}h${-q.width}z`; }
  const clip = holes && `path(evenodd, "M0 0h${w}v${h}h${-w}z${holes}")`;
  if (clip !== tintClip) { tintClip = clip; cv.style.clipPath = clip; }
  const eye = $('uiToggle'), e = eye.getBoundingClientRect();              // out on the canvas: one colour is enough
  inkOn(eye, ringAt(state.driftColors, Math.hypot(e.left + e.width / 2 - from.left - mx, e.top + e.height / 2 - from.top - my), look));
}
/* Everything that both modes draw live; v maps model to output units, tol and width are in those units. */
function drawScene(ctx, v, width, tol) {
  const P = proj(), colors = flowing(ctx, v) || state.colors;
  ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = width;
  if (hasDisk(P)) { ctx.strokeStyle = colors[0]; ctx.beginPath(); ctx.arc(v.ox - v.x * v.s, v.oy + v.y * v.s, v.s, 0, 7); ctx.stroke(); }
  if (web) {
    const by = new Map(), {fade} = web;                                // lines by pen, and by how faint they are in 24 grades
    flatten(fade ? {...web, pen: web.pen.map((p, i) => p + 4 * Math.round((255 - fade[i]) / 255 * 24))} : web, P, v, tol, (xy, k) => { if (!by.has(k)) by.set(k, new Path2D()); trace(by.get(k), xy); });
    for (const k of [...by.keys()].sort((a, b) => b % 4 - a % 4 || b - a)) { ctx.strokeStyle = colors[k % 4]; ctx.globalAlpha = 1 - (k >> 2) / 24; ctx.stroke(by.get(k)); }
    ctx.globalAlpha = 1;
  }
  if (state.table) {
    ctx.beginPath(); flatten(tablePaths(), P, v, tol, xy => trace(ctx, xy));
    ctx.strokeStyle = colors[0];
    if (state.mode === 'view') { ctx.fillStyle = colors[0]; ctx.globalAlpha = .12; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = width * 1.6; }
    ctx.stroke(); ctx.lineWidth = width;
  }
  if (orbitInfo) {
    ctx.strokeStyle = ctx.fillStyle = state.orbitColor; ctx.beginPath();
    flatten(orbitInfo.paths, P, v, tol, xy => trace(ctx, xy)); ctx.stroke();
    for (const d of orbitInfo.dots) { if (P === 'ortho' && d[2] < 0) continue; const [x, y] = onScreen(v, d); ctx.beginPath(); ctx.arc(x, y, state.mode === 'view' ? width * 1.3 : width / 2, 0, 7); ctx.fill(); }
  }
}
function sizeCanvas(cv, w, h) { const d = Math.min(devicePixelRatio || 1, drifting() ? 1.5 : Infinity), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return d; }

let screen = null;   // the view transform of the canvas on show, in CSS pixels
function drawView() {
  const cv = $('cvView'), w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  const d = sizeCanvas(cv, w, h), ctx = cv.getContext('2d'), side = innerWidth > 820 && !document.querySelector('.ui-off') ? 374 : 0;   // centre beside the controls
  screen = {x: state.view.x, y: state.view.y, s: Math.min(w - side, h) / 2 / state.view.span, ox: side + (w - side) / 2, oy: h / 2, w, h};
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = state.bgColor; ctx.fillRect(0, 0, w, h);
  drawScene(ctx, screen, state.width, .25);
  ctx.lineWidth = 1.5; ctx.fillStyle = state.bgColor;
  const ink = flowing(ctx, screen)?.[0] || state.colors[0];
  ctx.strokeStyle = ink;
  if (state.handles) for (const p of state.verts) { const [x, y] = onScreen(screen, [p[0], p[1], 1]); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.stroke(); }
  if (state.handles && state.cornerView === 'sliders') {   // which slider is which corner
    const at = state.verts.map(p => onScreen(screen, [p[0], p[1], 1])), mx = at.reduce((s, p) => s + p[0], 0) / at.length, my = at.reduce((s, p) => s + p[1], 0) / at.length;
    ctx.font = '600 13px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = state.bgColor; ctx.fillStyle = ink;
    at.forEach(([x, y], i) => { const l = Math.hypot(x - mx, y - my) || 1, tx = x + (x - mx) / l * 17, ty = y + (y - my) / l * 17; ctx.strokeText(i + 1, tx, ty); ctx.fillText(i + 1, tx, ty); });
  }
  if (state.orbit && !(proj() === 'ortho' && state.start[2] < 0)) { const [x, y] = onScreen(screen, state.start); ctx.strokeStyle = state.orbitColor; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.stroke(); }
}

/* ---------- Page ---------- */
function page() {
  const [a, b] = PAPERS[state.paper], [W, H] = state.orient === 'landscape' ? [b, a] : [a, b], m = state.margin, band = labelBand(state), top = state.labelPos.startsWith('top');
  const x0 = m, x1 = W - m, y0 = m + (top ? band : 0), y1 = H - m - (top ? 0 : band), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.min(x1 - x0, y1 - y0) / 2;
  const shape = state.frame === 'circle' ? {type: 'circle', cx, cy, r} : state.frame === 'square' ? {type: 'rect', x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r} : {type: 'rect', x0, y0, x1, y1};
  return {W, H, frame: shape, view: {x: state.view.x, y: state.view.y, s: r / state.view.span, ox: cx, oy: cy, w: W, h: H}};
}
function circleLine(cx, cy, r) { const n = 360, o = []; for (let i = 0; i <= n; i++) o.push(cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)); return o; }
function frameLine(f) { return f.type === 'circle' ? circleLine(f.cx, f.cy, f.r) : [f.x0, f.y0, f.x1, f.y0, f.x1, f.y1, f.x0, f.y1, f.x0, f.y0]; }

let plotTimer = 0;
function requestPlot(delay = 0) {
  plotted = null; latest.plot = ++jobId; waiting.plot = null; updateStats(); redraw();   // the live drawing shows until the strokes are ready
  clearTimeout(plotTimer);
  plotTimer = setTimeout(() => {
    const p = page();
    post({kind: 'plot', proj: proj(), page: {...p, pen: state.pen, minStroke: state.minStroke, hide: state.hide, pens: state.pens}});
  }, delay);
}
/* Adds what the worker does not know of: table, disk edge, frame, orbit and label. Pens are in drawing order. */
function finishPage() {
  const p = page(), P = proj(), clipped = (paths, out) => flatten(paths, P, p.view, .03, xy => out.push(...clipLine(xy, p.frame)));
  const extra = [], orbitLines = [];
  if (state.table) clipped(tablePaths(), extra);
  if (hasDisk(P)) extra.push(...clipLine(circleLine(p.view.ox - p.view.x * p.view.s, p.view.oy + p.view.y * p.view.s, p.view.s), p.frame));
  if (state.frameLine) extra.push(frameLine(p.frame));
  if (state.labelOn) extra.push(...buildLabel(state, p.W, p.H));
  if (orbitInfo) {
    clipped(orbitInfo.paths, orbitLines);
    const dots = [];
    for (const d of orbitInfo.dots) { if (P === 'ortho' && d[2] < 0) continue; const [x, y] = onScreen(p.view, d); dots.push(...clipLine([x, y, x + .05, y], p.frame)); }
    orbitLines.push(...orderStrokes(dots, 0));
  }
  plotted.layers = plotted.pens.map((paths, i) => ({name: 'pen ' + (i + 1), color: state.colors[i], paths: i ? paths : paths.concat(extra)}));
  if (orbitLines.length) plotted.layers.push({name: 'orbit', color: state.orbitColor, paths: orbitLines});
  plotted.layers = plotted.layers.filter(l => l.paths.length);
}
function drawPage() {
  const cv = $('cvPlot'), bench = $('bench'), p = page(), k = Math.min(Math.max(bench.clientWidth - 40, 50) / p.W, Math.max(bench.clientHeight - 8, 50) / p.H);
  cv.style.width = p.W * k + 'px'; cv.style.height = p.H * k + 'px';
  const d = sizeCanvas(cv, p.W * k, p.H * k), ctx = cv.getContext('2d');
  screen = {...p.view, s: p.view.s * k, ox: p.view.ox * k, oy: p.view.oy * k, w: p.W * k, h: p.H * k};
  ctx.setTransform(d * k, 0, 0, d * k, 0, 0); ctx.fillStyle = state.bgColor; ctx.fillRect(0, 0, p.W, p.H);
  ctx.strokeStyle = state.colors[0]; ctx.lineWidth = 1 / k;
  ctx.globalAlpha = .55; ctx.strokeRect(.5 / k, .5 / k, p.W - 1 / k, p.H - 1 / k);
  ctx.globalAlpha = .3; ctx.setLineDash([4 / k, 4 / k]); ctx.beginPath(); trace(ctx, frameLine(p.frame)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  const width = Math.max(state.pen, .5 / k);
  if (plotted?.layers) {   // exactly what will be exported
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = width;
    for (const l of plotted.layers) { ctx.strokeStyle = l.color; ctx.beginPath(); for (const xy of l.paths) trace(ctx, xy); ctx.stroke(); }
    return;
  }
  ctx.save(); ctx.beginPath(); trace(ctx, frameLine(p.frame)); ctx.clip();
  drawScene(ctx, p.view, width, .3 / k); ctx.restore();
}

/* ---------- Pan, zoom and drag, on both canvases ---------- */
function moved() { ctl.zoom.set(zoomOf()); redraw(); if (state.mode === 'plot') requestPlot(250); }
function zoomAt(f, px, py) {
  const v = state.view, span = clamp(v.span / f, HOME[proj()] / 400, HOME[proj()] * 5), g = span / v.span;
  if (px !== undefined) { const mx = screen.x + (px - screen.ox) / screen.s, my = screen.y - (py - screen.oy) / screen.s; v.x = mx + (v.x - mx) * g; v.y = my + (v.y - my) * g; }
  v.span = span; moved();
}
function wireCanvas(cv) {
  const ptr = new Map();
  let grab = null, pinch = 0;
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const target = ([x, y]) => {   // what is under the pointer? 'start', a corner index, or null for the background
    if (state.mode !== 'view' || !screen) return null;
    const near = V => { const q = onScreen(screen, V); return Math.hypot(q[0] - x, q[1] - y) < 14; };
    if (state.orbit && near(state.start) && !(proj() === 'ortho' && state.start[2] < 0)) return 'start';
    if (!state.handles) return null;
    const i = state.verts.findIndex(p => near([p[0], p[1], 1]));
    return i < 0 ? null : i;
  };
  const model = ([x, y]) => unproject(proj(), screen.x + (x - screen.ox) / screen.s, screen.y - (y - screen.oy) / screen.s);
  const drag = p => {
    const V = model(p);
    if (!V) return;
    if (grab === 'start') { state.start = V; updateOrbit(); redraw(); return; }
    if (V[2] <= .05) return;
    const to = [V[0] / V[2], V[1] / V[2]], from = state.verts[grab];   // the corner at rest moves as much as the one on screen
    const verts = rest.map((q, i) => i === grab ? [q[0] + to[0] - from[0], q[1] + to[1] - from[1]] : q);
    if (!validTable(state.geometry, verts)) return;
    setBase(verts); state.shape = 'custom'; state.example = 'custom'; syncControls(); compute(true);
  };
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); cv.focus({preventScroll: true}); ptr.set(e.pointerId, at(e));
    if (ptr.size === 1) { grab = target(at(e)); if (e.shiftKey && state.mode === 'view') { setOrbit(true); grab = 'start'; drag(at(e)); } } else grab = null;
    pinch = 0;
  });
  cv.addEventListener('pointermove', e => {
    const p = at(e), q = ptr.get(e.pointerId);
    if (!q) { cv.style.cursor = target(p) === null ? 'grab' : 'pointer'; return; }
    ptr.set(e.pointerId, p);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      if (pinch) zoomAt(dist / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = dist;
    } else if (grab !== null) drag(p);
    else { cv.style.cursor = 'grabbing'; state.view.x -= (p[0] - q[0]) / screen.s; state.view.y += (p[1] - q[1]) / screen.s; moved(); }
  });
  const up = e => { if (ptr.delete(e.pointerId)) { grab = null; pinch = 0; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), ...at(e)); }, {passive: false});
  cv.addEventListener('dblclick', () => { resetView(EXAMPLES[state.example]?.span); moved(); });
  cv.addEventListener('keydown', e => {
    const s = state.view.span * (e.shiftKey ? .25 : .05), k = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s]}[e.key];
    if (k) { state.view.x += k[0]; state.view.y += k[1]; moved(); } else if (e.key === '+' || e.key === '=') zoomAt(1.15); else if (e.key === '-') zoomAt(1 / 1.15);
    else if (e.key === '0') { resetView(EXAMPLES[state.example]?.span); moved(); } else return;
    e.preventDefault();
  });
}

/* ---------- Controls ---------- */
function options(sel, list) { sel.textContent = ''; for (const [v, name] of list) { const o = el('option'); o.value = v; o.textContent = name; sel.append(o); } enhanceSelect(sel); }
function onSelect(id, fn) { $(id).addEventListener('change', e => { fn(e.target.value); syncControls(); }); }
function edited() { state.example = 'custom'; }
function reshape(quick, keepCorners) { edited(); if (state.shape === 'custom') state.shape = 'regular'; buildVerts(keepCorners); compute(quick); syncControls(); }
function setOrbit(on) { state.orbit = on; ctl.orbit.ck.checked = on; $('orbitOpts').hidden = !on; updateOrbit(); redraw(); if (state.mode === 'plot') requestPlot(); }
/* Put the start point just outside the table if it is not a valid one here. */
function placeStart() { if (tangent(makeTable(state.geometry, state.verts), state.start) < 0 || (state.geometry === 'hyperbolic' && Math.hypot(state.start[0], state.start[1]) / state.start[2] > .99)) { const r = chartRadius(state.geometry, state.size); state.start = [r * 1.17, r * .31, 1]; } }

function buildControls() {
  const slider = (id, parent, o) => { ctl[id] = addSlider($(parent), {id, value: state[id], ...o}); };
  const redo = k => v => { state[k] = v; edited(); compute(true); syncExample(); }, page = k => v => { state[k] = v; requestPlot(80); };
  options($('example'), [...Object.entries(EXAMPLES).map(([k, e]) => [k, e.name]), ['custom', 'Custom']]);
  options($('geometry'), [['flat', 'Flat'], ['hyperbolic', 'Hyperbolic'], ['spherical', 'Spherical']]);
  options($('map'), [['area', 'Area (reflection)'], ['length', 'Length (circle)']]);
  options($('shape'), [['regular', 'Regular'], ['kite', 'Kite'], ['trapezoid', 'Half hexagon'], ['random', 'Random'], ['custom', 'Custom']]);
  options($('split'), [['age', 'Early to late steps'], ['alternate', 'Alternating steps'], ['side', 'Side of the table']]);
  options($('paper'), Object.entries(PAPERS).map(([k, s]) => [k, `${k} · ${s[0]} × ${s[1]} mm`]));

  for (const k of ['paper', 'orient', 'frame', 'labelFont', 'labelPos']) $(k).value = state[k];
  for (const k of ['labelOn', 'bgSvg']) $(k).checked = state[k];
  $('labelOpts').hidden = !state.labelOn; $('driftOpts').hidden = !state.drift;

  onSelect('example', k => { if (EXAMPLES[k]) { applyExample(k); buildVerts(); placeStart(); resetView(EXAMPLES[k].span); compute(); } });
  onSelect('geometry', g => {
    state.geometry = g; edited(); if (g !== 'flat') state.map = 'area';
    state.size = clamp(state.size, .05, g === 'spherical' ? 1.4 : 3); if (state.shape === 'custom') state.shape = 'regular';
    buildVerts(); placeStart(); resetView(); compute();
  });
  onSelect('map', m => { state.map = m; edited(); if (m === 'length') state.iterations = Math.min(state.iterations, 150); compute(); });
  onSelect('shape', s => { if (s === 'custom') return; state.shape = s; reshape(); placeStart(); updateOrbit(); });
  onSelect('tiling', m => { if (+m) { state.size = tilingRadius(state.geometry, state.n, +m); state.shape = 'regular'; reshape(); } });
  onSelect('split', s => { state.split = s; compute(); });
  onSelect('projection', p => { state.projection[state.geometry] = p; resetView(); buildCornerPad(); moved(); });

  slider('n', 'tableCtl', {label: 'Sides', min: 3, max: 12, step: 1, onInput: v => { state.n = v; reshape(true); }});
  slider('kiteA', 'tableCtl', {label: 'Kite tail (A)', min: .02, max: 1, step: .001, tip: 'How far the fourth corner sticks out. 0.236 is the Penrose kite; for irrational values some orbits travel away for ever.', onInput: v => { state.kiteA = v; reshape(true); }});
  slider('size', 'tableCtl', {label: 'Table size', min: .05, max: 3, step: .001, tip: 'Radius of the table, in units of the curvature. In curved space a bigger table gives a different web, not a scaled one.', onInput: v => { state.size = v; reshape(true, true); }});
  $('tableCtl').append($('tilingRow'));
  const tabs = [...document.querySelectorAll('[data-corners]')];
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => showCorners(b.dataset.corners));
    b.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const o = tabs[1 - i]; o.click(); o.focus(); } });
  });
  showCorners(state.cornerView);
  options($('cornerMethod'), METHODS); $('cornerMethod').value = state.cornerMethod;
  $('cornerMethod').addEventListener('change', e => {   // the point stays and the corners follow the new method, unless the sliders set them
    const from = state.cornerMethod, to = state.cornerMethod = e.target.value;   // symbiotic takes the table as it is, and leaves it so
    const at = uneven() && from !== 'symbiotic' && to !== 'symbiotic' ? cornerPad.place() : null;
    buildCornerPad(at);
  });

  slider('iterations', 'webCtl', {label: 'Steps', min: 1, max: 1000, log: true, step: 1, round: Math.round, tip: 'How many steps of the map to follow the breaks through. More steps fill in finer detail.', onInput: redo('iterations')});
  slider('reach', 'webCtl', {label: 'Reach', min: 2, max: 30, step: 1, tip: 'How far from the table the web is computed, in table radii. Raise it when zooming out.', onInput: redo('reach')});
  slider('lambda', 'webCtl', {label: 'Contraction', min: .3, max: 1, step: .005, tip: 'Below 1, the pieces also shrink each time they turn, and the web winds into spirals. 1 keeps them their size.', onInput: redo('lambda')});
  slider('pens', 'webCtl', {label: 'Pens', min: 1, max: 3, step: 1, tip: 'Shares the lines between several colours. Each one is its own layer in the SVG.', onInput: v => { state.pens = v; compute(); syncControls(); }});
  $('webCtl').append($('splitRow'));
  ctl.table = addCheck($('webCtl'), {id: 'table', label: 'Draw the table', checked: state.table, onChange: v => { state.table = v; redraw(); if (state.mode === 'plot') requestPlot(); }});

  addCheck($('webCtl'), {id: 'fill', label: 'Fill the table', tip: 'Mirrors the web into the table: the lines go on inside, and what is far away gathers at the centre.', checked: state.fill, onChange: v => { state.fill = v; ctl.fillDensity.row.hidden = !v; if (!drifting()) compute(); }});
  slider('fillDensity', 'webCtl', {label: 'Density inside', min: .02, max: 1, step: .01, fmt: v => Math.round(v * 100) + ' %', tip: 'How much of the mirrored web to draw. The lines of the latest steps go first, so the fine detail clears and the main curves stay.', onInput: v => { state.fillDensity = v; if (!drifting()) compute(); }});
  ctl.fillDensity.row.hidden = !state.fill;
  $('drift').checked = state.drift; $('drift').addEventListener('change', e => setDrift(e.target.checked));
  options($('driftPattern'), PATTERNS); $('driftPattern').value = state.driftPattern;
  $('driftPattern').addEventListener('change', e => { state.driftPattern = e.target.value; setDrift(state.drift); });   // starts again from rest
  options($('driftColors'), [...Object.entries(PALETTES).map(([k, p]) => [k, p.name]), ['pens', 'Pen colours']]); $('driftColors').value = state.driftColors;
  $('driftColors').addEventListener('change', e => { state.driftColors = e.target.value; redraw(); });
  slider('driftAmount', 'driftCtl', {label: 'Amount', min: .01, max: 1, step: .01, fmt: v => Math.round(v * 100) + ' %', tip: 'How far the corners move from their places. The table always stays convex.', onInput: v => { state.driftAmount = v; }});
  slider('driftSpeed', 'driftCtl', {label: 'Speed', min: .1, max: 5, step: .05, log: true, fmt: v => v.toFixed(2) + 'x', tip: 'At 1x a full movement takes 14 to 30 seconds.', onInput: v => { state.driftSpeed = v; }});

  ctl.orbit = addCheck($('orbitHead'), {id: 'orbit', label: 'Follow one point', tip: 'Draws where a single point goes, step after step. Drag the ring to move the start, or Shift + click anywhere.', checked: state.orbit, onChange: setOrbit});
  const orb = k => v => { state[k] = v; updateOrbit(); redraw(); if (state.mode === 'plot') requestPlot(80); };
  slider('orbitSteps', 'orbitCtl', {label: 'Orbit steps', min: 1, max: 20000, log: true, step: 1, round: Math.round, onInput: orb('orbitSteps')});
  slider('connect', 'orbitCtl', {label: 'Connect every', min: 0, max: 12, step: 1, fmt: v => v ? String(v) : 'dots', tip: 'Join each point to the one this many steps later. 0 draws dots only.', onInput: orb('connect')});

  ctl.zoom = addSlider($('viewCtl'), {id: 'zoom', label: 'Zoom', min: .2, max: 400, log: true, value: zoomOf(), fmt: v => v.toFixed(v < 10 ? 2 : 0) + 'x', tip: 'Scroll or pinch on the drawing to zoom there; drag to move. The page shows the same view.', onInput: v => { state.view.span = HOME[proj()] / v; redraw(); if (state.mode === 'plot') requestPlot(250); }});
  slider('width', 'viewCtl', {label: 'Line width on screen', min: .3, max: 4, step: .1, unit: ' px', onInput: v => { state.width = v; redraw(); }});
  ctl.handles = addCheck($('viewCtl'), {id: 'handles', label: 'Corner circles', tip: 'The circles to drag the corners of the table by. Without them the corners are locked. They are never part of the plot.', checked: state.handles, onChange: v => { state.handles = v; redraw(); }});

  for (const k of ['orient', 'frame']) onSelect(k, v => { state[k] = v; requestPlot(); });
  onSelect('paper', v => { state.paper = v; requestPlot(); });
  slider('margin', 'pageCtl', {label: 'Margin', min: 0, max: 50, step: 1, unit: ' mm', onInput: page('margin')});
  addCheck($('pageCtl'), {id: 'frameLine', label: 'Draw the frame', checked: state.frameLine, onChange: page('frameLine')});

  slider('pen', 'penCtl', {label: 'Pen width', min: .1, max: 1.5, step: .05, unit: ' mm', onInput: page('pen')});
  slider('minStroke', 'penCtl', {label: 'Shortest stroke', min: 0, max: 5, step: .1, unit: ' mm', tip: 'Leaves out strokes shorter than this. Fractals have many that are too small to see but cost a pen lift each.', onInput: page('minStroke')});
  addCheck($('penCtl'), {id: 'hide', label: 'Skip lines under ink', tip: 'Leaves out lines that would only go over ink already on the page, at this pen width. Saves time and paper.', checked: state.hide, onChange: page('hide')});
  for (const k of ['speed', 'speedUp', 'lift']) { $(k).value = state[k]; $(k).addEventListener('input', e => { const v = +e.target.value; if (v > 0 || (k === 'lift' && v === 0)) { state[k] = v; updateStats(); } }); }
  $('bgSvg').addEventListener('change', e => { state.bgSvg = e.target.checked; });

  $('labelOn').addEventListener('change', e => { state.labelOn = e.target.checked; $('labelOpts').hidden = !state.labelOn; requestPlot(); });
  for (const k of ['labelFont', 'labelPos']) onSelect(k, v => { state[k] = v; requestPlot(); });
  slider('labelSize', 'labelCtl', {label: 'Text height', min: 2, max: 12, step: .5, unit: ' mm', onInput: page('labelSize')});

  const presets = ['#ffb59e', '#8fd3ff', '#ffe08a', '#b8f0c0', '#e2b6ff', '#ffffff', '#12100f', '#0e1114', '#fbf7ef', '#1d1d1b', '#c8371f', '#1c4fa0', '#1b7a4b', '#e0a100', '#6b3fa0', '#8a8a8a'];
  const color = (id, get, set) => { const i = $(id); i.value = get(); enhanceColor(i, {presets}); i.addEventListener('input', () => { set(i.value); applyTheme(); if (plotted?.layers) finishPage(); redraw(); }); };
  [0, 1, 2].forEach(i => color('color' + i, () => state.colors[i], v => { state.colors[i] = v; }));
  color('orbitColor', () => state.orbitColor, v => { state.orbitColor = v; });
  color('bgColor', () => state.bgColor, v => { state.bgColor = v; });

  $('shuffle').addEventListener('click', () => {
    const r = Math.random, regular = r() < .6, n = 3 + Math.floor(r() * 8);
    state.n = regular ? n : 3 + Math.floor(r() * 4); state.shape = regular ? 'regular' : 'random'; state.seed = Math.floor(r() * 1e6);
    if (state.geometry !== 'flat') state.size = +(.2 + r() * .9).toFixed(3);
    edited(); buildVerts(); placeStart(); compute(); syncControls();
  });
  $('reset').addEventListener('click', () => { const k = EXAMPLES[state.example] ? state.example : 'pentagon'; applyExample(k); buildVerts(); placeStart(); resetView(EXAMPLES[k].span); compute(); syncControls(); });
}
function syncTiling() {
  const m = uneven() ? 0 : tilings(state.geometry, state.n).find(m => Math.abs(tilingRadius(state.geometry, state.n, m) - state.size) < 6e-4);
  $('tiling').value = String(m || 0);
}
function syncExample() { $('example').value = state.example; }
/* Brings every control in line with the state, and shows only those that apply. */
function syncControls() {
  const flat = state.geometry === 'flat', area = state.map === 'area';
  for (const k of ['geometry', 'map', 'shape', 'split']) $(k).value = state[k];
  syncExample();
  for (const k of ['n', 'kiteA', 'size', 'iterations', 'reach', 'lambda', 'pens', 'orbitSteps', 'connect']) ctl[k].set(state[k]);
  ctl.orbit.ck.checked = state.orbit; $('orbitOpts').hidden = !state.orbit; ctl.table.ck.checked = state.table;
  ctl.n.row.hidden = !['regular', 'random'].includes(state.shape); ctl.kiteA.row.hidden = state.shape !== 'kite'; ctl.size.row.hidden = flat || state.shape === 'custom';
  ctl.reach.row.hidden = !flat; ctl.lambda.row.hidden = !flat || !area;
  $('mapRow').hidden = !flat; $('splitRow').hidden = state.pens < 2; $('color1Field').hidden = state.pens < 2; $('color2Field').hidden = state.pens < 3; $('orbitColorField').hidden = !state.orbit;
  $('iterations').max = area ? 1 : Math.log(150) / Math.log(1000);   // the slider is logarithmic, 0 to 1
  $('size').max = state.geometry === 'spherical' ? 1.4 : 3;
  const ms = flat || state.shape !== 'regular' ? [] : tilings(state.geometry, state.n);
  $('tilingRow').hidden = !ms.length;
  options($('tiling'), [['0', 'Free size'], ...ms.map(m => [String(m), `${m} around each corner`])]);
  if (ms.length) syncTiling();
  options($('projection'), PROJECTIONS[state.geometry]); $('projection').value = proj(); $('projectionRow').hidden = flat;
}

/* ---------- Messages and numbers ---------- */
function notice(msg) { for (const n of document.querySelectorAll('.notice')) { n.textContent = msg; n.hidden = !msg; } }
function updateNotice() {
  if (info?.reason && info.done < state.iterations) notice(`Stopped at step ${info.done} of ${state.iterations}: ${info.reason === 'limit' ? 'the web has too many lines' : 'it was taking too long'}. ${state.geometry === 'hyperbolic' ? 'Hyperbolic webs grow very fast.' : state.geometry === 'flat' ? 'Lower the reach to go deeper.' : 'Try a different table size.'}`);
  else notice('');
}
const fmtLen = mm => mm < 1000 ? Math.round(mm) + ' mm' : (mm / 1000).toFixed(1) + ' m';
function fmtTime(s) { if (s < 90) return Math.round(s) + ' s'; const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; }
function updateStats() {
  const box = $('stats'), ready = !!plotted?.layers;
  $('download').disabled = $('copy').disabled = !ready;
  if (!ready) { box.style.opacity = .4; return; }
  let len = 0, travel = 0, strokes = 0;
  for (const l of plotted.layers) l.paths.forEach((xy, i) => { strokes++; len += lineLength(xy); if (i) { const a = l.paths[i - 1]; travel += Math.hypot(xy[0] - a[a.length - 2], xy[1] - a[a.length - 1]); } });
  box.textContent = ''; box.style.opacity = 1;
  const n = v => v.toLocaleString('en-US'), left = plotted.hidden + plotted.short;
  for (const [a, b] of [[n(strokes), 'strokes' + (left ? ` (${n(left)} left out)` : '')], [fmtLen(len), 'line length'], [fmtTime(len / state.speed + travel / state.speedUp + strokes * state.lift), 'with pen lifts and travel'], [String(plotted.layers.length), plotted.layers.length > 1 ? 'pens' : 'pen']]) {
    const d = el('div', 'stat'), x = el('b'), y = el('small'); x.textContent = a; y.textContent = b; d.append(x, y); box.append(d);
  }
}

/* ---------- Export ---------- */
function svg() {
  const p = page();
  return buildSvg({W: p.W, H: p.H, layers: plotted.layers.map((l, i) => ({id: 'layer' + (i + 1), label: `${i + 1} ${l.name}`, color: l.color, pen: state.pen, paths: l.paths.map(xy => ({xy, n: xy.length / 2}))})),
    paper: state.bgSvg ? {bgColor: state.bgColor, lineColor: state.colors[0], pen: state.pen} : null});
}
const fileName = () => `billiard-${state.geometry}-${state.map}-${state.shape === 'regular' ? 'n' + state.n : state.shape}${uneven() ? '-uneven' : ''}${state.fill ? '-filled' : ''}${state.drift ? '-' + state.driftPattern : ''}-k${state.iterations}-${state.paper}.svg`;
let statusTimer = 0;
function say(msg) { $('status').textContent = msg; clearTimeout(statusTimer); statusTimer = setTimeout(() => { $('status').textContent = ''; }, 4000); }
$('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([svg()], {type: 'image/svg+xml'})), a = el('a');
  a.href = url; a.download = fileName(); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); say('Saved ' + fileName());
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(svg()); say('SVG copied. Paste it into a .svg file.'); } catch { say('The browser blocked the copy. Use Download SVG instead.'); }
});

/* ---------- Share: a link with all the settings ---------- */
let shareTimer = 0;
$('share').addEventListener('click', async () => {
  const url = location.href.split('#')[0] + '#' + writeLink(state, base, driftHeld), tell = msg => { $('shareInfo').textContent = msg; clearTimeout(shareTimer); shareTimer = setTimeout(() => { $('shareInfo').textContent = ''; }, 4000); };
  try { await navigator.clipboard.writeText(url); tell('Link copied. It opens this drawing with all its settings.'); } catch { prompt('The browser blocked the copy. Copy this link:', url); }
});
function openLink() {   // before the controls are built: they take their values from the state
  const link = readLink(location.hash);
  if (!link) { buildVerts(); return; }
  Object.assign(state, link.settings); driftT = link.driftT;
  if (link.base) setBase(link.base, true); else buildVerts(true);
}
addEventListener('hashchange', () => location.reload());   // another link pasted in the same tab

/* ---------- Theme: the whole interface follows the first pen and the background ---------- */
function applyTheme() {
  const bg = state.bgColor, fg = state.colors[0], st = document.documentElement.style;
  for (const k of ['--bg', '--panel', '--stage', '--field', '--accent-ink']) st.setProperty(k, bg);
  inkOn(document.documentElement, fg);
  inkOn(document.querySelector('.panel'), tinted ? isLight(bg) ? '#000000' : '#ffffff' : null);   // see tintPanel()
  if (!tinted) inkOn($('uiToggle'), null);
  st.setProperty('color-scheme', hexRgb(bg).reduce((a, b) => a + b, 0) < 384 ? 'dark' : 'light');
}

function inkOn(node, fg) {   // null: back to the colours of the page
  const bg = state.bgColor, set = (k, v) => fg ? node.style.setProperty(k, v) : node.style.removeProperty(k);
  for (const k of ['--ink', '--accent', '--warn']) set(k, fg);
  set('--muted', fg && mixHex(fg, bg, .62)); set('--line', fg && mixHex(fg, bg, .2)); set('--warn-bg', fg && mixHex(fg, bg, .12));
  if (node.classList.contains('panel')) node.style.color = fg || '';
}

/* ---------- Modes ---------- */
function setMode(m) {
  state.mode = m; document.querySelector('.app').dataset.mode = m;
  document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  $('webView').hidden = m !== 'view'; $('plotView').hidden = m !== 'plot';
  const secs = [...document.querySelectorAll('[data-sec]')], box = $('sections');
  secs.forEach(s => { s.hidden = !LAYOUT[m].includes(s.dataset.sec); s.classList.remove('last'); });
  LAYOUT[m].forEach(id => box.append(secs.find(s => s.dataset.sec === id)));
  box.querySelector('[data-sec="tools"]').classList.add('last');
  ctl.width.row.hidden = ctl.handles.row.hidden = m !== 'view';
  if (m === 'plot') { requestPlot(); if (state.drift) compute(); } else if (state.drift) compute(); else redraw();
}
document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('uiToggle').addEventListener('click', () => {
  const off = document.querySelector('.app').classList.toggle('ui-off'), b = $('uiToggle');
  b.setAttribute('aria-pressed', off); b.title = off ? 'Show controls' : 'Hide controls'; b.setAttribute('aria-label', b.title); redraw();
});

/* ---------- Start ---------- */
openLink(); applyTheme(); buildControls();
document.querySelectorAll('select').forEach(enhanceSelect);
syncControls(); wireCanvas($('cvView')); wireCanvas($('cvPlot')); wireAbout();
setMode(state.mode); compute();
new ResizeObserver(redraw).observe(document.querySelector('.stage'));
