import { esc } from './util.js';
export function toast(msg, type = 'info', ms = 3500) {
  const box = document.getElementById('toasts'), el = document.createElement('div');
  el.className = `toast ${type}`; el.textContent = msg; box.appendChild(el);
  setTimeout(() => el.remove(), ms);
}
// Модальное окно. Возвращает Promise: false (отмена), true (OK) или value выбранной радиокнопки name=pick
export function modal({ title, html = '', ok = 'OK', cancel = 'Отмена' }) {
  const back = document.getElementById('modal'), prev = document.activeElement;
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${html}<div class="modal-actions"><button class="btn secondary" type="button" data-m="0">${esc(cancel)}</button><button class="btn" type="button" data-m="1">${esc(ok)}</button></div></div>`;
  back.classList.add('show');
  return new Promise((resolve) => {
    const done = (v) => {
      if (v) { const r = back.querySelector('input[name=pick]:checked'); if (r) v = r.value; }
      back.classList.remove('show'); back.innerHTML = ''; document.removeEventListener('keydown', key); prev?.focus?.(); resolve(v);
    };
    const key = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', key);
    back.onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) done(b.dataset.m === '1'); else if (e.target === back) done(false); };
    back.querySelector('[data-m="1"]').focus();
  });
}
