// The shared link between studio and website: one file format, one set of topics, one way to build links.

export const TEMAS = {
  funcionamiento: 'Cómo funciona',
  compost: 'Compost',
  agua: 'Agua',
  instalacion: 'Instalación',
  historias: 'Historias',
};

export const slugify = (text) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 70).replace(/^-+|-+$/g, '');

export const fileName = (p) => `${p.fecha}-${slugify(p.titulo)}.md`;

export function serialize({ titulo, resumen, fecha, tema, imagen = '', cuerpo }) {
  const head = Object.entries({ titulo, resumen, fecha, tema, imagen })
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n');
  return `---\n${head}\n---\n\n${cuerpo.trim()}\n`;
}

export function parse(source, name = 'archivo') {
  const match = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${name}: falta el encabezado entre líneas ---`);
  const piece = { cuerpo: match[2].trim() };
  for (const line of match[1].split('\n')) {
    const at = line.indexOf(':');
    if (at < 0) continue;
    const raw = line.slice(at + 1).trim();
    piece[line.slice(0, at).trim()] = raw.startsWith('"') ? JSON.parse(raw) : raw;
  }
  for (const key of ['titulo', 'resumen', 'fecha', 'tema']) {
    if (!piece[key]) throw new Error(`${name}: falta "${key}"`);
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(piece.fecha)) throw new Error(`${name}: la fecha debe ser AAAA-MM-DD`);
  if (!Object.hasOwn(TEMAS, piece.tema)) throw new Error(`${name}: tema desconocido "${piece.tema}"`);
  if (!slugify(piece.titulo)) throw new Error(`${name}: el título necesita letras o números`);
  return piece;
}

export const pageUrl = (site, slug) => new URL(`notas/${slug}.html`, site).href;

// Tagged links show which channel each visit came from.
export function trackedUrl(site, slug, channel) {
  const url = new URL(pageUrl(site, slug));
  url.searchParams.set('utm_source', channel);
  url.searchParams.set('utm_medium', 'social');
  url.searchParams.set('utm_campaign', slug);
  return url.href;
}

export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const inline = (text) =>
  escapeHtml(text)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|[a-z0-9-]+\.html)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');

// A small, safe subset of Markdown: ## headings, lists, **bold**, *italic* and links.
export function toHtml(markdown) {
  const out = [];
  let paragraph = [];
  let list = null;
  const flush = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`);
    paragraph = [];
    list = null;
  };
  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    const item = line.match(/^\s*(?:([-*])|\d+\.)\s+(.+)/);
    if (heading) {
      flush();
      const tag = heading[1].length === 3 ? 'h3' : 'h2';
      out.push(`<${tag}>${inline(heading[2])}</${tag}>`);
    } else if (item) {
      const tag = item[1] ? 'ul' : 'ol';
      if (paragraph.length || (list && list.tag !== tag)) flush();
      list ??= { tag, items: [] };
      list.items.push(item[2]);
    } else if (!line.trim()) flush();
    else if (list) list.items[list.items.length - 1] += ` ${line.trim()}`;
    else paragraph.push(line.trim());
  }
  flush();
  return out.join('\n');
}
