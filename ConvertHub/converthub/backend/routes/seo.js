const path = require('path'), { pathToFileURL } = require('url');
let dataP;
const data = () => (dataP ||= import(pathToFileURL(path.join(__dirname, '..', '..', 'frontend', 'js', 'data.js')).href));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
async function sitemapXml(site) {
  const { CATEGORIES, TOOLS, PAGES, toolPath } = await data();
  const urls = ['/', ...CATEGORIES.map((c) => '/' + c.slug), ...Object.values(PAGES).map((p) => p.path), ...TOOLS.map(toolPath)];
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(site + u)}</loc><lastmod>${today}</lastmod><priority>${u === '/' ? '1.0' : u.split('/').length > 2 ? '0.8' : '0.6'}</priority></url>`).join('\n')}\n</urlset>\n`;
}
const robotsTxt = (site) => `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`;

// ---- Серверная подстановка SEO-данных страницы в index.html (для поисковиков и соцсетей без JavaScript) ----
const fs = require('fs'), zlib = require('zlib');
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const swap = (html, re, to) => html.replace(re, () => to);
let cache = { mtime: 0, tpl: '', pages: new Map() };

function build(tpl, info, site, og) {
  const url = info.canonical ? site + info.canonical : null, t = attr(info.title), d = attr(info.desc);
  let h = tpl;
  h = swap(h, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`);
  h = swap(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">`);
  h = swap(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${t}">`);
  h = swap(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${d}">`);
  h = swap(h, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${attr(og)}">`);
  h = swap(h, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${t}">`);
  h = swap(h, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${d}">`);
  h = swap(h, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${attr(og)}">`);
  if (url) {
    h = swap(h, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${attr(url)}">`);
    h = swap(h, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${attr(url)}">`);
  } else { // 404: без canonical и og:url (адрес из запроса в HTML не подставляем), с запретом индексации
    h = swap(h, /<link rel="canonical" href="[^"]*">\s*/, '');
    h = swap(h, /<meta property="og:url" content="[^"]*">/, '<meta name="robots" content="noindex">');
  }
  h = swap(h, /<noscript>[\s\S]*?<\/noscript>/, `<noscript><div class="wrap" style="padding:20px"><b>${t}</b><p>${d}</p><p>Для работы инструментов ConvertHub необходим JavaScript.</p></div></noscript>`);
  return h;
}

// { status, body, gzip } для адреса. Результат кэшируется до изменения index.html.
async function renderIndex(root, pathname, site) {
  const file = require('path').join(root, 'index.html'), st = fs.statSync(file);
  if (st.mtimeMs !== cache.mtime) cache = { mtime: st.mtimeMs, tpl: fs.readFileSync(file, 'utf8'), pages: new Map() };
  const { routeInfo, OG_IMAGE } = await data(), info = routeInfo(pathname), key = info.kind === 'notfound' ? '\0404' : info.path;
  let hit = cache.pages.get(key);
  if (!hit) {
    const body = Buffer.from(build(cache.tpl, info, site, site + OG_IMAGE), 'utf8');
    hit = { status: info.kind === 'notfound' ? 404 : 200, body, gzip: zlib.gzipSync(body) }; cache.pages.set(key, hit);
  }
  return hit;
}
module.exports = { sitemapXml, robotsTxt, renderIndex };
