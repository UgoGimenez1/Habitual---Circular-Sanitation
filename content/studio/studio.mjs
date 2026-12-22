import { TEMAS, fileName, serialize, slugify, trackedUrl } from './format.mjs';
import { COLORES, FORMATOS, draw } from './cards.mjs';

const $ = (id) => document.getElementById(id);
const KEY = 'habitual-estudio-v1';
const FIELDS = ['titulo', 'resumen', 'tema', 'fecha', 'cuerpo', 'imagen'];
const FOTOS = { 'montaje_casa_campo.jpg': 'Casa de campo', 'mesa_playa.jpg': 'Playa' };

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const blank = () => ({ id: `${Date.now()}`, titulo: '', resumen: '', tema: 'funcionamiento', fecha: today(), cuerpo: '', imagen: '', formato: 'post', color: 'verde', textos: {} });

const CANALES = {
  instagram: ['Instagram', (p) => `${p.titulo}\n\n${p.resumen}\n\nLa nota completa está en el link de la bio.\n\n#VivirSinRed #BañoSeco`],
  historia: ['Enlace para la historia o la bio', (p, url) => url],
  whatsapp: ['WhatsApp', (p, url) => `*${p.titulo}*\n${p.resumen}\n\n${url}`],
  facebook: ['Facebook', (p, url) => `${p.resumen}\n\nLeé la nota completa: ${url}`],
  linkedin: ['LinkedIn', (p, url) => `${p.titulo}\n\n${p.resumen}\n\nLa nota completa: ${url}`],
};
const SOURCES = { historia: 'instagram' };

const config = await (await fetch('config.json')).json();
let downloads = null; // only needed when the studio runs as a Claude artifact
window.claude?.use?.('downloads').then((d) => { downloads = d; }, () => {});

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage unavailable */ }
if (!state?.pieces?.length) {
  const first = { ...blank(), titulo: '¿Un baño seco tiene olor?', resumen: 'Bien ventilado y con suficiente material seco, no debería. Estas son las tres cosas para revisar.', tema: 'funcionamiento', imagen: 'montaje_casa_campo.jpg',
    cuerpo: 'Si un baño seco tiene olor persistente, algo en el uso o la ventilación necesita un ajuste.\n\n## Tres cosas para revisar\n\n- **Material seco.** Cubrí bien después de cada uso.\n- **Humedad.** Si hay demasiado líquido, sumá material o revisá la separación de orina.\n- **Ventilación.** Fijate que el caño no esté tapado y que el aire circule.\n\nSi el problema sigue, vaciá y limpiá el recipiente antes de volver a usarlo.' };
  state = { current: first.id, pieces: [first] };
}
let ownPhoto = null;
const piece = () => state.pieces.find((p) => p.id === state.current) ?? state.pieces[0];

let timer;
function say(text) {
  $('estado').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { $('estado').textContent = ''; }, 4000);
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { say('No se pudo guardar el borrador en este navegador.'); }
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); say('Copiado.'); } catch { say('No se pudo copiar. Seleccioná el texto a mano.'); }
}

function review(p) {
  const all = `${p.titulo}\n${p.resumen}\n${p.cuerpo}`;
  return [
    !p.titulo.trim() && 'Falta el título.',
    p.titulo.length > 70 && 'El título es largo: probá con menos de 70 caracteres.',
    !p.resumen.trim() && 'Falta el resumen.',
    p.resumen.length > 160 && 'El resumen se va a cortar en buscadores: dejalo en 160 caracteres.',
    !p.fecha && 'Falta la fecha.',
    p.cuerpo.trim().length < 300 && 'La nota es breve. Sumá información que no esté en la publicación.',
    /\p{Extended_Pictographic}/u.test(all) && 'La marca no usa emojis.',
    /salv(á|ar|emos|a) (el|al) planeta|futuro mejor|planeta mejor/i.test(all) && 'Cambiá la promesa general por algo concreto.',
    /(^|\s)\p{Lu}{6,}(?=\s|[.,!?]|$)/mu.test(all) && 'Evitá las palabras en mayúsculas.',
    /\d\s*(%|l\b|litros|kg|m³)/i.test(all) && !/\]\(https?:/.test(p.cuerpo) && 'Hay un dato numérico: sumá un enlace a la fuente.',
  ].filter(Boolean);
}

const images = {};
function brandPhoto(name) {
  images[name] ??= (async () => createImageBitmap(await (await fetch(`assets/photos/${name}`)).blob()))();
  return images[name];
}
let drawing = 0;
async function render() {
  const p = piece();
  const run = ++drawing;
  const canvas = document.createElement('canvas');
  try {
    const foto = ownPhoto ?? (p.imagen ? await brandPhoto(p.imagen) : null);
    await draw(canvas, { ...p, tema: TEMAS[p.tema], foto, montaje: ownPhoto ? '' : p.imagen });
  } catch { return say('No se pudo cargar la imagen.'); }
  if (run !== drawing) return;
  const target = $('lienzo');
  target.width = canvas.width;
  target.height = canvas.height;
  target.getContext('2d').drawImage(canvas, 0, 0);
  target.setAttribute('aria-label', `Vista previa: ${p.titulo || 'sin título'}`);
}

