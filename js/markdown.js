// A small Markdown to HTML converter for description.md (the About text). No dependencies, no build step.
// Raw HTML in the source is shown as text (everything is escaped), and links only accept http(s), mailto,
// in-page (#) and relative addresses, so the file cannot inject script.
//
// Blocks: # to #### headings, paragraphs (blank line between), - * + lists, 1. lists, > quotes, --- rules,
//         ``` code blocks, <!-- comments --> (dropped).
// Inline: **bold**, *italic* or _italic_, `code`, [text](url), ![alt](src), <https://autolink>, two trailing
//         spaces or a backslash at the end of a line for a line break.

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Headings start at h3: the dialog's own title is the h2.
const HEADING_BASE = 2;

export function safeUrl(url) {
  const u = url.trim();
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return null;    // javascript:, data: and any other scheme
  return u;                                            // relative, #anchor, /path
}

export function inline(src) {
  const slots = [];                                    // finished HTML pieces, kept out of later passes
  const keep = html => `\u0000${slots.push(html) - 1}\u0000`;
  let s = src.replace(/\u0000/g, '').replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => {
    const u = safeUrl(url);
    return u === null ? keep(esc(m)) : keep(`<img src="${esc(u)}" alt="${esc(alt)}">`);
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
    const u = safeUrl(url);
    if (u === null) return keep(esc(text));
    const ext = /^https?:/i.test(u) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return keep(`<a href="${esc(u)}"${ext}>`) + text + keep('</a>');
  });
  s = s.replace(/<(https?:\/\/[^\s>]+)>/g, (_, u) => keep(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
  s = esc(s);
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
       .replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
       .replace(/\*(?=\S)([\s\S]*?\S)\*/g, '<em>$1</em>')
       .replace(/(^|[^\w])_(?=\S)([\s\S]*?\S)_(?!\w)/g, '$1<em>$2</em>')
       .replace(/( {2,}|\\)\n/g, '<br>\n');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[i]);
}

export function markdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const out = [];
  let para = [];
  const flush = () => { if (para.length) out.push(`<p>${inline(para.join('\n'))}</p>`); para = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if (!line.trim()) { flush(); continue; }
    if (/^```/.test(line)) {                           // fenced code: kept as is up to the closing fence
      flush();
      const code = [];
      while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = line.match(/^(#{1,4})\s+(.*?)\s*#*\s*$/))) {
      flush();
      const h = m[1].length + HEADING_BASE;
      out.push(`<h${h}>${inline(m[2])}</h${h}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push('<hr>'); continue; }
    if (/^>\s?/.test(line)) {
      flush();
      const q = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) q.push(lines[i].replace(/^>\s?/, ''));
      i--;
      out.push(`<blockquote>${markdown(q.join('\n'))}</blockquote>`);
      continue;
    }
    const item = /^\s*([-*+]|\d+[.)])\s+(.*)$/;
    if ((m = line.match(item))) {
      flush();
      const ordered = /\d/.test(m[1]);
      const items = [];
      for (; i < lines.length; i++) {
        const l = lines[i], im = l.match(item);
        if (im && /\d/.test(im[1]) === ordered) items.push(im[2]);
        else if (l.trim() && /^\s+/.test(l) && items.length) items[items.length - 1] += '\n' + l.trim();  // continuation
        else break;
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      const start = ordered && parseInt(m[1], 10) !== 1 ? ` start="${parseInt(m[1], 10)}"` : '';
      out.push(`<${tag}${start}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }
    para.push(line);
  }
  flush();
  return out.join('\n');
}
