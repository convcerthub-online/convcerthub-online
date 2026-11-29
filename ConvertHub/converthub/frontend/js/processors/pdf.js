import { baseName, extOf, loadScript, parseRanges } from '../util.js';
import { toJpegBytes } from './image.js';

const readBytes = async (f) => new Uint8Array(await f.arrayBuffer());
const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });
let libP, jsP;
const lib = () => (libP ||= import('/vendor/pdf-lib/pdf-lib.esm.min.js'));
async function pdfjs() {
  if (!jsP) jsP = import('/vendor/pdfjs/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs'; return m; });
  return jsP;
}
async function openLib(file) {
  const { PDFDocument } = await lib();
  try { return await PDFDocument.load(await readBytes(file)); }
  catch (e) { throw new Error(/encrypt/i.test(e.message) ? `«${file.name}» защищён паролем — снимите защиту и повторите.` : `Не удалось открыть «${file.name}»: файл повреждён или не является PDF.`); }
}
async function openJs(file) {
  const m = await pdfjs();
  try { return await m.getDocument({ data: await readBytes(file), isEvalSupported: false, cMapUrl: '/vendor/pdfjs-cmaps/', cMapPacked: true, standardFontDataUrl: '/vendor/pdfjs-fonts/' }).promise; }
  catch (e) { throw new Error(e.name === 'PasswordException' ? `«${file.name}» защищён паролем.` : `Не удалось открыть «${file.name}»: файл повреждён.`); }
}
async function subset(src, pages /* 1-based */) {
  const { PDFDocument } = await lib(); const out = await PDFDocument.create();
  (await out.copyPages(src, pages.map((p) => p - 1))).forEach((p) => out.addPage(p));
  return out.save();
}

export async function merge(files, o, ctx) {
  const { PDFDocument } = await lib(); const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    ctx.progress((i / files.length) * 100, `Файл ${i + 1} из ${files.length}…`);
    const d = await openLib(files[i]);
    (await out.copyPages(d, d.getPageIndices())).forEach((p) => out.addPage(p));
  }
  return [{ name: 'merged.pdf', blob: pdfBlob(await out.save()), note: `${out.getPageCount()} стр.` }];
}

export async function split(files, o, ctx) {
  const f = files[0], d = await openLib(f), n = d.getPageCount(), base = baseName(f.name);
  const parts = o.ranges.trim() ? o.ranges.split(',').map((s) => s.trim()).filter(Boolean) : Array.from({ length: n }, (_, i) => String(i + 1));
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    ctx.progress((i / parts.length) * 100, `Часть ${i + 1} из ${parts.length}…`);
    out.push({ name: `${base}-${parts[i].replace(/\s/g, '')}.pdf`, blob: pdfBlob(await subset(d, parseRanges(parts[i], n))) });
  }
  return out;
}

export async function deletePages(files, o) {
  const d = await openLib(files[0]), n = d.getPageCount();
  if (!o.ranges.trim()) throw new Error('Укажите страницы для удаления.');
  const del = new Set(parseRanges(o.ranges, n)); const keep = [];
  for (let i = 1; i <= n; i++) if (!del.has(i)) keep.push(i);
  if (!keep.length) throw new Error('Нельзя удалить все страницы.');
  return [{ name: `${baseName(files[0].name)}-edited.pdf`, blob: pdfBlob(await subset(d, keep)), note: `осталось ${keep.length} из ${n} стр.` }];
}

export async function extractPages(files, o) {
  const d = await openLib(files[0]), n = d.getPageCount();
  if (!o.ranges.trim()) throw new Error('Укажите страницы для извлечения.');
  const keep = parseRanges(o.ranges, n);
  return [{ name: `${baseName(files[0].name)}-extract.pdf`, blob: pdfBlob(await subset(d, keep)), note: `${keep.length} стр.` }];
}

async function renderPage(page, scale) {
  const vp = page.getViewport({ scale }); const c = document.createElement('canvas');
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: g, viewport: vp }).promise; return c;
}
const toBlob = (c, mime, q) => new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('Не удалось получить изображение страницы'))), mime, q));

export async function toImages(files, o, ctx, { to }) {
  const doc = await openJs(files[0]), base = baseName(files[0].name), out = [];
  for (let i = 1; i <= doc.numPages; i++) {
    ctx.progress(((i - 1) / doc.numPages) * 100, `Страница ${i} из ${doc.numPages}…`);
    const c = await renderPage(await doc.getPage(i), +o.scale || 2);
    out.push({ name: `${base}-page-${i}.${to}`, blob: await toBlob(c, to === 'jpg' ? 'image/jpeg' : 'image/png', 0.92) });
    c.width = c.height = 0;
  }
  return out;
}