function caption(p, id) {
  const slug = slugify(p.titulo);
  return p.textos[id] ?? CANALES[id][1](p, slug ? trackedUrl(config.url, slug, SOURCES[id] ?? id) : '');
}

function update(skip) {
  const p = piece();
  $('cuenta').textContent = `${p.resumen.length} de 160`;
  const issues = review(p);
  $('revision').replaceChildren(...(issues.length ? issues : ['Lista para publicar.']).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  for (const id of Object.keys(CANALES)) if (id !== skip) $(`texto-${id}`).value = caption(p, id);

  const ready = slugify(p.titulo) && p.resumen.trim() && p.fecha && p.cuerpo.trim();
  const link = $('publicar');
  $('copiar-nota').disabled = !ready;
  if (ready) {
    const base = `${config.repo}/new/${config.rama}?filename=${encodeURIComponent(`content/published/${fileName(p)}`)}`;
    const full = `${base}&value=${encodeURIComponent(serialize(p))}`;
    const long = full.length > 7000;
    link.href = long ? base : full;
    $('aviso').textContent = long ? 'La nota es larga: copiala primero y pegala en GitHub.' : 'Al guardar, la nota queda pública en el repositorio. Aparece en el sitio cuando se vuelve a generar.';
  } else {
    link.removeAttribute('href');
    $('aviso').textContent = 'Completá título, resumen, fecha y texto para publicar.';
  }
  $('borradores').replaceChildren(...state.pieces.map((x) => new Option(x.titulo || 'Sin título', x.id, false, x.id === p.id)));
}

function load() {
  const p = piece();
  for (const f of FIELDS) $(f).value = p[f];
  for (const group of ['formato', 'color']) document.querySelector(`input[name="${group}"][value="${p[group]}"]`).checked = true;
  ownPhoto = null;
  $('subir').value = '';
  update();
  render();
}

for (const [id, name] of Object.entries(TEMAS)) $('tema').add(new Option(name, id));
$('imagen').add(new Option('Sin foto', ''));
for (const f of config.fotos) $('imagen').add(new Option(FOTOS[f] ?? f, f));
for (const [box, group, options] of [['formatos', 'formato', FORMATOS], ['colores', 'color', COLORES]]) {
  for (const [value, { nombre }] of Object.entries(options)) {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: group, value });
    input.addEventListener('change', () => { piece()[group] = value; save(); render(); });
    label.append(input, Object.assign(document.createElement('span'), { textContent: nombre }));
    $(box).append(label);
  }
}
for (const [id, [name]] of Object.entries(CANALES)) {
  const box = Object.assign(document.createElement('div'), { className: 'channel' });
  const head = document.createElement('div');
  const area = Object.assign(document.createElement('textarea'), { id: `texto-${id}`, rows: id === 'historia' ? 3 : 6 });
  const button = Object.assign(document.createElement('button'), { className: 'link', textContent: 'Copiar' });
  button.setAttribute('aria-label', `Copiar ${name}`);
  button.addEventListener('click', () => copy(area.value));
  // An edited caption is kept; clearing it brings back the automatic one.
  area.addEventListener('input', () => {
    if (area.value.trim()) piece().textos[id] = area.value;
    else delete piece().textos[id];
    save();
  });
  area.addEventListener('blur', () => update());
  head.append(Object.assign(document.createElement('label'), { htmlFor: area.id, textContent: name }), button);
  box.append(head, area);
  $('canales').append(box);
}

$('form').addEventListener('submit', (e) => e.preventDefault());
for (const f of FIELDS) $(f).addEventListener('input', () => {
  piece()[f] = $(f).value;
  if (f === 'imagen') { ownPhoto = null; $('subir').value = ''; }
  save();
  update();
  render();
});
$('subir').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  try { ownPhoto = file ? await createImageBitmap(file) : null; } catch { ownPhoto = null; e.target.value = ''; say('No se pudo abrir esa foto. Probá con JPG o PNG.'); }
  render();
});
$('borradores').addEventListener('change', (e) => { state.current = e.target.value; save(); load(); });
$('nuevo').addEventListener('click', () => {
  const p = blank();
  state.pieces.unshift(p);
  state.current = p.id;
  save();
  load();
  $('titulo').focus();
});
let armed = 0;
$('borrar').addEventListener('click', () => {
  if (Date.now() - armed > 4000) { armed = Date.now(); return say('Tocá Eliminar otra vez para borrar este borrador.'); }
  armed = 0;
  state.pieces = state.pieces.filter((p) => p !== piece());
  if (!state.pieces.length) state.pieces.push(blank());
  state.current = state.pieces[0].id;
  save();
  load();
  say('Borrador eliminado.');
});
$('copiar-nota').addEventListener('click', () => copy(serialize(piece())));
$('png').addEventListener('click', async () => {
  const p = piece();
  const blob = await new Promise((done) => $('lienzo').toBlob(done, 'image/png'));
  const filename = `${slugify(p.titulo) || 'habitual'}-${p.formato}.png`;
  try {
    if (downloads) await downloads.save({ filename, data: blob });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch { say('La imagen no se descargó.'); }
});

load();
