// ConvertHub — сервер без внешних зависимостей: статика, /vendor из node_modules, небольшой API.
const http = require('http'), path = require('path'), fs = require('fs');
// Мини-загрузчик .env для локального запуска (на хостинге переменные обычно задаются в панели). Уже заданные переменные не перезаписываются.
try {
  for (const l of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(l);
    if (m && !l.trim().startsWith('#') && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch {}
const { securityHeaders } = require('./utils/security');
const { send, HttpError } = require('./utils/http');
const { serveFile } = require('./utils/static');
const api = require('./routes/api'), seo = require('./routes/seo');

const ROOT = path.resolve(__dirname, '..');
const PORT = +process.env.PORT || 3000;
const SITE = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const NM = path.join(ROOT, 'node_modules');
const VENDOR = { // клиентские библиотеки отдаются с нашего домена (CSP без внешних CDN)
  'pdf-lib': 'pdf-lib/dist', pdfjs: 'pdfjs-dist/build', 'pdfjs-cmaps': 'pdfjs-dist/cmaps', 'pdfjs-fonts': 'pdfjs-dist/standard_fonts',
  jszip: 'jszip/dist', ffmpeg: '@ffmpeg/ffmpeg/dist/esm', 'ffmpeg-core': '@ffmpeg/core/dist/esm', heic2any: 'heic2any/dist',
  libarchive: 'libarchive.js/dist', 'qrcode-generator': 'qrcode-generator',
};
const ROUTES = { '/api/health': api.health, '/api/convert/office-to-pdf': api.officeToPdf, '/api/contact': api.contact };

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  // Путь берём из строки запроса как есть: new URL('//x') принял бы «x» за хост, а страница-то несуществующая
  const raw = req.url, qi = raw.search(/[?#]/), p = raw.startsWith('/') ? (qi < 0 ? raw : raw.slice(0, qi)) : new URL(raw, 'http://x').pathname;
  try {
    if (p.startsWith('/api/')) {
      if (!ROUTES[p]) throw new HttpError(404, 'Не найдено.');
      return await ROUTES[p](req, res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Метод не поддерживается.');
    if (p === '/sitemap.xml') return send(res, 200, await seo.sitemapXml(SITE), { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    if (p === '/robots.txt') return send(res, 200, seo.robotsTxt(SITE), { 'Cache-Control': 'public, max-age=3600' });
    if (p.startsWith('/frontend/')) { if (serveFile(req, res, path.join(ROOT, 'frontend'), p.slice('/frontend/'.length), 'public, max-age=300')) return; throw new HttpError(404, 'Не найдено.'); }
    if (p.startsWith('/vendor/')) {
      const [, , key, ...rest] = p.split('/'); const dir = VENDOR[key];
      if (dir && serveFile(req, res, path.join(NM, dir), rest.join('/'), 'public, max-age=86400')) return;
      throw new HttpError(404, 'Библиотека не найдена. Выполните npm install.');
    }
    if (path.extname(p)) throw new HttpError(404, 'Не найдено.');
    // SPA: «чистые» адреса отдают index.html с SEO-данными своей страницы; несуществующие — тот же файл со статусом 404
    let page; try { page = await seo.renderIndex(ROOT, p, SITE); } catch (e) { console.error(e); throw new HttpError(500, 'index.html не найден.'); }
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? page.gzip : page.body;
    res.writeHead(page.status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', 'Content-Length': body.length, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
    return void res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    if (res.headersSent) return res.destroy();
    send(res, e.status || 500, p.startsWith('/api/') ? { error: e.status ? e.message : 'Внутренняя ошибка сервера.' } : (e.status ? e.message : 'Внутренняя ошибка сервера.'), { Connection: 'close' });
  }
});
server.requestTimeout = 120000; server.headersTimeout = 20000; server.maxHeadersCount = 50;
server.listen(PORT, () => console.log(`ConvertHub запущен: http://localhost:${PORT}${fs.existsSync(NM) ? '' : '\n⚠ Не найдена папка node_modules — выполните: npm install'}`));
