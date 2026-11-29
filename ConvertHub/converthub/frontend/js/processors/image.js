import { baseName, extOf, loadScript } from '../util.js';

const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
const MAX_PIXELS = 100e6;

async function readSvg(file, targetW) {
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName !== 'svg') throw new Error('Некорректный SVG-файл.');
  const num = (a) => { const v = svg.getAttribute(a); return v && !v.endsWith('%') ? parseFloat(v) : NaN; };
  let w = num('width'), h = num('height');
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (!(w > 0) || !(h > 0)) { if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { w = vb[2]; h = vb[3]; } else { w = 1024; h = 1024; } }
  if (targetW > 0) { h = (h * targetW) / w; w = targetW; }
  svg.setAttribute('width', w); svg.setAttribute('height', h);
  if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
}

async function load(file, o = {}) {
  const blob = extOf(file.name) === 'svg' ? await readSvg(file, +o.width || 0) : file;
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Error(`Не удалось прочитать изображение «${file.name}». Файл повреждён или формат не поддерживается браузером.`); });
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function canvasOf(img, sx, sy, sw, sh, dw, dh, flatten) {
  if (dw * dh > MAX_PIXELS) throw new Error('Изображение слишком большое для обработки в браузере.');
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(dw)); c.height = Math.max(1, Math.round(dh));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (flatten) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

async function encode(canvas, fmt, quality) {
  const mime = MIME[fmt];
  const blob = await new Promise((r) => canvas.toBlob(r, mime, fmt === 'png' ? undefined : Math.min(1, Math.max(0.1, quality / 100))));
  if (!blob) throw new Error('Не удалось закодировать изображение (слишком большой размер?).');
  if (blob.type !== mime) throw new Error(`Ваш браузер не умеет сохранять в формат ${fmt.toUpperCase()}. Попробуйте другой браузер.`);
  return blob;
}

const srcFormat = (f) => { const e = extOf(f.name); return e === 'jpeg' ? 'jpg' : e === 'png' || e === 'webp' || e === 'jpg' ? e : 'png'; };
async function each(files, ctx, fn) {
  const out = [];
  for (let i = 0; i < files.length; i++) { ctx.progress((i / files.length) * 100, `Файл ${i + 1} из ${files.length}…`); out.push(...(await fn(files[i]))); }
  return out;
}
const sizeNote = (before, after) => { const d = Math.round((1 - after / before) * 100); return d > 0 ? `меньше на ${d}%` : 'файл не уменьшился — оставьте оригинал'; };

export const convert = (files, o, ctx, { to }) => each(files, ctx, async (f) => {
  const img = await load(f, o); const w = img.naturalWidth, h = img.naturalHeight;
  const blob = await encode(canvasOf(img, 0, 0, w, h, w, h, to === 'jpg'), to, +o.quality || 92);
  return [{ name: `${baseName(f.name)}.${to}`, blob, note: `${w}×${h}` }];
});

export const heic = (files, o, ctx) => each(files, ctx, async (f) => {
  await loadScript('/vendor/heic2any/heic2any.min.js');
  let res; try { res = await window.heic2any({ blob: f, toType: 'image/jpeg', quality: (+o.quality || 90) / 100 }); } catch (e) { throw new Error(`Не удалось прочитать HEIC «${f.name}».`); }
  return [].concat(res).map((blob, i, a) => ({ name: `${baseName(f.name)}${a.length > 1 ? '-' + (i + 1) : ''}.jpg`, blob }));
});

export const compress = (files, o, ctx) => each(files, ctx, async (f) => {
  const img = await load(f); const w = img.naturalWidth, h = img.naturalHeight;
  const blob = await encode(canvasOf(img, 0, 0, w, h, w, h, o.format === 'jpg'), o.format, +o.quality);
  return [{ name: `${baseName(f.name)}-compressed.${o.format}`, blob, note: sizeNote(f.size, blob.size) }];
});

export const resize = (files, o, ctx) => each(files, ctx, async (f) => {
  const img = await load(f); const W = +o.width || 0, H = +o.height || 0;
  if (!W && !H) throw new Error('Укажите ширину или высоту.');
  const w = Math.max(1, W || Math.round((img.naturalWidth * H) / img.naturalHeight)), h = Math.max(1, H || Math.round((img.naturalHeight * W) / img.naturalWidth)); // не меньше 1 px — как и у холста
  const fmt = o.format === 'same' ? srcFormat(f) : o.format;
  const blob = await encode(canvasOf(img, 0, 0, img.naturalWidth, img.naturalHeight, w, h, fmt === 'jpg'), fmt, 92);
  return [{ name: `${baseName(f.name)}-${w}x${h}.${fmt}`, blob, note: `${img.naturalWidth}×${img.naturalHeight} → ${w}×${h}` }];
});

export const crop = (files, o, ctx) => each(files, ctx, async (f) => {
  const img = await load(f); const W = img.naturalWidth, H = img.naturalHeight;
  const x = (W * +o.x) / 100, y = (H * +o.y) / 100, w = Math.min((W * +o.w) / 100, W - x), h = Math.min((H * +o.h) / 100, H - y);
  if (!(w >= 1 && h >= 1)) throw new Error('Область обрезки пуста — уменьшите отступы.');
  const fmt = srcFormat(f);
  const blob = await encode(canvasOf(img, x, y, w, h, w, h, fmt === 'jpg'), fmt, 92);
  return [{ name: `${baseName(f.name)}-crop.${fmt}`, blob, note: `${Math.round(w)}×${Math.round(h)}` }];
});

// для pdf-модуля (JPG/PNG/WEBP -> JPEG)
export async function toJpegBytes(file) {
  const img = await load(file); const w = img.naturalWidth, h = img.naturalHeight;
  const blob = await encode(canvasOf(img, 0, 0, w, h, w, h, true), 'jpg', 92);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}
