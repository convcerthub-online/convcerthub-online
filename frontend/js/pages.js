import { CATEGORIES, PAGES, TOOLS, toolPath, toolsOfCat, plural } from './data.js';
import { esc } from './util.js';
import { toast } from './ui.js';

const COLORS = ['c-blue', 'c-purple', 'c-green', 'c-orange'];
export const card = (t, i, name, desc) => `<a class="tool-card" href="${toolPath(t)}" data-link data-cat="${t.cat}"><span class="tool-arrow">↗</span><div class="tool-icon ${COLORS[i % 4]}">${t.icon}</div><h3>${esc(name || t.name)}</h3><p>${esc(desc || t.desc)}</p></a>`;
export const countLabel = (n) => `${n} ${plural(n, ['инструмент', 'инструмента', 'инструментов'])}`;
const crumb = (...p) => `<nav class="crumb" aria-label="Навигация"><a href="/" data-link>Главная</a> / ${p.join(' / ')}</nav>`;
const promo = `<div class="promo"><div><h3>Хотите собственный онлайн-сервис?</h3><p>Создадим индивидуальный сайт или веб-платформу под ваши задачи.</p></div><a class="btn" href="/contacts" data-link>Заказать разработку ↗</a></div>`;

function bindFilter(root) {
  const inp = root.querySelector('#catSearch'), chips = root.querySelectorAll('.chip'); let cat = 'all';
  const apply = () => { const q = (inp?.value || '').toLowerCase().trim(); let n = 0; root.querySelectorAll('#toolGrid .tool-card').forEach((el) => { const ok = (cat === 'all' || el.dataset.cat === cat) && el.textContent.toLowerCase().includes(q); el.style.display = ok ? '' : 'none'; n += ok; }); root.querySelector('#emptyMsg').style.display = n ? 'none' : 'block'; };
  inp && inp.addEventListener('input', apply);
  chips.forEach((c) => c.addEventListener('click', () => { cat = c.dataset.cat; chips.forEach((x) => x.classList.toggle('on', x === c)); apply(); }));
}

export function categoryPage(cat, root) {
  const items = toolsOfCat(cat.id);
  root.innerHTML = `${crumb(esc(cat.name))}<h1>${esc(cat.title)}</h1><p class="page-intro">${esc(cat.desc)} Подберите подходящий инструмент и выполните нужное действие с файлом.</p>
  <input class="page-search" id="catSearch" type="search" placeholder="⌕  Найти инструмент в категории..." aria-label="Поиск по категории">
  <div class="tools-grid" id="toolGrid">${items.map((t, i) => card(t, i)).join('')}<div class="empty" id="emptyMsg" style="display:none">Ничего не найдено. Попробуйте другой запрос.</div></div>
  <section class="section"><h2>Работайте с файлами удобнее</h2><p class="page-intro">Выберите инструмент, добавьте файл и настройте параметры. Большинство операций выполняется прямо в браузере — файлы не покидают ваше устройство.</p></section>`;
  bindFilter(root);
}

export function allToolsPage(root) {
  root.innerHTML = `${crumb('Все инструменты')}<h1>Все инструменты</h1><p class="page-intro">Весь каталог ConvertHub: ${countLabel(TOOLS.length)} в ${CATEGORIES.length} категориях.</p>
  <input class="page-search" id="catSearch" type="search" placeholder="⌕  Найти инструмент..." aria-label="Поиск по инструментам">
  <div class="chips" role="group" aria-label="Фильтр по категории"><button class="chip on" data-cat="all" type="button">Все</button>${CATEGORIES.filter((c) => c.id !== 'documents').map((c) => `<button class="chip" data-cat="${c.id}" type="button">${esc(c.name)}</button>`).join('')}</div>
  <div class="tools-grid" id="toolGrid">${TOOLS.map((t, i) => card(t, i)).join('')}<div class="empty" id="emptyMsg" style="display:none">Ничего не найдено.</div></div>`;
  // у документов и PDF одни инструменты в каталоге: чип «PDF» включает и документные
  root.querySelectorAll('#toolGrid .tool-card[data-cat="documents"]').forEach((el) => (el.dataset.cat = 'pdf'));
  bindFilter(root);
}

