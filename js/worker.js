// Web Worker: computes the web, and turns it into ordered pen strokes, without freezing the page.
// It keeps the last web, so a new page layout does not need it sent back.
import {makeTable, singularities, bothWays} from './engine.js';
import {fillTable} from './fill.js';
import {plotWeb} from './plot.js';

let web = null, last = null, lastKey = '';   // last: the web without its image in the table, kept while only the filling changes

onmessage = ({data: m}) => {
  try {
    const t0 = performance.now();
    if (m.kind === 'web') {
      const {fill, ...options} = m.options, table = makeTable(m.geometry, m.verts), key = JSON.stringify([m.geometry, m.verts, options]);
      if (key !== lastKey) { last = options.both >= 0 ? bothWays(m.geometry, m.verts, options.both, options) : singularities(table, options); lastKey = key; }
      const r = fill ? {...last, paths: fillTable(table, last.paths, fill)} : last;
      web = r.paths;
      postMessage({...r, kind: 'web', id: m.id, ms: performance.now() - t0});
    } else if (web) postMessage({...plotWeb(web, m.proj, m.page), kind: 'plot', id: m.id});
  } catch (e) {
    postMessage({kind: m.kind, id: m.id, error: e.message});
  }
};
