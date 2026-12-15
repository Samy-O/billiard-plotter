// The About overlay (<dialog id="about"> in index.html): opened by the "i" button in the title row; closed by its
// close button, Escape (built into modal dialogs) or a click outside the text column. While it is open the rest of the
// page is inert; when it closes, focus goes back to the button.
// Its text comes from description.md at the root of the site, turned into HTML by js/markdown.js; the Controls list
// below it stays in index.html.
import {markdown} from './markdown.js';

export const DESCRIPTION_URL = 'description.md';

export async function loadDescription(el, url = DESCRIPTION_URL) {
  try {
    const r = await fetch(url, {cache: 'no-cache'});   // revalidate, so an edit shows on the next load
    if (!r.ok) throw new Error(`${r.status}`);
    el.innerHTML = markdown(await r.text());
  } catch (e) {
    el.textContent = '';                               // no description: the Controls list stays
    console.warn(`About: could not load ${url} (${e.message})`);
  }
  el.removeAttribute('aria-busy');
}

export function wireAbout() {
  const dlg = document.getElementById('about'), btn = document.getElementById('aboutBtn');
  if (!dlg || !btn) return;
  const desc = document.getElementById('aboutDesc');
  if (desc) loadDescription(desc);
  btn.addEventListener('click', () => { if (!dlg.open) dlg.showModal(); });
  document.getElementById('aboutClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });   // the see-through area around the text
  dlg.addEventListener('close', () => btn.focus({preventScroll: true}));
}
