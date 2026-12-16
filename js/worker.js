// Web Worker: computes the web, and turns it into ordered pen strokes, without freezing the page.
// It keeps the last web, so a new page layout does not need it sent back.
import {makeTable, singularities, bothWays} from './engine.js';
import {fillTable} from './fill.js';
import {plotWeb} from './plot.js';

let web = null, last = null, lastKey = '';   // last: the web without its image in the table, kept while only the filling changes
let moving = {}, movingKey = '';             // what fillTable keeps from frame to frame

onmessage = ({data: m}) => {
  try {
    const t0 = performance.now();
    if (m.kind === 'web') {
      const {fill, soft, ...options} = m.options;
      options.aged = fill > 0 && fill < 1 && (soft && (options.pens < 2 || options.split === 'age') ? 'only' : true);   // the other ways to share pens need their own merge
      const table = makeTable(m.geometry, m.verts), key = JSON.stringify([m.geometry, m.verts, options]);
      if (key !== lastKey) { last = options.both >= 0 ? bothWays(m.geometry, m.verts, options.both, options) : singularities(table, options); lastKey = key; }
      const same = JSON.stringify([m.geometry, m.verts.length, {...options, iterations: 0}, fill]);
      if (!soft || same !== movingKey) { moving = {}; movingKey = soft ? same : ''; }
      const r = fill ? {...last, paths: fillTable(table, last.paths, fill, last.aged, soft ? moving : null)} : last;
      web = r.paths;
      postMessage({...r, kind: 'web', id: m.id, ms: performance.now() - t0});
    } else if (web) postMessage({...plotWeb(web, m.proj, m.page), kind: 'plot', id: m.id});
  } catch (e) {
    postMessage({kind: m.kind, id: m.id, error: e.message});
  }
};
