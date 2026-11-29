import { initTheme } from './theme.js';
import { initNavigation, navigate } from './navigation.js';
import { initSearch } from './search.js';
import { initHome } from './home.js';
import { toast } from './ui.js';

initTheme();
initSearch(navigate);
initHome(navigate);
initNavigation();

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); toast('Номер скопирован', 'ok'); }
  catch { toast('Не удалось скопировать. Номер: ' + b.dataset.copy, 'err', 6000); }
});