const FAQ = [
  ['Нужно ли регистрироваться?', 'Нет. Все инструменты доступны сразу, без аккаунта.'],
  ['Это бесплатно?', 'Да, все инструменты ConvertHub бесплатны.'],
  ['Какие форматы поддерживаются?', 'Видео: MP4, AVI, MOV, MKV, WEBM. Изображения: JPG, PNG, WEBP, GIF, SVG, HEIC. Аудио: MP3, WAV, M4A, FLAC, OGG, AAC. Документы: PDF, DOCX, DOC, ODT, RTF. Архивы: ZIP, RAR, 7Z. Точный список указан на странице каждого инструмента.'],
  ['Что происходит с моими файлами?', 'Почти все операции выполняются локально в вашем браузере — файл не загружается на сервер. Исключение — конвертация Word в PDF: файл временно передаётся на сервер, конвертируется и сразу удаляется.'],
  ['Почему обработка видео идёт долго?', 'Видео обрабатывается через FFmpeg, скомпилированный в WebAssembly и запущенный в вашем браузере. Это безопаснее для приватности, но медленнее настольных программ. Для больших файлов используйте компьютер.'],
  ['Почему PDF в Word не сохраняет оформление?', 'Инструмент извлекает текст из PDF и собирает из него DOCX. Таблицы, изображения и сложная вёрстка не переносятся, а сканы без текстового слоя не распознаются (OCR не реализован).'],
  ['Есть ли ограничения на размер файлов?', 'Да, они зависят от инструмента: например, 500 МБ для видео, 100 МБ для PDF, 50 МБ для изображений. Лимит показан на странице инструмента.'],
];

const TEXT = {
  about: ['Инструменты, которые экономят время', `<p>ConvertHub — набор онлайн-инструментов для повседневной работы с файлами: конвертация видео, изображений, аудио и документов, работа с PDF и архивами, а также небольшие утилиты вроде генератора QR-кодов и паролей.</p><p>Главный принцип — приватность и простота: файлы обрабатываются в вашем браузере, регистрация не нужна, интерфейс не перегружен.</p>`],
  how: ['Три простых шага', `<p><b>1. Выберите инструмент.</b> Откройте категорию или воспользуйтесь поиском в шапке сайта.</p><p><b>2. Добавьте файл.</b> Перетащите его в область загрузки или выберите на устройстве. Сайт проверит формат, размер и содержимое файла.</p><p><b>3. Запустите и скачайте.</b> Настройте параметры, нажмите кнопку и скачайте готовый файл.</p>`],
  privacy: ['Политика конфиденциальности', `<div class="legal"><h2>Какие данные мы обрабатываем</h2><p>Файлы, которые вы выбираете в инструментах, обрабатываются локально в вашем браузере и не отправляются на сервер. Единственные исключения — форма «Контакты» (имя, email и текст сообщения передаются владельцу сайта через Telegram) и инструмент «Word в PDF»: файл передаётся на сервер, сохраняется во временной папке только на время конвертации и удаляется сразу после ответа (в том числе при ошибке).</p><h2>Что хранится в вашем браузере</h2><p>В localStorage сохраняются выбранная тема оформления и история последних операций (названия файлов, названия инструментов и размеры — без содержимого файлов). Историю можно очистить на главной странице.</p><h2>Форма обратной связи</h2><p>Имя, email и текст сообщения из формы на странице «Контакты» сохраняются на сервере, чтобы мы могли ответить. Мы не передаём эти данные третьим лицам.</p><h2>Cookies и аналитика</h2><p>Сайт не использует cookies и не содержит сторонней аналитики. Шрифты загружаются с Google Fonts, поэтому ваш браузер обращается к серверам Google.</p><h2>Безопасность</h2><p>Тип и размер файлов проверяются, загруженные файлы никогда не исполняются, лимиты запросов ограничены, временные файлы удаляются.</p></div>`],
};

