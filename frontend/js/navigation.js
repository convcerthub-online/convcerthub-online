import { routeInfo, OG_IMAGE } from './data.js';
import { categoryPage, allToolsPage, staticPage, notFound } from './pages.js';
import { renderTool } from './tools.js';

const $ = (s) => document.querySelector(s);
const home = () => $('#homePage'), dyn = () => $('#dynamicPage'), content = () => $('#pageContent');

// Обновляет <head> под текущую страницу (на сервере те же данные подставляются в HTML — см. backend/routes/seo.js)
function setMeta(info) {
  const origin = location.origin, nf = info.kind === 'notfound', url = nf ? null : origin + info.canonical, img = origin + OG_IMAGE;
  document.title = info.title;
  const make = (tag, attrs) => Object.assign(document.createElement(tag), attrs);
  const meta = (attr, name, v) => { let e = document.querySelector(`meta[${attr}="${name}"]`); if (!e) { e = document.createElement('meta'); e.setAttribute(attr, name); document.head.appendChild(e); } e.setAttribute('content', v); };
  meta('name', 'description', info.desc); meta('property', 'og:title', info.title); meta('property', 'og:description', info.desc);
  meta('name', 'twitter:title', info.title); meta('name', 'twitter:description', info.desc);
  meta('property', 'og:image', img); meta('name', 'twitter:image', img);
  let canon = document.querySelector('link[rel=canonical]'), ogUrl = document.querySelector('meta[property="og:url"]');
  if (url) {
    if (!canon) { canon = make('link', { rel: 'canonical' }); document.head.appendChild(canon); }
    canon.setAttribute('href', url); meta('property', 'og:url', url);
  } else { canon?.remove(); ogUrl?.remove(); }
  const robots = document.querySelector('meta[name=robots]');
  if (nf) meta('name', 'robots', 'noindex'); else robots?.remove();
}

export function render(path) {
  const info = routeInfo(path), root = content(), showHome = info.kind === 'home';
  home().style.display = showHome ? 'block' : 'none'; dyn().classList.toggle('active', !showHome);
  if (info.kind === 'category') categoryPage(info.cat, root);
  else if (info.kind === 'tool') renderTool(info.tool, root);
  else if (info.kind === 'tools') allToolsPage(root);
  else if (info.kind === 'page') staticPage(info.key, root);
  else if (info.kind === 'notfound') notFound(root);
  setMeta(info);
  document.querySelectorAll('.navlinks a').forEach((l) => l.classList.toggle('active', l.dataset.page === info.active));
  $('#navlinks').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const h1 = showHome ? null : root.querySelector('h1'); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
}

export function navigate(path) { if (path !== location.pathname) history.pushState({}, '', path); render(location.pathname); }

export function initNavigation() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-link]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); navigate(a.getAttribute('href'));
  });
  window.addEventListener('popstate', () => render(location.pathname));
  $('#menuBtn').addEventListener('click', () => { const o = $('#navlinks').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', String(o)); });
  render(location.pathname);
}
