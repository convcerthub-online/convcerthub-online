import { baseName, loadScript, safeName, safePath } from '../util.js';
const MAX_ENTRIES = 2000, MAX_TOTAL = 1024 * 1048576;
export const cleanPath = safePath;
const BOMB = 'Распакованный размер превышает 1 ГБ — архив отклонён (защита от zip-бомб).';

export async function createZip(files, o, ctx) {
  await loadScript('/vendor/jszip/jszip.min.js');
  const z = new window.JSZip(), used = new Set();
  for (const f of files) {
    let n = safeName(f.name), i = 1; while (used.has(n)) n = n.replace(/(\.[^.]*)?$/, `-${i++}$1`);
    used.add(n); z.file(n, f);
  }
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }, (m) => ctx.progress(m.percent, 'Упаковка…'));
  return [{ name: files.length === 1 ? `${baseName(files[0].name)}.zip` : 'archive.zip', blob, note: `${files.length} файл(ов)` }];
}

export async function unzip(files, o, ctx) {
  // Основной путь — чтение по оглавлению ZIP: размеры известны ДО распаковки, а записи с одинаковыми
  // «очищенными» именами (x.txt и ../x.txt) не склеиваются, как это делает JSZip.
  const central = await readCentral(files[0]).catch(() => null);
  if (central) {
    if (!central.length) throw new Error('Архив пуст.');
    return unzipManual(files[0], central, ctx);
  }
  // Запасной путь (нестандартный ZIP, оглавление не прочиталось): JSZip
  await loadScript('/vendor/jszip/jszip.min.js');
  let z; try { z = await window.JSZip.loadAsync(files[0]); } catch { throw new Error('Не удалось открыть ZIP: файл повреждён или защищён паролем.'); }
  const entries = Object.values(z.files).filter((e) => !e.dir);
  if (!entries.length) throw new Error('Архив пуст.');
  if (entries.length > MAX_ENTRIES) throw new Error(`В архиве слишком много файлов (${entries.length}). Лимит — ${MAX_ENTRIES}.`);
  let declared = 0; for (const e of entries) { declared += (e._data && e._data.uncompressedSize) || 0; if (declared > MAX_TOTAL) throw new Error(BOMB); }
  const out = []; let total = 0;
  for (let i = 0; i < entries.length; i++) {
    ctx.progress((i / entries.length) * 100, `Распаковка ${i + 1} из ${entries.length}…`);
    const blob = await entries[i].async('blob'); total += blob.size;
    if (total > MAX_TOTAL) throw new Error(BOMB);
    out.push({ name: cleanPath(entries[i].name) || `file-${i}`, blob });
  }
  return out;
}

