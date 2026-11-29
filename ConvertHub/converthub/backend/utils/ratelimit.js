// Простой лимитер запросов по IP (в памяти процесса)
const buckets = new Map();
function limiter(name, max, windowMs) {
  return (ip) => {
    const key = name + ':' + ip, now = Date.now(); let b = buckets.get(key);
    if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
    return ++b.n <= max;
  };
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k); }, 60000).unref();
module.exports = { limiter };
