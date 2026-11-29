import { catOf, toolPath, TOOLS } from './data.js';
import { Uploader } from './upload.js';
import { esc, formatSize, download, loadScript, safePath, uniquePath } from './util.js';
import { toast } from './ui.js';
import { addHistory } from './history.js';

const MODULES = {
  video: () => import('./processors/video.js'), image: () => import('./processors/image.js'), audio: () => import('./processors/audio.js'),
  pdf: () => import('./processors/pdf.js'), archive: () => import('./processors/archive.js'), other: () => import('./processors/other.js'), server: () => import('./processors/server.js'),
};
let pending = null;
export const setPending = (files) => { pending = files; };
let caps = null;
const capabilities = () => (caps ||= fetch('/api/health').then((r) => r.json()).then((j) => j.capabilities || {}).catch(() => ({})));

const field = (o) => {
  const id = `opt-${o.id}`, base = `id="${id}" name="${o.id}"`;
  let el;
  if (o.type === 'select') el = `<select ${base}>${o.options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(o.value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (o.type === 'textarea') el = `<textarea ${base} maxlength="2000">${esc(o.value)}</textarea>`;
  else if (o.type === 'number') el = `<input ${base} type="number" value="${o.value}" ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.max !== undefined ? `max="${o.max}"` : ''} step="${o.step || 1}">`;
  else el = `<input ${base} type="text" value="${esc(o.value)}" maxlength="200">`;
  return `<label class="${o.wide ? 'wide' : ''}" for="${id}">${esc(o.label)}${el}</label>`;
};

export function renderTool(tool, root) {
  const cat = catOf(tool.cat), isForm = tool.mode === 'form';
  const similar = TOOLS.filter((t) => t.cat === tool.cat && t.id !== tool.id).slice(0, 3);
  root.innerHTML = `
  <nav class="crumb" aria-label="Навигация"><a href="/" data-link>Главная</a> / <a href="/${cat.slug}" data-link>${esc(cat.name)}</a> / ${esc(tool.name)}</nav>
  <h1>${esc(tool.name)}</h1><p class="page-intro">${esc(tool.desc)}. Всё выполняется быстро, без регистрации${tool.server ? '' : ' и прямо в вашем браузере'}.</p>
  <div class="converter-layout"><div>
    <div class="work-card">
      <h2>${isForm ? 'Настройте параметры' : tool.multiple ? 'Добавьте файлы' : 'Добавьте файл'}</h2>
      <p>${isForm ? 'Заполните поля и нажмите кнопку.' : `Допустимые форматы: ${tool.in.includes('*') ? 'любые' : tool.in.map((e) => e.toUpperCase()).join(', ')}${tool.maxMB ? ` · до ${tool.maxMB} МБ` : ''}`}</p>
      ${isForm ? '' : `<div class="dropzone" id="toolDrop"><div class="drop-icon">⇧</div><h3>Перетащите ${tool.multiple ? 'файлы' : 'файл'} сюда</h3><div class="sub">Или выберите на устройстве</div><button class="btn" type="button" data-pick>Выбрать ${tool.multiple ? 'файлы' : 'файл'}</button><input type="file" hidden><div class="file-list" aria-live="polite"></div></div>`}
      ${tool.opts ? `<div class="opts" id="opts">${tool.opts.map(field).join('')}</div>` : ''}
      ${tool.note ? `<div class="notice-warn">ⓘ ${esc(tool.note)}</div>` : ''}
      <div class="notice-warn" id="srvWarn" hidden></div>
      <button class="btn" id="runBtn" type="button">${esc(tool.action || 'Конвертировать')}&nbsp; →</button>
      <div class="progress-wrap" id="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="progress-label"><span id="pText">Подготовка…</span><b id="pNum">0%</b></div><div class="progress-track"><div class="progress-fill" id="pFill"></div></div></div>
      <div class="status" id="status" role="status"></div>
      <div class="results" id="results"></div>
    </div>
    <div class="how"><div class="step"><strong>01</strong><b>${isForm ? 'Введите данные' : 'Загрузите файл'}</b><p>${isForm ? 'Заполните поля формы.' : 'Выберите файл с устройства.'}</p></div><div class="step"><strong>02</strong><b>Настройте результат</b><p>Укажите параметры.</p></div><div class="step"><strong>03</strong><b>Получите результат</b><p>Скачайте готовый файл.</p></div></div>
    <div class="faq"><h2>Частые вопросы</h2>
      <details><summary>Куда отправляются мои файлы?</summary><p>${tool.server ? 'Для этого инструмента файл отправляется на сервер ConvertHub, обрабатывается во временной папке и удаляется сразу после конвертации.' : 'Никуда. Обработка выполняется локально в вашем браузере, файл не покидает устройство.'}</p></details>
      <details><summary>Почему обработка долгая?</summary><p>Скорость зависит от размера файла и мощности устройства. Видео и аудио обрабатываются через FFmpeg, который работает прямо в браузере и может быть медленнее настольной программы.</p></details>
    </div>
  </div>
  <aside class="side-column"><div class="side-card"><h3>Похожие инструменты</h3>${similar.map((t) => `<p><a href="${toolPath(t)}" data-link>${esc(t.name)} →</a></p>`).join('') || '<p>—</p>'}</div><div class="side-card"><h3>✦ Нужен свой онлайн-сервис?</h3><p>Создадим индивидуальный сайт или веб-платформу под ваши задачи.</p><a href="/contacts" data-link>Заказать разработку →</a></div></aside></div>`;

  const $ = (s) => root.querySelector(s), btn = $('#runBtn'), prog = $('#progress'), status = $('#status'), resBox = $('#results');
  let files = [], outputs = [], urls = [], busy = false;
  const needFiles = !isForm;
  const refresh = () => { btn.disabled = busy || (needFiles && !files.length) || (tool.minFiles ? files.length < tool.minFiles : false) || btn.dataset.lock === '1'; };
  const showErr = (m) => { status.className = 'status err'; status.textContent = '⚠ ' + m; status.style.display = 'block'; toast(m, 'err', 6500); };
  const clearStatus = () => { status.style.display = 'none'; status.className = 'status'; };

  if (needFiles) {
    const up = new Uploader($('#toolDrop'), tool, { onError: showErr, onChange: (f) => { files = f; clearStatus(); refresh(); } });
    if (pending) { up.add(pending); pending = null; }
  }
  if (tool.server) capabilities().then((c) => { if (!c[tool.server]) { const w = $('#srvWarn'); w.hidden = false; w.textContent = 'На этом сервере не установлен LibreOffice, поэтому конвертация Word → PDF недоступна. Установите LibreOffice (см. README) — и инструмент заработает.'; btn.dataset.lock = '1'; refresh(); } });
  if (tool.id === 'unit-converter') setupUnits(root);
  refresh();

  const ctx = { progress(p, label) { prog.style.display = 'block'; const v = Math.max(0, Math.min(100, Math.round(p))); $('#pFill').style.width = v + '%'; $('#pNum').textContent = v + '%'; prog.setAttribute('aria-valuenow', v); if (label) $('#pText').textContent = label; } };

  function readOpts() {
    const o = {};
    for (const d of tool.opts || []) {
      const el = root.querySelector(`#opt-${d.id}`); let v = el.value;
      if (d.type === 'number') {
        const n = parseFloat(v);
        if (!Number.isFinite(n) || (d.min !== undefined && n < d.min) || (d.max !== undefined && n > d.max)) throw new Error(`Поле «${d.label.split('(')[0].trim()}»: введите число${d.min !== undefined && d.max !== undefined ? ` от ${d.min} до ${d.max}` : ''}.`);
        v = n;
      }
      o[d.id] = v;
    }
    return o;
  }

  btn.onclick = async () => {
    if (busy) return; clearStatus(); resBox.innerHTML = ''; urls.forEach(URL.revokeObjectURL); urls = []; outputs = [];
    let opts; try { opts = readOpts(); } catch (e) { return showErr(e.message); }
    busy = true; refresh(); ctx.progress(0, 'Подготовка…'); const t0 = performance.now();
    try {
      const [mod, fn, params] = tool.proc; const m = await MODULES[mod]();
      outputs = await m[fn](files, opts, ctx, params);
      const used = new Set(); outputs.forEach((x) => { if (x.blob) x.name = uniquePath(safePath(x.name) || 'file', used); }); // одинаковые имена не затирают друг друга: a.png, a-1.png…
      ctx.progress(100, 'Готово'); show(outputs);
      const blobs = outputs.filter((x) => x.blob);
      status.className = 'status show'; status.style.display = 'block'; status.textContent = `✓ Готово за ${((performance.now() - t0) / 1000).toFixed(1)} с.${blobs.length ? ' Файл можно скачать ниже.' : ''}`;
      toast('Обработка завершена', 'ok');
      if (blobs.length) addHistory({ tool: tool.name, path: toolPath(tool), input: files.map((f) => f.name).join(', ').slice(0, 80), output: blobs.length === 1 ? blobs[0].name : `${blobs.length} файлов`, size: blobs.reduce((a, b) => a + b.blob.size, 0) });
    } catch (e) { prog.style.display = 'none'; showErr(e.message || 'Неизвестная ошибка'); console.error(e); }
    finally { busy = false; refresh(); }
  };

  function show(list) {
    resBox.innerHTML = list.map((r, i) => {
      if (r.text !== undefined) return `<pre class="result-out" tabindex="0">${esc(r.text)}</pre>${r.note ? `<div class="notice">${esc(r.note)}</div>` : ''}${r.copy ? `<div><button class="btn secondary" data-copy="${i}" type="button">Скопировать</button></div>` : ''}`;
      const url = URL.createObjectURL(r.blob); urls.push(url);
      return `${r.preview ? `<div class="qr-out"><img src="${url}" alt="Результат" width="240"></div>` : ''}<div class="result-row"><div style="min-width:0"><b>${esc(r.name)}</b><br><small>${formatSize(r.blob.size)}${r.note ? ' · ' + esc(r.note) : ''}</small></div><button class="btn" data-dl="${i}" type="button">Скачать</button></div>`;
    }).join('');
    const nb = list.filter((x) => x.blob).length;
    if (nb > 1) resBox.insertAdjacentHTML('beforeend', '<button class="btn secondary" id="zipAll" type="button">Скачать всё одним ZIP</button>');
  }
  resBox.onclick = async (e) => {
    const dl = e.target.closest('[data-dl]'), cp = e.target.closest('[data-copy]');
    if (dl) { const r = outputs[+dl.dataset.dl]; download(r.blob, r.name.replace(/\//g, '_')); } // папка/файл.txt → папка_файл.txt
    if (cp) { try { await navigator.clipboard.writeText(outputs[+cp.dataset.copy].text); toast('Скопировано', 'ok'); } catch { toast('Не удалось скопировать — выделите текст вручную', 'err'); } }
    if (e.target.id === 'zipAll') {
      try {
        await loadScript('/vendor/jszip/jszip.min.js'); const { cleanPath } = await import('./processors/archive.js'); const z = new window.JSZip();
        outputs.filter((x) => x.blob).forEach((x) => z.file(cleanPath(x.name), x.blob));
        download(await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }), 'converthub-results.zip');
      } catch (err) { showErr(err.message); }
    }
  };
}

async function setupUnits(root) {
  const { UNITS } = await import('./processors/other.js');
  const def = { length: ['m', 'ft'], mass: ['kg', 'lb'], temp: ['C', 'F'], volume: ['l', 'gal'], speed: ['kmh', 'mph'], area: ['m2', 'ac'] };
  const kind = root.querySelector('#opt-kind'), from = root.querySelector('#opt-from'), to = root.querySelector('#opt-to');
  const fill = () => { const t = UNITS[kind.value], opts = (sel) => Object.entries(t).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v[0]}</option>`).join(''); from.innerHTML = opts(def[kind.value][0]); to.innerHTML = opts(def[kind.value][1]); };
  kind.onchange = fill; fill();
}
