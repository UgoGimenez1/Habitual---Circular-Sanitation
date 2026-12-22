// Builds dist/website and dist/studio from the shared brand and content folders.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { TEMAS, escapeHtml as e, pageUrl, parse, slugify, toHtml } from '../content/format.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const out = (path, body) => writeFile(new URL(`dist/${path}`, root), body);

const config = JSON.parse(await read('site.config.json'));
const logo = (await read('brand/logos/habitual.svg')).trim().replace('<svg', '<svg class="logo" role="img" aria-label="habitual"').replace('#004f3e', 'currentColor');
const photos = await readdir(new URL('brand/photos/', root));

const pieces = [];
for (const name of (await readdir(new URL('content/published/', root))).filter((f) => f.endsWith('.md'))) {
  const piece = parse(await read(`content/published/${name}`), name);
  if (piece.imagen && !photos.includes(piece.imagen)) throw new Error(`${name}: la imagen "${piece.imagen}" no está en brand/photos`);
  const slug = slugify(piece.titulo);
  if (pieces.some((p) => p.slug === slug)) throw new Error(`${name}: ya hay otra nota con el mismo título`);
  pieces.push({ ...piece, slug });
}
pieces.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.slug.localeCompare(b.slug));

const date = (iso) => new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
const { email, whatsapp, instagram } = config.contacto;
const contacts = [
  whatsapp && ['Escribinos por WhatsApp', `https://wa.me/${whatsapp.replace(/\D/g, '')}`],
  email && ['Escribinos un correo', `mailto:${email}`],
  instagram && ['Instagram', `https://www.instagram.com/${instagram.replace('@', '')}/`],
].filter(Boolean);
const contactBand = contacts.length ? `
  <section class="contact" id="contacto"><div class="wrap">
    <h2>Hablemos de tu proyecto.</h2>
    <p>${contacts.map(([label, href], i) => `<a class="button ${i ? 'outline' : 'light'}" href="${e(href)}">${label}</a>`).join(' ')}</p>
  </div></section>` : '';

const card = (p, base) => `
      <li><a class="card" href="${base}notas/${p.slug}.html">
        <span class="tag">${TEMAS[p.tema]}</span>
        <h3>${e(p.titulo)}</h3>
        <p>${e(p.resumen)}</p>
      </a></li>`;

function page({ title, description, path, base = '', type = 'website', body, extra = '' }) {
  const url = new URL(path, config.url).href;
  return `<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(title)}</title>
  <meta name="description" content="${e(description)}">${config.publicado ? '' : '\n  <meta name="robots" content="noindex">'}
  <link rel="canonical" href="${url}">
  <meta property="og:site_name" content="habitual">
  <meta property="og:locale" content="es_AR">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${e(title)}">
  <meta property="og:description" content="${e(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${new URL('assets/share.png', config.url).href}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#004f3e">
  <link rel="icon" href="${base}assets/logos/icon.svg" type="image/svg+xml">
  <link rel="alternate" type="application/rss+xml" title="Notas de habitual" href="${base}feed.xml">
  <link rel="stylesheet" href="${base}assets/tokens.css">
  <link rel="stylesheet" href="${base}style.css">${extra}
</head>
<body>
  <a class="skip" href="#contenido">Ir al contenido</a>
  <header class="top"><nav class="wrap" aria-label="Principal">
    <a class="home" href="${base}index.html">${logo}</a>
    <a class="extra" href="${base}index.html#como-funciona">Cómo funciona</a>
    <a class="extra" href="${base}index.html#mini">Habitual Mini</a>
    <a href="${base}notas.html">Notas</a>${contacts.length ? `\n    <a href="${base}index.html#contacto">Contacto</a>` : ''}
  </nav></header>
  <main id="contenido">${body}
  </main>${contactBand}
  <footer><div class="wrap">
    <div>${logo}<p>BAÑO SECO ECOLÓGICO</p></div>
    <p><a href="${base}notas.html">Todas las notas</a><a href="${base}feed.xml">RSS</a><a href="${config.repo}">Repositorio</a></p>
  </div></footer>
</body>
</html>
`;
}

