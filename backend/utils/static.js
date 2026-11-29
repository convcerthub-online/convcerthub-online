const fs = require('fs'), path = require('path'), zlib = require('zlib');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf' };
const GZ = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml', '.wasm']);

// Отдать файл из baseDir по относительному пути (с защитой от выхода за пределы каталога)
function serveFile(req, res, baseDir, rel, cache) {
  let p; try { p = decodeURIComponent(rel); } catch { return false; }
  if (p.includes('\0') || p.split('/').some((s) => s.startsWith('.'))) return false;
  const abs = path.resolve(baseDir, '.' + path.posix.normalize('/' + p));
  if (abs !== baseDir && !abs.startsWith(baseDir + path.sep)) return false;
  let st; try { st = fs.statSync(abs); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(abs).toLowerCase();
  const h = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache || 'public, max-age=3600' };
  const gz = GZ.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && st.size > 1024;
  if (gz) { h['Content-Encoding'] = 'gzip'; h['Vary'] = 'Accept-Encoding'; } else h['Content-Length'] = st.size;
  res.writeHead(200, h);
  if (req.method === 'HEAD') { res.end(); return true; }
  const rs = fs.createReadStream(abs); rs.on('error', () => res.destroy());
  gz ? rs.pipe(zlib.createGzip()).pipe(res) : rs.pipe(res);
  return true;
}
module.exports = { serveFile };
