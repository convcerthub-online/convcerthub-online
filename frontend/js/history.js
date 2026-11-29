// История операций — только метаданные, в localStorage
const KEY = 'converthub:history', MAX = 8;
const safe = (fn, d) => { try { return fn(); } catch { return d; } };
// Принимаем только корректные записи: объект со строками tool и внутренним path (/…). Всё остальное (null, числа, чужие ссылки) отбрасываем.
const valid = (x) => x && typeof x === 'object' && typeof x.tool === 'string' && typeof x.path === 'string' && /^\/(?!\/)/.test(x.path);
export const getHistory = () => safe(() => {
  const v = JSON.parse(localStorage.getItem(KEY) || '[]');
  return Array.isArray(v) ? v.filter(valid).map((x) => ({ tool: x.tool, path: x.path, input: String(x.input ?? ''), output: String(x.output ?? ''), size: +x.size || 0, ts: +x.ts || Date.now() })) : [];
}, []);
export function addHistory(e) { safe(() => localStorage.setItem(KEY, JSON.stringify([{ ...e, ts: Date.now() }, ...getHistory()].slice(0, MAX)))); }
export const clearHistory = () => safe(() => localStorage.removeItem(KEY));
