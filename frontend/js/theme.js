const KEY = 'converthub:theme';
export function initTheme() {
  const btn = document.getElementById('themeBtn'); let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { }
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const apply = (d) => { document.body.classList.toggle('dark', d); btn.textContent = d ? '☀' : '☾'; btn.setAttribute('aria-pressed', String(d)); };
  apply(dark);
  btn.addEventListener('click', () => { const d = !document.body.classList.contains('dark'); apply(d); try { localStorage.setItem(KEY, d ? 'dark' : 'light'); } catch { } });
}
