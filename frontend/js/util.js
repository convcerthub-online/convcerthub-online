// Общие утилиты
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c]);
export const extOf = (name) => { const m = /\.([^.\\/]+)$/.exec(String(name)); return m ? m[1].toLowerCase() : ''; };
export const baseName = (name) => String(name).replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '') || 'file';
// Имена, зарезервированные в Windows (CON, NUL, COM1… — в том числе с расширением: CON.txt)
const WIN_RESERVED = /^(con|prn|aux|nul|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])$/i;
// Безопасное имя файла (без путей, управляющих символов и зарезервированных имён Windows)
export const safeName = (name) => {
  const n = String(name).replace(/^.*[\\/]/, '').replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/^\.+/, '').slice(0, 180) || 'file';
  return WIN_RESERVED.test(n.split('.')[0].trimEnd()) ? '_' + n : n;
};
// Путь внутри архива: без «.», «..» и пустых частей, каждая часть — безопасное имя
export const safePath = (p) => String(p).split(/[\\/]/).filter((s) => s && s !== '.' && s !== '..').map(safeName).join('/');
// Делает имя уникальным среди уже занятых (без учёта регистра, как в Windows/macOS): a.png → a-1.png, a-2.png…
export function uniquePath(name, used) {
  const key = (s) => s.toLowerCase();
  if (!used.has(key(name))) { used.add(key(name)); return name; }
  const slash = name.lastIndexOf('/') + 1, dir = name.slice(0, slash), file = name.slice(slash), dot = file.lastIndexOf('.');
  const stem = dot > 0 ? file.slice(0, dot) : file, ext = dot > 0 ? file.slice(dot) : '';
  let n = 1, cand; do { cand = `${dir}${stem}-${n++}${ext}`; } while (used.has(key(cand)));
  used.add(key(cand)); return cand;
}
export function formatSize(b) {
  if (b < 1024) return `${b} Б`;
  const u = ['КБ', 'МБ', 'ГБ'], dec = (v) => (v >= 100 ? 0 : 1);
  let v = b / 1024, i = 0;
  while (i < 2 && +v.toFixed(dec(v)) >= 1024) { v /= 1024; i++; } // 1048575 Б → «1 МБ», а не «1024 КБ»
  return `${v.toFixed(dec(v)).replace(/\.0$/, '').replace('.', ',')} ${u[i]}`;
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = safeName(name); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const loaded = new Map();
export function loadScript(src) {
  if (!loaded.has(src)) loaded.set(src, new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => { loaded.delete(src); rej(new Error(`Не удалось загрузить библиотеку: ${src}. Выполнили ли вы npm install?`)); };
    document.head.appendChild(s);
  }));
  return loaded.get(src);
}
// «90», «1:30», «01:02:03» → секунды (NaN при ошибке)
export function sniffTime(v) {
  const s = String(v).trim().replace(',', '.'); if (!s) return NaN;
  const p = s.split(':'); if (p.length > 3 || p.some((x) => !/^\d+(\.\d+)?$/.test(x))) return NaN;
  return p.reduce((a, x) => a * 60 + parseFloat(x), 0);
}
// «1-3, 5, 7-9» → [1,2,3,5,7,8,9] (с проверкой границ)
export function parseRanges(str, max) {
  const out = [];
  for (const part of String(str).split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!m) throw new Error(`Неверный диапазон «${part}». Пример: 1-3, 5, 7-9.`);
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b < a || b > max) throw new Error(`Диапазон «${part}» вне документа (страниц: ${max}).`);
    for (let i = a; i <= b; i++) out.push(i);
  }
  if (!out.length) throw new Error('Укажите страницы.');
  return out;
}
