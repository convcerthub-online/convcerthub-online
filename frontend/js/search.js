import { TOOLS, catOf, toolPath } from './data.js';
import { esc } from './util.js';

export function initSearch(navigate) {
  const inp = document.getElementById('globalSearch'), box = document.getElementById('searchResults');
  let found = [], idx = -1;
  const close = () => { box.style.display = 'none'; idx = -1; };
  const mark = () => box.querySelectorAll('.result').forEach((r, i) => r.style.background = i === idx ? 'var(--surface2)' : '');
  inp.addEventListener('input', () => {
    const q = inp.value.toLowerCase().trim(); if (!q) return close();
    found = TOOLS.filter((t) => `${t.name} ${t.desc} ${catOf(t.cat).name} ${(t.alias || []).join(' ')} ${t.in ? t.in.join(' ') : ''} ${t.out ? t.out.join(' ') : ''}`.toLowerCase().includes(q));
    box.innerHTML = found.length ? found.map((t) => `<a class="result" href="${toolPath(t)}" data-link role="option"><span>${t.icon}</span><div><b>${esc(t.name)}</b><small>${esc(catOf(t.cat).name)}</small></div></a>`).join('') : '<div class="noresult">Ничего не найдено. Попробуйте другой запрос.</div>';
    box.style.display = 'block'; idx = -1;
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(); inp.blur(); }
    else if (e.key === 'ArrowDown' && found.length) { e.preventDefault(); idx = (idx + 1) % found.length; mark(); }
    else if (e.key === 'ArrowUp' && found.length) { e.preventDefault(); idx = (idx - 1 + found.length) % found.length; mark(); }
    else if (e.key === 'Enter' && found.length) { e.preventDefault(); navigate(toolPath(found[Math.max(0, idx)])); close(); inp.value = ''; }
  });
  box.addEventListener('click', () => { close(); inp.value = ''; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) close(); });
}
