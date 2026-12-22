// Draws the branded social images. Sizes are in pixels.
export const FORMATOS = {
  post: { nombre: 'Publicación', w: 1080, h: 1350, top: 84, bottom: 84 },
  story: { nombre: 'Historia', w: 1080, h: 1920, top: 250, bottom: 340 }, // clear of Instagram's own controls
  link: { nombre: 'Enlace', w: 1200, h: 630, top: 64, bottom: 64 },
};
export const COLORES = {
  verde: { nombre: 'Verde', bg: '#004f3e', fg: '#f7f2e3', shape: '#008264', mark: '#beffaa' },
  lima: { nombre: 'Lima', bg: '#beffaa', fg: '#004f3e', shape: '#9be196', mark: '#004f3e' },
  crema: { nombre: 'Crema', bg: '#ffe6b9', fg: '#5f3c3c', shape: '#f7f2e3', mark: '#5f3c3c' },
};

const marks = {};
async function mark(name, color) {
  const key = name + color;
  marks[key] ??= (async () => {
    const svg = await (await fetch(`assets/logos/${name}.svg`)).text();
    const [, w, h] = svg.match(/viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/);
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('#004f3e', color).replace('<svg', `<svg width="${w}" height="${h}"`));
    await img.decode();
    return img;
  })();
  return marks[key];
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return [...lines, line];
}

function fit(ctx, text, width, height, size) {
  for (; ; size -= 2) {
    ctx.font = `700 ${size}px Poppins, sans-serif`;
    ctx.letterSpacing = `${-0.02 * size}px`;
    const lines = wrap(ctx, text, width);
    const fits = lines.length * size * 1.1 <= height && lines.every((l) => ctx.measureText(l).width <= width);
    if (fits || size <= 28) return { lines, size };
  }
}

export async function draw(canvas, { formato, color, titulo, tema, foto, montaje }) {
  const f = FORMATOS[formato];
  const c = COLORES[color];
  const [logo, icon] = await Promise.all([mark('habitual', c.mark), mark('icon', c.mark), document.fonts.load('700 20px Poppins'), document.fonts.load('600 20px Poppins')]);
  const wide = formato === 'link';
  const pad = wide ? 64 : 84;
  canvas.width = f.w;
  canvas.height = f.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, f.w, f.h);

  const logoH = wide ? 54 : 72;
  ctx.drawImage(logo, pad, f.top, logoH * (logo.width / logo.height), logoH);

  const artW = wide ? 380 : 600;
  const textW = wide ? f.w - pad * 2 - artW - 48 : f.w - pad * 2;
  const titleY = f.top + logoH + (wide ? 52 : 76);
  const footH = wide ? 60 : 0;
  const titleH = wide ? f.h - f.bottom - footH - titleY - 20 : f.h * (formato === 'story' ? 0.24 : 0.32);
  const { lines, size } = fit(ctx, titulo || 'Tu título', textW, titleH, wide ? 72 : 108);
  ctx.fillStyle = c.fg;
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, pad, titleY + i * size * 1.1));
  ctx.letterSpacing = '0px';

  // The arch echoes the Mini; the quarter circle comes from the brand manual.
  const artX = f.w - pad - artW;
  if (foto) {
    const top = wide ? f.top : titleY + lines.length * size * 1.1 + 64;
    const h = f.h - top;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(artX, top, artW, h + 2, [artW / 2, artW / 2, 0, 0]);
    ctx.clip();
    const s = Math.max(artW / foto.width, h / foto.height);
    const focus = montaje === 'montaje_casa_campo.jpg' ? 0.1 : montaje === 'mesa_playa.jpg' ? 0.9 : 0.5;
    ctx.drawImage(foto, artX - (foto.width * s - artW) * focus, top - (foto.height * s - h) / 2, foto.width * s, foto.height * s);
    ctx.restore();
    if (montaje) {
      ctx.font = `600 ${wide ? 16 : 22}px Poppins, sans-serif`;
      const w = ctx.measureText('Fotomontaje').width + 36;
      const y = f.h - (formato === 'story' ? f.bottom : wide ? 52 : 76);
      ctx.fillStyle = '#f7f2e3';
      ctx.beginPath();
      ctx.roundRect(artX + artW - w - 20, y, w, wide ? 32 : 44, 22);
      ctx.fill();
      ctx.fillStyle = '#004f3e';
      ctx.fillText('Fotomontaje', artX + artW - w - 2, y + (wide ? 9 : 12));
    }
  } else {
    const r = wide ? 430 : formato === 'story' ? 860 : 640;
    ctx.fillStyle = c.shape;
    ctx.beginPath();
    ctx.moveTo(f.w, f.h);
    ctx.arc(f.w, f.h, r, Math.PI, Math.PI * 1.5);
    ctx.fill();
    const iw = r * 0.42;
    const ih = iw * (icon.height / icon.width);
    ctx.drawImage(icon, f.w - iw - r * 0.16, f.h - ih - (formato === 'story' ? f.bottom : r * 0.14), iw, ih);
  }

  const small = wide ? 24 : 34;
  ctx.fillStyle = c.fg;
  ctx.font = `600 ${small}px Poppins, sans-serif`;
  const foot = wide ? [tema] : foto ? wrap(ctx, tema, artX - pad - 24) : [tema];
  foot.forEach((l, i) => ctx.fillText(l, pad, f.h - f.bottom - (foot.length - i) * small * 1.3));
}
