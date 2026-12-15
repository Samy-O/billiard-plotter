// Web Worker: computes the web, and turns it into ordered pen strokes, without freezing the page.
// It keeps the last web, so a new page layout does not need it sent back.
import {makeTable, singularities} from './engine.js';
import {plotWeb} from './plot.js';

let web = null;

onmessage = ({data: m}) => {
  try {
    const t0 = performance.now();
    if (m.kind === 'web') {
      const r = singularities(makeTable(m.geometry, m.verts), m.options);
      web = r.paths;
      postMessage({...r, kind: 'web', id: m.id, ms: performance.now() - t0});
    } else if (web) postMessage({...plotWeb(web, m.proj, m.page), kind: 'plot', id: m.id});
  } catch (e) {
    postMessage({kind: m.kind, id: m.id, error: e.message});
  }
};
