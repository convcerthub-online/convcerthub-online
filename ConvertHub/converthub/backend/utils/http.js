const send = (res, status, body, headers = {}) => { const isObj = typeof body === 'object' && !Buffer.isBuffer(body); res.writeHead(status, { 'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(isObj ? JSON.stringify(body) : body); };
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const DRAIN_EXTRA = 2 * 1048576;
// Чтение тела запроса с жёстким лимитом размера
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const len = +req.headers['content-length'] || 0;
    if (len > limit) return reject(new HttpError(413, `Файл слишком большой (максимум ${Math.round(limit / 1048576)} МБ).`));
    const chunks = []; let size = 0, over = false;
    req.on('data', (c) => {
      size += c.length;
      if (!over && size <= limit) return void chunks.push(c);
      over = true; chunks.length = 0; // лимит превышен: данные не копим, но «дочитываем» запрос, чтобы клиент получил 413, а не обрыв
      if (size > limit + DRAIN_EXTRA) { reject(new HttpError(413, 'Запрос слишком большой.')); req.destroy(); } // бесконечный поток — рвём
    });
    req.on('end', () => (over ? reject(new HttpError(413, 'Запрос слишком большой.')) : resolve(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}
const clientIp = (req) => req.socket.remoteAddress || 'unknown';
module.exports = { send, HttpError, readBody, clientIp };
