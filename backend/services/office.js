// Word → PDF через LibreOffice (headless). Файлы живут только во временной папке на время конвертации.
const { spawn } = require('child_process'), fs = require('fs/promises'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const WIN = process.platform === 'win32';
const TIMEOUT_MS = 60000;

// Где искать soffice. На Windows установщик LibreOffice не добавляет его в PATH — смотрим в Program Files.
// Переменная SOFFICE_BIN имеет приоритет.
function candidates() {
  const out = [];
  if (process.env.SOFFICE_BIN) out.push(process.env.SOFFICE_BIN);
  if (WIN) {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files', 'C:\\Program Files (x86)']) {
      if (base) out.push(path.win32.join(base, 'LibreOffice', 'program', 'soffice.exe'));
    }
  } else if (process.platform === 'darwin') out.push('/Applications/LibreOffice.app/Contents/MacOS/soffice');
  out.push('soffice', 'libreoffice');
  return [...new Set(out)];
}

// Завершить процесс вместе с дочерними: на Windows — taskkill, на Unix — вся группа процессов
function killTree(p) {
  try {
    if (WIN) spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => { });
    else process.kill(-p.pid, 'SIGKILL');
  } catch { try { p.kill('SIGKILL'); } catch { } }
}
function run(bin, args, timeout, env) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: 'ignore', env, detached: !WIN, windowsHide: true });
    const t = setTimeout(() => { killTree(p); reject(new Error('timeout')); }, timeout);
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('exit', (code) => { clearTimeout(t); code === 0 ? resolve() : reject(new Error('exit ' + code)); });
  });
}
const exists = (f) => fs.access(f).then(() => true, () => false);

// Положительный результат запоминаем (пока файл на месте). Отрицательный — только на 10 секунд:
// после установки LibreOffice плашка «недоступно» исчезает без перезапуска сервера.
let found = null, checkedAt = 0, pending = null;
const NEG_TTL_MS = 10000;
async function detect() {
  for (const bin of candidates()) {
    if (path.isAbsolute(bin)) { if (await exists(bin)) return bin; continue; }
    if (WIN) continue; // на Windows без абсолютного пути проверить нечем: `soffice --version` там ничего не печатает
    try { await run(bin, ['--version'], 15000, process.env); return bin; } catch { }
  }
  return null;
}
async function resolveBin() {
  if (found && (!path.isAbsolute(found) || (await exists(found)))) return found;
  found = null;
  if (checkedAt && Date.now() - checkedAt < NEG_TTL_MS) return null;
  pending ||= detect().then((b) => { found = b; checkedAt = Date.now(); return b; }).finally(() => { pending = null; });
  return pending;
}
async function isAvailable() { return !!(await resolveBin()); }

const SIGS = { // расширение → проверка сигнатуры содержимого
  docx: (b) => b.slice(0, 2).toString() === 'PK', odt: (b) => b.slice(0, 2).toString() === 'PK',
  doc: (b) => b.slice(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])), rtf: (b) => b.slice(0, 5).toString() === '{\\rtf',
};
const checkType = (buf, ext) => !!SIGS[ext] && SIGS[ext](buf);

async function officeToPdf(buf, ext) {
  const bin = await resolveBin(); if (!bin) throw new Error('LibreOffice не найден');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'converthub-'));
  try {
    const input = path.join(dir, `input.${ext}`);           // имя фиксировано — пользовательский ввод в путь не попадает
    await fs.writeFile(input, buf, { mode: 0o600 });
    const profile = path.join(dir, 'profile');
    // pathToFileURL даёт верный адрес и на Windows (file:///C:/...), и на Unix (file:///tmp/...)
    await run(bin, ['--headless', '--norestore', '--nolockcheck', '--nodefault', `-env:UserInstallation=${pathToFileURL(profile).href}`, '--convert-to', 'pdf', '--outdir', dir, input], TIMEOUT_MS, { ...process.env, HOME: dir, USERPROFILE: dir });
    const out = await fs.readFile(path.join(dir, 'input.pdf'));
    if (out.slice(0, 4).toString() !== '%PDF') throw new Error('bad output');
    return out;
  } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => { }); }
}
module.exports = { officeToPdf, isAvailable, checkType };
