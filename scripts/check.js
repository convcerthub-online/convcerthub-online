// Быстрая самопроверка проекта: синтаксис JS, целостность реестра инструментов, наличие зависимостей.
const fs = require('fs'), path = require('path'), cp = require('child_process'), { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..');
let bad = 0; const fail = (m) => { bad++; console.log('✗ ' + m); }, ok = (m) => console.log('✓ ' + m);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const js = ['backend', 'frontend', 'scripts'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => f.endsWith('.js'));
for (const f of js) { try { cp.execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch { fail('синтаксис: ' + path.relative(ROOT, f)); } }
ok(`синтаксис проверен: ${js.length} файлов`);
(async () => {
  const m = await import(pathToFileURL(path.join(ROOT, 'frontend/js/data.js')).href);
  const ids = new Set();
  for (const t of m.TOOLS) {
    if (ids.has(t.id)) fail('дубликат id: ' + t.id); ids.add(t.id);
    if (!m.catOf(t.cat)) fail('неизвестная категория у ' + t.id);
    const mod = path.join(ROOT, 'frontend/js/processors', t.proc[0] + '.js');
    if (!fs.existsSync(mod)) fail(`нет модуля для ${t.id}`);
    else if (!new RegExp(`export (async )?function ${t.proc[1]}\\b|export const ${t.proc[1]}\\b`).test(fs.readFileSync(mod, 'utf8'))) fail(`нет функции ${t.proc[1]} в ${t.proc[0]}.js (${t.id})`);
  }
  ok(`реестр: ${m.TOOLS.length} инструментов, обработчики найдены`);
  const need = ['jszip', 'pdf-lib', 'pdfjs-dist', '@ffmpeg/ffmpeg', '@ffmpeg/core', 'heic2any', 'libarchive.js', 'qrcode-generator'];
  const miss = need.filter((n) => !fs.existsSync(path.join(ROOT, 'node_modules', n)));
  miss.length ? fail('не установлены: ' + miss.join(', ') + ' → выполните npm install') : ok('зависимости установлены');
  process.exit(bad ? 1 : 0);
})();
