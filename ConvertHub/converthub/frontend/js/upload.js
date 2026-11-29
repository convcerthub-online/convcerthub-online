import { esc, extOf, formatSize } from './util.js';

const eq = (b, off, str) => [...str].every((c, i) => b[off + i] === c.charCodeAt(0));
const at = (b, off, arr) => arr.every((v, i) => b[off + i] === v);
const ftyp = (b) => eq(b, 4, 'ftyp');
const text = (b) => new TextDecoder().decode(b.slice(0, 1024)).toLowerCase();
// Проверка содержимого по сигнатурам: расширению не доверяем
const SIG = {
  jpg: (b) => at(b, 0, [0xff, 0xd8, 0xff]), jpeg: (b) => at(b, 0, [0xff, 0xd8, 0xff]),
  png: (b) => at(b, 0, [0x89, 0x50, 0x4e, 0x47]), gif: (b) => eq(b, 0, 'GIF8'),
  webp: (b) => eq(b, 0, 'RIFF') && eq(b, 8, 'WEBP'),
  heic: (b) => ftyp(b) && /hei|mif1|msf1|hev/.test(String.fromCharCode(...b.slice(8, 12))), heif: (b) => ftyp(b),
  svg: (b) => { const t = text(b); return t.includes('<svg') || (t.startsWith('<?xml') && t.includes('svg')); },
  pdf: (b) => eq(b, 0, '%PDF'),
  zip: (b) => eq(b, 0, 'PK'), docx: (b) => eq(b, 0, 'PK'), odt: (b) => eq(b, 0, 'PK'),
  doc: (b) => at(b, 0, [0xd0, 0xcf, 0x11, 0xe0]), rtf: (b) => eq(b, 0, '{\\rtf'),
  rar: (b) => eq(b, 0, 'Rar!'), '7z': (b) => at(b, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]),
  mp3: (b) => eq(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  wav: (b) => eq(b, 0, 'RIFF') && eq(b, 8, 'WAVE'), flac: (b) => eq(b, 0, 'fLaC'), ogg: (b) => eq(b, 0, 'OggS'),
  m4a: (b) => ftyp(b), aac: (b) => ftyp(b) || (b[0] === 0xff && (b[1] & 0xf0) === 0xf0) || eq(b, 0, 'ID3'),
  mp4: (b) => ftyp(b), mov: (b) => ftyp(b) || eq(b, 4, 'moov') || eq(b, 4, 'mdat') || eq(b, 4, 'wide'),
  avi: (b) => eq(b, 0, 'RIFF') && eq(b, 8, 'AVI '), mkv: (b) => at(b, 0, [0x1a, 0x45, 0xdf, 0xa3]), webm: (b) => at(b, 0, [0x1a, 0x45, 0xdf, 0xa3]),
};

export async function validateFile(file, { exts, maxMB }) {
  const ext = extOf(file.name);
  if (!file.size) return 'Файл пустой.';
  if (exts && !exts.includes('*') && !exts.includes(ext)) return `Формат «.${ext || '?'}» не поддерживается. Допустимо: ${exts.map((e) => e.toUpperCase()).join(', ')}.`;
  if (maxMB && file.size > maxMB * 1048576) return `Файл слишком большой (${formatSize(file.size)}). Максимум для этого инструмента — ${maxMB} МБ.`;
  const rule = SIG[ext];
  if (rule) {
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    if (!rule(head)) return `Содержимое файла не соответствует формату .${ext.toUpperCase()}. Возможно, файл повреждён или переименован.`;
  }
  return null;
}

// Зона загрузки внутри страницы инструмента. cb.onError(msg) — показать ошибку.
export class Uploader {
  constructor(root, tool, cb) {
    this.root = root; this.tool = tool; this.cb = cb; this.files = [];
    this.input = root.querySelector('input[type=file]'); this.list = root.querySelector('.file-list');
    const exts = tool.in && !tool.in.includes('*') ? tool.in : null;
    if (exts) this.input.accept = exts.map((e) => '.' + e).join(',');
    this.input.multiple = !!tool.multiple;
    this.input.onchange = () => { this.add([...this.input.files]); this.input.value = ''; };
    this.input.addEventListener('cancel', () => { this.replaceIdx = undefined; }); // окно выбора закрыли без файла
    root.querySelector('[data-pick]').onclick = () => { this.replaceIdx = undefined; this.input.click(); };
    root.addEventListener('dragover', (e) => { e.preventDefault(); root.classList.add('drag'); });
    root.addEventListener('dragleave', () => root.classList.remove('drag'));
    root.addEventListener('drop', (e) => { e.preventDefault(); root.classList.remove('drag'); this.replaceIdx = undefined; this.add([...e.dataTransfer.files]); });
    this.list.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm]'), rp = e.target.closest('[data-rp]');
      if (rm) { this.replaceIdx = undefined; this.files.splice(+rm.dataset.rm, 1); this.render(); }
      if (rp) { this.replaceIdx = +rp.dataset.rp; this.input.multiple = false; this.input.click(); this.input.multiple = !!this.tool.multiple; }
    });
  }
  async add(files) {
    if (!files.length) return;
    const ok = [];
    for (const f of files) {
      const err = await validateFile(f, { exts: this.tool.in, maxMB: this.tool.maxMB });
      if (err) this.cb.onError(`${f.name}: ${err}`); else ok.push(f);
    }
    if (!ok.length) { this.replaceIdx = undefined; return; }
    if (this.replaceIdx !== undefined) { this.files[this.replaceIdx] = ok[0]; this.replaceIdx = undefined; }
    else if (this.tool.multiple) this.files.push(...ok); else this.files = [ok[0]];
    this.render();
  }
  render() {
    this.list.innerHTML = this.files.map((f, i) => `<div class="file-preview show"><div class="file-symbol">${esc((extOf(f.name) || 'FILE').slice(0, 4).toUpperCase())}</div><div class="file-meta"><b>${esc(f.name)}</b><small>${formatSize(f.size)} · ${esc(f.type || 'тип не определён')}</small></div><div class="file-actions"><button class="btn secondary" data-rp="${i}" type="button">Заменить</button><button class="xbtn" data-rm="${i}" type="button" aria-label="Удалить файл">×</button></div></div>`).join('');
    this.root.querySelector('.drop-icon').textContent = this.files.length ? '✓' : '⇧';
    this.cb.onChange(this.files);
  }
  clear() { this.files = []; this.render(); }
}
