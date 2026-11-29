import { extOf, formatSize, loadScript } from '../util.js';

// ---------- QR ----------
export async function qr(files, o) {
  await loadScript('/vendor/qrcode-generator/qrcode.js');
  const text = o.text.trim(); if (!text) throw new Error('Введите текст или ссылку.');
  const code = window.qrcode(0, o.ecc); code.addData(text, 'Byte');
  try { code.make(); } catch { throw new Error('Текст слишком длинный для QR-кода — сократите его или снизьте уровень коррекции.'); }
  const n = code.getModuleCount(), cell = Math.max(2, Math.min(20, +o.size || 8)), m = 4, s = (n + m * 2) * cell;
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (code.isDark(r, k)) g.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return [{ name: 'qrcode.png', blob, preview: true, note: `${s}×${s}` }];
}

// ---------- Единицы ----------
export const UNITS = {
  length: { mm: ['Миллиметр', 0.001], cm: ['Сантиметр', 0.01], m: ['Метр', 1], km: ['Километр', 1000], in: ['Дюйм', 0.0254], ft: ['Фут', 0.3048], yd: ['Ярд', 0.9144], mi: ['Миля', 1609.344] },
  mass: { mg: ['Миллиграмм', 1e-6], g: ['Грамм', 0.001], kg: ['Килограмм', 1], t: ['Тонна', 1000], oz: ['Унция', 0.028349523125], lb: ['Фунт', 0.45359237] },
  temp: { C: ['Цельсий', 0], F: ['Фаренгейт', 0], K: ['Кельвин', 0] },
  volume: { ml: ['Миллилитр', 0.001], l: ['Литр', 1], m3: ['Куб. метр', 1000], floz: ['Жидк. унция (US)', 0.0295735295625], pt: ['Пинта (US)', 0.473176473], qt: ['Кварта (US)', 0.946352946], gal: ['Галлон (US)', 3.785411784] },
  speed: { ms: ['м/с', 1], kmh: ['км/ч', 1 / 3.6], mph: ['миль/ч', 0.44704], kn: ['Узел', 0.514444444] },
  area: { mm2: ['мм²', 1e-6], cm2: ['см²', 1e-4], m2: ['м²', 1], ha: ['Гектар', 1e4], km2: ['км²', 1e6], in2: ['дюйм²', 6.4516e-4], ft2: ['фут²', 0.09290304], ac: ['Акр', 4046.8564224] },
};
const fmt = (n) => {
  const a = Math.abs(n);
  if (a >= 1e15 || (n !== 0 && a < 1e-6)) return n.toExponential(7).replace(/\.?0+e/, 'e'); // 8 значащих цифр: 6.2137119e-7, а не 6.2e-7
  if (n !== 0 && a < 1) return n.toLocaleString('ru-RU', { maximumSignificantDigits: 8 });     // малые числа — по значащим цифрам
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 8 });
};
const toC = { C: (v) => v, F: (v) => ((v - 32) * 5) / 9, K: (v) => v - 273.15 }, fromC = { C: (v) => v, F: (v) => (v * 9) / 5 + 32, K: (v) => v + 273.15 };
export async function units(files, o) {
  const v = parseFloat(o.value); if (!Number.isFinite(v)) throw new Error('Введите число.');
  let r;
  if (o.kind === 'temp') r = fromC[o.to](toC[o.from](v));
  else { const t = UNITS[o.kind]; r = (v * t[o.from][1]) / t[o.to][1]; }
  const name = (k) => UNITS[o.kind][k][0];
  return [{ text: `${fmt(v)} ${name(o.from)} = ${fmt(r)} ${name(o.to)}` }];
}

// ---------- Размер файлов ----------
export async function filesize(files, o) {
  const v = parseFloat(o.value); if (!(v >= 0)) throw new Error('Введите неотрицательное число.');
  const base = +o.base, names = ['B', 'KB', 'MB', 'GB', 'TB'], bytes = v * base ** names.indexOf(o.unit);
  const ru = { B: 'Б', KB: 'КБ', MB: 'МБ', GB: 'ГБ', TB: 'ТБ' };
  return [{ text: names.map((u, i) => `${fmt(bytes / base ** i).padStart(18)}  ${ru[u]}`).join('\n') }];
}