// ---------- Чтение ZIP по оглавлению ----------
const u16 = (v, o) => v.getUint16(o, true), u32 = (v, o) => v.getUint32(o, true), u64 = (v, o) => Number(v.getBigUint64(o, true));
async function readCentral(file) {
  const tailLen = Math.min(file.size, 65557 + 22 + 20), tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
  let e = -1; for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { e = i; break; }
  if (e < 0) return null;
  let count = u16(tail, e + 10), cdSize = u32(tail, e + 12), cdOff = u32(tail, e + 16);
  if ((count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) && e >= 20 && u32(tail, e - 20) === 0x07064b50) { // ZIP64
    const rec = u64(tail, e - 20 + 8), z = new DataView(await file.slice(rec, rec + 56).arrayBuffer());
    if (u32(z, 0) !== 0x06064b50) return null; count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48);
  }
  if (cdOff + cdSize > file.size || count > 1e6) return null;
  const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer()), bytes = new Uint8Array(cd.buffer), out = [];
  for (let p = 0, n = 0; n < count; n++) {
    if (p + 46 > cd.byteLength || u32(cd, p) !== 0x02014b50) return null;
    const flags = u16(cd, p + 8), method = u16(cd, p + 10); let csize = u32(cd, p + 20), usize = u32(cd, p + 24), offset = u32(cd, p + 42);
    const nl = u16(cd, p + 28), xl = u16(cd, p + 30), cl = u16(cd, p + 32), nameBytes = bytes.subarray(p + 46, p + 46 + nl);
    for (let x = p + 46 + nl, end = x + xl; x + 4 <= end;) { // zip64-поля идут по порядку только для значений 0xFFFFFFFF
      const id = u16(cd, x), sz = u16(cd, x + 2); let q = x + 4;
      if (id === 1) { if (usize === 0xffffffff) { usize = u64(cd, q); q += 8; } if (csize === 0xffffffff) { csize = u64(cd, q); q += 8; } if (offset === 0xffffffff) offset = u64(cd, q); }
      x += 4 + sz;
    }
    let name; try { name = new TextDecoder('utf-8', { fatal: true }).decode(nameBytes); } catch { name = new TextDecoder('ibm866').decode(nameBytes); }
    if (!name.endsWith('/')) out.push({ name, flags, method, csize, usize, offset });
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function extractEntry(file, e, budget) {
  if (e.flags & 1) throw new Error('Не удалось открыть ZIP: файл защищён паролем.');
  const lh = new DataView(await file.slice(e.offset, e.offset + 30).arrayBuffer());
  if (lh.byteLength < 30 || u32(lh, 0) !== 0x04034b50) throw new Error('Не удалось открыть ZIP: файл повреждён.');
  const start = e.offset + 30 + u16(lh, 26) + u16(lh, 28), raw = file.slice(start, start + e.csize);
  if (e.method === 0) { budget.used += raw.size; if (budget.used > MAX_TOTAL) throw new Error(BOMB); return raw; }
  if (e.method !== 8) throw new Error('Не удалось открыть ZIP: метод сжатия не поддерживается.');
  const reader = raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let size = 0;
  for (; ;) { // потоковая распаковка со счётчиком: превышение лимита останавливает работу, не раздувая память
    const { done, value } = await reader.read().catch(() => { throw new Error('Не удалось открыть ZIP: файл повреждён.'); });
    if (done) break; size += value.length; budget.used += value.length;
    if (budget.used > MAX_TOTAL) { reader.cancel().catch(() => { }); throw new Error(BOMB); }
    if (size > e.usize) { reader.cancel().catch(() => { }); throw new Error('Архив повреждён или подделан: размер файла не совпадает с заголовком.'); }
    parts.push(value);
  }
  return new Blob(parts);
}
async function unzipManual(file, list, ctx) {
  if (list.length > MAX_ENTRIES) throw new Error(`В архиве слишком много файлов (${list.length}). Лимит — ${MAX_ENTRIES}.`);
  let sum = 0; for (const e of list) { sum += e.usize; if (e.usize > MAX_TOTAL || sum > MAX_TOTAL) throw new Error(BOMB); } // размер из заголовка — ДО распаковки
  const budget = { used: 0 }, out = [];
  for (let i = 0; i < list.length; i++) {
    ctx.progress((i / list.length) * 100, `Распаковка ${i + 1} из ${list.length}…`);
    out.push({ name: cleanPath(list[i].name) || `file-${i}`, blob: await extractEntry(file, list[i], budget) });
  }
  return out;
}

// RAR и 7Z — через libarchive.js (WebAssembly)
export async function libarchive(files, o, ctx) {
  ctx.progress(1, 'Загрузка модуля распаковки…');
  let Archive;
  try { ({ Archive } = await import('/vendor/libarchive/libarchive.js')); Archive.init({ workerUrl: '/vendor/libarchive/worker-bundle.js' }); }
  catch (e) { throw new Error('Не удалось загрузить libarchive.js. Выполните npm install. ' + (e.message || '')); }
  let ar; try { ar = await Archive.open(files[0]); } catch { throw new Error('Не удалось открыть архив: файл повреждён или формат не поддерживается.'); }
  try {
    if (await ar.hasEncryptedData()) throw new Error('Архив зашифрован паролем — такие архивы не поддерживаются.');
    const list = (await ar.getFilesArray()).filter((x) => x.file && x.file.size >= 0);
    if (!list.length) throw new Error('Архив пуст.');
    if (list.length > MAX_ENTRIES) throw new Error(`В архиве слишком много файлов (${list.length}).`);
    let total = 0; const out = [];
    for (const x of list) {
      const blob = x.file instanceof Blob ? x.file : await x.file.extract(); total += blob.size;
      if (total > MAX_TOTAL) throw new Error('Распакованный размер превышает 1 ГБ — архив отклонён.');
      out.push({ name: cleanPath((x.path || '') + (x.file.name || '')) || 'file', blob });
    }
    return out;
  } finally { try { await ar.close(); } catch { } }
}
