import { CATEGORIES, POPULAR, TOOLS, getTool, toolPath, toolsOfCat } from './data.js';
import { card, countLabel } from './pages.js';
import { validateFile } from './upload.js';
import { esc, extOf, formatSize } from './util.js';
import { toast, modal } from './ui.js';
import { getHistory, clearHistory } from './history.js';
import { setPending } from './tools.js';

export function initHome(navigate) {
  const $ = (id) => document.getElementById(id);
  $('popularGrid').innerHTML = POPULAR.map(([id, name, desc], i) => card(getTool(id), i, name, desc)).join('');
  $('categoryGrid').innerHTML = CATEGORIES.map((c) => `<a class="category" href="/${c.slug}" data-link><div class="cat-icon">${c.icon}</div><b>${esc(c.name)}</b><small>${countLabel(toolsOfCat(c.id).length)}</small></a>`).join('');
  renderHistory();
  $('historyClear').addEventListener('click', () => { clearHistory(); renderHistory(); toast('История очищена', 'ok'); });
  window.addEventListener('popstate', renderHistory); document.addEventListener('click', (e) => { if (e.target.closest('a[data-link]')) setTimeout(renderHistory, 0); });

  function renderHistory() {
    const h = getHistory(), sec = $('historySection');
    sec.hidden = !h.length;
    $('historyList').innerHTML = h.map((x) => `<div class="history-item"><div><a class="text-link" href="${esc(x.path)}" data-link>${esc(x.tool)}</a><br><small>${esc(x.input)} → ${esc(x.output)} · ${formatSize(x.size)}</small></div><small>${new Date(x.ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('');
  }

  // ----- Главная зона загрузки -----
  const drop = $('mainDrop'), input = $('mainFile'), prev = $('mainPreview'), fmt = $('mainFormat'), icon = drop.querySelector('.drop-icon');
  let file = null;
  const set = async (f) => {
    if (!f) return;
    const ext = extOf(f.name);
    if (!TOOLS.some((t) => t.in && (t.in.includes(ext) || t.in.includes('*')))) return toast(`Формат «.${ext || '?'}» не поддерживается ни одним инструментом.`, 'err');
    const err = await validateFile(f, { exts: ['*'], maxMB: 500 }); if (err) return toast(err, 'err');
    file = f; prev.classList.add('show'); $('mainFileName').textContent = f.name; $('mainFileSize').textContent = formatSize(f.size); icon.textContent = '✓';
    drop.querySelector('.file-symbol').textContent = ext.slice(0, 4).toUpperCase();
  };
  const clear = () => { file = null; input.value = ''; prev.classList.remove('show'); icon.textContent = '⇧'; };
  input.addEventListener('change', () => set(input.files[0]));
  drop.querySelector('[data-pick]').addEventListener('click', () => input.click());
  $('mainClear').addEventListener('click', clear);
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); set(e.dataTransfer.files[0]); });

  $('mainGo').addEventListener('click', async () => {
    if (!file) return; const ext = extOf(file.name), target = fmt.value.toLowerCase();
    const byExt = TOOLS.filter((t) => t.mode !== 'form' && t.id !== 'metadata' && t.in && (t.in.includes(ext) || (t.in.includes('*') && t.out && t.out.includes(target))));
    let list = byExt.filter((t) => t.out && t.out.includes(target));
    if (!list.length && !byExt.length) { list = TOOLS.filter((t) => t.mode !== 'form' && t.in && t.in.includes('*')); toast(`Формат «.${ext || '?'}» нельзя преобразовать в ${fmt.value} — показаны инструменты для любых файлов.`, 'info'); } // например, .txt → «Создать ZIP» / «Метаданные»
    else if (!list.length) { list = byExt; toast(`Прямого перехода в ${fmt.value} нет — показаны доступные инструменты.`, 'info'); }
    else { const specific = list.filter((t) => t.in.length <= 2 && !t.in.includes('*')); if (specific.length === 1) list = specific; } // «JPG в PNG» важнее «Обрезки»
    const go = (t) => { setPending([file]); navigate(toolPath(t)); clear(); };
    if (list.length === 1) return go(list[0]);
    const v = await modal({ title: 'Что сделать с файлом?', html: `<p>${esc(file.name)}</p><div class="history">${list.map((t) => `<label class="history-item"><span><input type="radio" name="pick" value="${t.id}"${t === list[0] ? ' checked' : ''}> ${esc(t.name)}<br><small>${esc(t.desc)}</small></span></label>`).join('')}</div>`, ok: 'Продолжить', cancel: 'Отмена' });
    if (typeof v === 'string') go(getTool(v));
  });
}