export function staticPage(key, root) {
  const name = PAGES[key].name;
  if (key === 'faq') {
    root.innerHTML = `${crumb('FAQ')}<h1>Часто задаваемые вопросы</h1><p class="page-intro">Коротко о том, как устроен ConvertHub.</p><div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`; return;
  }
  if (key === 'contacts') return contactsPage(root);
  const [h, body] = TEXT[key];
  root.innerHTML = `${crumb(esc(name))}<h1>${esc(h)}</h1><div class="page-intro">${body}</div>${key === 'privacy' ? '' : promo}`;
}

function contactsPage(root) {
  root.innerHTML = `${crumb('Контакты')}<h1>Давайте обсудим ваш проект</h1><p class="page-intro">Расскажите о задаче — мы поможем превратить идею в работающий веб-проект.</p>
  <form class="contact-form" id="contactForm" novalidate><label for="cName">Ваше имя</label><input id="cName" name="name" required maxlength="100" placeholder="Как к вам обращаться" autocomplete="name"><label for="cEmail">Email для связи</label><input id="cEmail" name="email" type="email" required maxlength="200" placeholder="name@example.com" autocomplete="email"><label for="cMsg">Расскажите о проекте</label><textarea id="cMsg" name="message" rows="5" required minlength="10" maxlength="3000" placeholder="Какой сайт или сервис вам нужен?"></textarea><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" id="cBtn">Отправить сообщение ↗</button><div class="notice">Данные используются только для ответа. Подробнее — в <a class="text-link" href="/privacy" data-link>политике конфиденциальности</a>.</div></form><div class="social-links"><h3>Или напишите напрямую</h3><a href="https://t.me/Jehwow" target="_blank" rel="noopener noreferrer">Telegram: @Jehwow</a><a href="https://vk.ru/id1131293088" target="_blank" rel="noopener noreferrer">ВКонтакте</a><a href="mailto:alexsus9153@gmail.com">alexsus9153@gmail.com</a></div><section class="donate" id="donate"><div class="donate-qr"><img src="/frontend/assets/images/donate-qr.png" alt="QR-код для перевода через Сбербанк" width="180" height="180" loading="lazy"></div><div class="donate-body"><div class="promo-tag">ПОДДЕРЖКА ПРОЕКТА</div><h3>Поддержите наш проект</h3><p>ConvertHub бесплатный и без рекламы. Если сервис вам помог, можно отправить любую сумму на его развитие: отсканируйте QR-код в приложении банка или нажмите кнопку.</p><div class="donate-actions"><a class="btn" href="https://www.sberbank.ru/ru/choise_bank?requisiteNumber=79669871261&amp;bankCode=100000000111" target="_blank" rel="noopener noreferrer">Перевести через Сбербанк ↗</a><button type="button" class="btn ghost" data-copy="+79669871261">Скопировать номер</button></div><small>Перевод по номеру телефона: +7 966 987-12-61</small></div></section>`;
  const form = root.querySelector('#contactForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(form)), btn = root.querySelector('#cBtn');
    if (!d.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email) || d.message.trim().length < 10) return toast('Заполните имя, корректный email и сообщение (от 10 символов).', 'err');
    btn.disabled = true;
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Не удалось отправить сообщение.');
      form.reset(); toast('Спасибо! Сообщение отправлено.', 'ok');
    } catch (err) { toast(err.message, 'err', 6000); } finally { btn.disabled = false; }
  });
}

export function notFound(root) {
  root.innerHTML = `${crumb('Страница не найдена')}<h1>Страница не найдена</h1><p class="page-intro">Такой страницы нет. Вернитесь на главную или воспользуйтесь поиском инструментов.</p><a class="btn" href="/" data-link>На главную</a>`;
}