export async function imagesToPdf(files, o, ctx) {
  const { PDFDocument } = await lib(); const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    ctx.progress((i / files.length) * 100, `Изображение ${i + 1} из ${files.length}…`);
    const f = files[i], e = extOf(f.name); let img;
    if (e === 'png') img = await out.embedPng(await readBytes(f));
    else if (e === 'jpg' || e === 'jpeg') img = await out.embedJpg(await readBytes(f));
    else img = await out.embedJpg((await toJpegBytes(f)).bytes);
    const page = out.addPage([img.width * 0.75, img.height * 0.75]); // 96 dpi → pt
    page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  }
  return [{ name: files.length === 1 ? `${baseName(files[0].name)}.pdf` : 'images.pdf', blob: pdfBlob(await out.save()), note: `${files.length} стр.` }];
}

// Результат сжатия никогда не больше исходного файла: если лучше не получилось — возвращаем оригинал без изменений.
const pct = (a, b) => Math.round((1 - a / b) * 100);
function smallest(f, base, bytes, note) {
  if (bytes.length < f.size) return [{ name: `${base}-compressed.pdf`, blob: pdfBlob(bytes), note: `${note}: меньше на ${Math.max(1, pct(bytes.length, f.size))}%` }];
  return [{ name: `${base}-compressed.pdf`, blob: pdfBlob(f), note: 'файл уже оптимален: сжатие не уменьшило бы его, поэтому возвращён исходный файл без изменений' }];
}

export async function compress(files, o, ctx) {
  const f = files[0], base = baseName(f.name);
  let light = null; // оптимизация структуры (всегда считаем как запасной вариант)
  try { light = await (await openLib(f)).save({ useObjectStreams: true }); } catch (e) { if (o.mode === 'light') throw e; }
  if (o.mode === 'light') return smallest(f, base, light, 'оптимизация структуры');
  // Сильное сжатие: страницы превращаются в изображения (текст перестаёт быть выделяемым)
  const { PDFDocument } = await lib(); const doc = await openJs(f), out = await PDFDocument.create();
  for (let i = 1; i <= doc.numPages; i++) {
    ctx.progress(((i - 1) / doc.numPages) * 100, `Страница ${i} из ${doc.numPages}…`);
    const page = await doc.getPage(i), base1 = page.getViewport({ scale: 1 });
    const c = await renderPage(page, 1.5);
    const img = await out.embedJpg(new Uint8Array(await (await toBlob(c, 'image/jpeg', (+o.quality || 60) / 100)).arrayBuffer()));
    out.addPage([base1.width, base1.height]).drawImage(img, { x: 0, y: 0, width: base1.width, height: base1.height });
    c.width = c.height = 0;
  }
  const strong = await out.save();
  // Берём то, что получилось меньше всего. Если растрование не помогло, текст остаётся выделяемым.
  if (strong.length < Math.min(f.size, light ? light.length : Infinity)) return smallest(f, base, strong, 'страницы превращены в изображения');
  if (light && light.length < f.size) return smallest(f, base, light, 'растрование не дало выигрыша, применена оптимизация структуры (текст остался выделяемым)');
  return smallest(f, base, strong, '');
}

const xml = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function toWord(files, o, ctx) {
  await loadScript('/vendor/jszip/jszip.min.js');
  const doc = await openJs(files[0]), paras = [];
  for (let p = 1; p <= doc.numPages; p++) {
    ctx.progress(((p - 1) / doc.numPages) * 100, `Страница ${p} из ${doc.numPages}…`);
    const { items } = await (await doc.getPage(p)).getTextContent();
    let cur = '', lastY = null, lh = 10;
    for (const it of items) {
      if (!it.str && !it.hasEOL) continue;
      const y = it.transform[5]; lh = it.height || lh;
      if (lastY !== null && Math.abs(lastY - y) > 1) { // новая строка
        if (lastY - y > lh * 1.7 || y > lastY) { if (cur.trim()) paras.push({ t: cur.trim() }); cur = ''; } else if (cur && !cur.endsWith(' ')) cur += ' ';
      }
      cur += it.str; lastY = y;
    }
    if (cur.trim()) paras.push({ t: cur.trim() });
    if (p < doc.numPages) paras.push({ br: true });
  }
  if (!paras.some((x) => x.t)) throw new Error('В PDF не найден текстовый слой (возможно, это скан). Для сканов нужен OCR — он в этой версии не реализован.');
  const body = paras.map((x) => (x.br ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : `<w:p><w:r><w:t xml:space="preserve">${xml(x.t)}</w:t></w:r></w:p>`)).join('');
  const z = new window.JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  return [{ name: `${baseName(files[0].name)}.docx`, blob, note: 'только текст, без исходной вёрстки' }];
}