await rm(new URL('dist/', root), { recursive: true, force: true });
await mkdir(new URL('dist/website/notas/', root), { recursive: true });
await mkdir(new URL('dist/studio/', root), { recursive: true });
for (const target of ['website', 'studio']) await cp(new URL('brand/', root), new URL(`dist/${target}/assets/`, root), { recursive: true });

const home = (await read('website/home.html'))
  .replace('{{notas}}', () => pieces.slice(0, 3).map((p) => card(p, '')).join(''))
  .replace('{{repo}}', () => config.repo);
for (const [, slug] of home.matchAll(/href="notas\/([^"]+)\.html"/g)) {
  if (!pieces.some((p) => p.slug === slug)) throw new Error(`website/home.html enlaza a una nota que no existe: ${slug}`);
}
await out('website/index.html', page({
  title: 'habitual, baño seco ecológico', path: '', body: home,
  description: 'Baños secos ecológicos: una manera simple de usar mejor el agua y cambiar los hábitos de todos los días.',
}));
await out('website/notas.html', page({
  title: 'Notas de habitual', path: 'notas.html',
  description: 'Guías claras sobre baños secos, compost y uso del agua.',
  body: `
    <section class="wrap index">
      <h1>Notas</h1>
      <p class="lead">Guías claras sobre baños secos, compost y uso del agua.</p>
      <ul class="cards">${pieces.map((p) => card(p, '')).join('')}</ul>
    </section>`,
}));

for (const p of pieces) {
  const others = pieces.filter((o) => o !== p).sort((a, b) => (b.tema === p.tema) - (a.tema === p.tema)).slice(0, 2);
  const data = { '@context': 'https://schema.org', '@type': 'Article', headline: p.titulo, description: p.resumen, datePublished: p.fecha, inLanguage: 'es-AR', mainEntityOfPage: pageUrl(config.url, p.slug), publisher: { '@type': 'Organization', name: 'habitual' } };
  await out(`website/notas/${p.slug}.html`, page({
    title: `${p.titulo} | habitual`, description: p.resumen, path: `notas/${p.slug}.html`, base: '../', type: 'article',
    extra: `\n  <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
    body: `
    <article>
      <header class="wrap">
        <span class="tag">${TEMAS[p.tema]}</span>
        <h1>${e(p.titulo)}</h1>
        <p class="lead">${e(p.resumen)}</p>
        <time datetime="${p.fecha}">${date(p.fecha)}</time>
      </header>${p.imagen ? `
      <figure class="wrap"><img src="../assets/photos/${e(p.imagen)}" alt="" width="1000" height="1000"><figcaption>Fotomontaje</figcaption></figure>` : ''}
      <div class="prose">
${toHtml(p.cuerpo)}
      </div>
    </article>${others.length ? `
    <aside class="wrap more"><h2>Seguí leyendo</h2><ul class="cards two">${others.map((o) => card(o, '../')).join('')}</ul></aside>` : ''}`,
  }));
}

await out('website/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Notas de habitual</title><link>${config.url}</link><description>Baños secos, compost y uso del agua.</description><language>es-AR</language>
${pieces.map((p) => `<item><title>${e(p.titulo)}</title><link>${pageUrl(config.url, p.slug)}</link><guid>${pageUrl(config.url, p.slug)}</guid><pubDate>${new Date(p.fecha).toUTCString()}</pubDate><description>${e(p.resumen)}</description></item>`).join('\n')}
</channel></rss>
`);
await out('website/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[config.url, new URL('notas.html', config.url).href, ...pieces.map((p) => pageUrl(config.url, p.slug))].map((u) => `<url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);
await cp(new URL('website/style.css', root), new URL('dist/website/style.css', root));
for (const file of await readdir(new URL('content/studio/', root))) await cp(new URL(`content/studio/${file}`, root), new URL(`dist/studio/${file}`, root));
await cp(new URL('content/format.mjs', root), new URL('dist/studio/format.mjs', root));
await out('studio/config.json', JSON.stringify({ url: config.url, repo: config.repo, rama: config.rama, fotos: photos }));

console.log(`Listo: ${pieces.length} notas en dist/website y el estudio en dist/studio`);
