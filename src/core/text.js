// Text helpers: Atlassian Document Format and Confluence storage to plain text,
// relevance chunking, and robust parsing of LLM output. No platform dependencies.

/** Convert an ADF document (or a plain string) into plain text. */
export function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  const parts = [];
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'text') parts.push(n.text ?? '');
    else if (n.type === 'hardBreak') parts.push('\n');
    else if (n.type === 'inlineCard' || n.type === 'blockCard') parts.push(` ${n.attrs?.url ?? ''} `);
    else if (n.type === 'mention') parts.push(n.attrs?.text ?? '@user');
    for (const c of n.content ?? []) walk(c);
    if (['paragraph', 'heading', 'listItem', 'tableRow', 'codeBlock', 'blockquote'].includes(n.type)) parts.push('\n');
  };
  walk(node);
  return parts.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

/** Convert Confluence storage format (XHTML) into plain text. */
export function storageToText(html) {
  if (typeof html !== 'string') return '';
  return html
    .replace(/<ac:structured-macro[^>]*ac:name="(?:code|noformat)"[^>]*>[\s\S]*?<\/ac:structured-macro>/g, ' ')
    .replace(/<\/(p|h[1-6]|li|tr|div|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const STOP = new Set(['about', 'after', 'again', 'their', 'there', 'these', 'those', 'which', 'should', 'would', 'could', 'where', 'while', 'being', 'other', 'using', 'before']);

export function keywords(text, max = 20) {
  const counts = new Map();
  for (const w of (text ?? '').toLowerCase().match(/[a-z][a-z0-9_-]{4,}/g) ?? []) {
    if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([w]) => w);
}

/** Keep the paragraphs of `text` most relevant to `kw`, in original order, within maxChars. */
export function relevantExcerpt(text, kw, maxChars = 5000) {
  if (!text) return '';
  if (text.length <= maxChars) return text;
  const paras = text.split(/\n{1,}/).map((p, i) => ({ p, i, score: kw.reduce((a, k) => a + (p.toLowerCase().includes(k) ? 1 : 0), 0) }));
  const chosen = [...paras].sort((a, b) => b.score - a.score || a.i - b.i);
  let used = 0;
  const keep = [];
  for (const c of chosen) {
    if (used + c.p.length + 1 > maxChars) continue;
    keep.push(c);
    used += c.p.length + 1;
  }
  return keep.sort((a, b) => a.i - b.i).map((c) => c.p).join('\n');
}

/** Extract a JSON array from LLM output: handles content parts, ```json fences and prose around it. */
export function extractJsonArray(content) {
  let text = content;
  if (Array.isArray(content)) text = content.map((c) => (typeof c === 'string' ? c : c?.text ?? '')).join('');
  if (typeof text !== 'string') return [];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1];
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end <= start) return [];
  try {
    const v = JSON.parse(text.slice(start, end + 1));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Small deterministic string hash (FNV-1a, 32-bit) for cache keys. Not for security. */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0') + s.length.toString(16);
}

/** Parse a Confluence page id from a URL on the given host, or null. */
export function confluencePageIdFromUrl(url, host) {
  try {
    const u = new URL(url);
    if (host && u.hostname !== host) return null;
    return u.searchParams.get('pageId') ?? u.pathname.match(/\/pages\/(\d+)/)?.[1] ?? null;
  } catch {
    return null;
  }
}