// ---------- Пароли ----------
const rnd = (n) => { const max = Math.floor(2 ** 32 / n) * n; let x; do { x = crypto.getRandomValues(new Uint32Array(1))[0]; } while (x >= max); return x % n; };
export async function password(files, o) {
  const len = Math.max(8, Math.min(128, +o.len || 16));
  const sets = ['abcdefghijklmnopqrstuvwxyz']; if (o.upper === '1') sets.push('ABCDEFGHIJKLMNOPQRSTUVWXYZ'); if (o.digits === '1') sets.push('0123456789'); if (o.symbols === '1') sets.push('!@#$%^&*()-_=+[]{};:,.?');
  const pool = sets.join(''), chars = sets.map((s) => s[rnd(s.length)]);
  while (chars.length < len) chars.push(pool[rnd(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return [{ text: chars.join(''), copy: true, note: `≈ ${Math.round(len * Math.log2(pool.length))} бит энтропии. Генерация выполнена локально, пароль никуда не отправляется.` }];
}

// ---------- Метаданные ----------
const EXIF_TAGS = { 0x010f: 'Производитель', 0x0110: 'Модель', 0x0131: 'Программа', 0x0132: 'Дата изменения', 0x9003: 'Дата съёмки', 0x829a: 'Выдержка', 0x829d: 'Диафрагма', 0x8827: 'ISO', 0x920a: 'Фокусное расстояние' };
async function exif(file) {
  const v = new DataView(await file.slice(0, 262144).arrayBuffer()); if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return null;
  let off = 2;
  while (off + 4 < v.byteLength) {
    const mk = v.getUint16(off), len = v.getUint16(off + 2);
    if (mk === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return tiff(v, off + 10);
    if ((mk & 0xff00) !== 0xff00) break; off += 2 + len;
  }
  return null;
}
function tiff(v, base) {
  const le = v.getUint16(base) === 0x4949, u16 = (o) => v.getUint16(base + o, le), u32 = (o) => v.getUint32(base + o, le), out = {};
  const ifd = (o, depth = 0) => {
    if (depth > 2 || base + o + 2 > v.byteLength) return;
    for (let i = 0, n = u16(o); i < n; i++) {
      const e = o + 2 + i * 12; if (base + e + 12 > v.byteLength) return;
      const tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      if (tag === 0x8769) ifd(u32(e + 8), depth + 1);
      else if (tag === 0x8825) out['GPS'] = 'присутствуют координаты съёмки!';
      else if (EXIF_TAGS[tag]) {
        const p = type === 2 && cnt > 4 ? u32(e + 8) : e + 8; let val;
        if (type === 2) { let s = ''; for (let k = 0; k < cnt - 1 && base + p + k < v.byteLength; k++) s += String.fromCharCode(v.getUint8(base + p + k)); val = s.trim(); }
        else if (type === 3) val = u16(e + 8); else if (type === 5) { const q = u32(e + 8); val = (u32(q) / u32(q + 4)).toFixed(3).replace(/\.?0+$/, ''); } else continue;
        out[EXIF_TAGS[tag]] = val;
      }
    }
  };
  ifd(u32(4)); return out;
}
const mediaInfo = (file, tag) => new Promise((res) => {
  const el = document.createElement(tag), url = URL.createObjectURL(file); const done = (r) => { URL.revokeObjectURL(url); res(r); };
  el.preload = 'metadata'; el.onloadedmetadata = () => done({ dur: el.duration, w: el.videoWidth, h: el.videoHeight }); el.onerror = () => done(null); el.src = url; setTimeout(() => done(null), 8000);
});
export async function metadata(files) {
  const f = files[0], e = extOf(f.name), L = [];
  const row = (k, v) => L.push(`${k.padEnd(22)}${v}`);
  row('Имя', f.name); row('Размер', `${formatSize(f.size)} (${f.size.toLocaleString('ru-RU')} байт)`); row('Тип (браузер)', f.type || '—'); row('Расширение', e ? '.' + e : '—');
  row('Изменён', new Date(f.lastModified).toLocaleString('ru-RU'));
  const T = f.type || '';
  if (T.startsWith('image/') && e !== 'svg') {
    try { const b = await createImageBitmap(f); row('Размеры', `${b.width}×${b.height} px`); b.close(); } catch {}
    if (e === 'jpg' || e === 'jpeg') { const x = await exif(f).catch(() => null); if (x && Object.keys(x).length) { L.push('', 'EXIF:'); Object.entries(x).forEach(([k, v]) => row('  ' + k, v)); } else row('EXIF', 'не найдено'); }
  } else if (T.startsWith('video/') || T.startsWith('audio/')) {
    const m = await mediaInfo(f, T.startsWith('video/') ? 'video' : 'audio');
    if (m) { if (isFinite(m.dur)) row('Длительность', `${Math.floor(m.dur / 60)} мин ${Math.round(m.dur % 60)} с`); if (m.w) row('Разрешение', `${m.w}×${m.h}`); } else row('Медиа', 'браузер не смог прочитать метаданные');
  } else if (e === 'pdf') {
    try {
      const m = await import('/vendor/pdfjs/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
      const d = await m.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise, i = (await d.getMetadata()).info || {};
      row('Страниц', d.numPages); ['Title', 'Author', 'Subject', 'Creator', 'Producer', 'CreationDate', 'PDFFormatVersion'].forEach((k) => i[k] && row(k, i[k]));
    } catch { row('PDF', 'не удалось прочитать (повреждён или защищён паролем)'); }
  }
  return [{ text: L.join('\n') }];
}
