// Реестр страниц и инструментов ConvertHub. Только данные — без обращения к DOM,
// поэтому файл используют и браузер, и сервер (sitemap).
export const CATEGORIES = [
  { id: 'video', slug: 'video', name: 'Видео', icon: '▶', title: 'Видео-инструменты', desc: 'Конвертируйте, сжимайте и обрезайте видео прямо в браузере.' },
  { id: 'images', slug: 'images', name: 'Изображения', icon: '▧', title: 'Инструменты для изображений', desc: 'Меняйте формат, размер и качество изображений.' },
  { id: 'audio', slug: 'audio', name: 'Аудио', icon: '♫', title: 'Аудио-инструменты', desc: 'Конвертация, обрезка и сжатие аудиофайлов.' },
  { id: 'documents', slug: 'documents', name: 'Документы', icon: '▤', title: 'Документы', desc: 'Преобразуйте документы между PDF, Word и изображениями.' },
  { id: 'pdf', slug: 'pdf', name: 'PDF', icon: '▧', title: 'Инструменты для PDF', desc: 'Объединяйте, разделяйте, сжимайте и редактируйте PDF.' },
  { id: 'archives', slug: 'archives', name: 'Архивы', icon: '▣', title: 'Архивы', desc: 'Создавайте ZIP и распаковывайте ZIP, RAR и 7Z.' },
  { id: 'other', slug: 'other', name: 'Другие инструменты', icon: '✧', title: 'Другие инструменты', desc: 'QR-коды, единицы измерения, пароли и метаданные файлов.' },
];
export const PAGES = {
  tools: { path: '/tools', name: 'Все инструменты' },
  faq: { path: '/faq', name: 'FAQ' },
  about: { path: '/about', name: 'О проекте' },
  how: { path: '/how-it-works', name: 'Как пользоваться' },
  contacts: { path: '/contacts', name: 'Контакты' },
  privacy: { path: '/privacy', name: 'Политика конфиденциальности' },
};

const VID = ['mp4', 'mov', 'mkv', 'webm', 'avi'];
const IMG = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const AUD = ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac'];
const q = (v, l) => [v, l];
const BR = (def) => ({ id: 'bitrate', label: 'Битрейт', type: 'select', value: def, options: [q('128k', '128 кбит/с'), q('192k', '192 кбит/с'), q('256k', '256 кбит/с'), q('320k', '320 кбит/с')] });
const Q = (def) => ({ id: 'quality', label: 'Качество, %', type: 'number', value: def, min: 10, max: 100 });
const RANGE = (label) => [{ id: 'ranges', label, type: 'text', value: '', wide: true }];
const SCALE = [{ id: 'scale', label: 'Разрешение', type: 'select', value: '2', options: [q('1.5', 'Среднее (~110 dpi)'), q('2', 'Высокое (~144 dpi)'), q('3', 'Очень высокое (~216 dpi)')] }];
const TRIM = (end) => [{ id: 'start', label: 'Начало (сек или мм:сс)', type: 'text', value: '0' }, { id: 'end', label: 'Конец (сек или мм:сс)', type: 'text', value: end }];
const img = (id, name, desc, inn, out, to, opts, extra = {}) => ({ id, cat: 'images', name, desc, icon: '▧', in: inn, out, multiple: true, maxMB: 50, proc: ['image', 'convert', { to }], ...(opts ? { opts } : {}), ...extra });

// proc: [модуль, функция, параметры]; mode: 'files' (загрузка файлов) | 'form' (без файлов)
export const TOOLS = [
  // ---------- Видео ----------
  { id: 'mp4-to-avi', cat: 'video', name: 'MP4 в AVI', desc: 'Преобразовать видео в AVI', icon: '▶', in: ['mp4'], out: ['avi'], maxMB: 500, proc: ['video', 'convert', { to: 'avi' }] },
  { id: 'avi-to-mp4', cat: 'video', name: 'AVI в MP4', desc: 'Универсальный формат MP4', icon: '▶', in: ['avi'], out: ['mp4'], maxMB: 500, proc: ['video', 'convert', { to: 'mp4' }] },
  { id: 'mov-to-mp4', cat: 'video', name: 'MOV в MP4', desc: 'Конвертация видеофайлов', icon: '▶', in: ['mov'], out: ['mp4'], maxMB: 500, proc: ['video', 'convert', { to: 'mp4' }] },
  { id: 'mkv-to-mp4', cat: 'video', name: 'MKV в MP4', desc: 'Совместимость с устройствами', icon: '▶', in: ['mkv'], out: ['mp4'], maxMB: 500, proc: ['video', 'convert', { to: 'mp4' }] },
  { id: 'webm-to-mp4', cat: 'video', name: 'WEBM в MP4', desc: 'Преобразовать WEBM', icon: '▶', in: ['webm'], out: ['mp4'], maxMB: 500, proc: ['video', 'convert', { to: 'mp4' }] },
  { id: 'mp4-to-gif', cat: 'video', name: 'MP4 в GIF', desc: 'Создать GIF из видео', icon: '▧', in: VID, out: ['gif'], maxMB: 200, alias: ['Видео в GIF'], proc: ['video', 'toGif'],
    opts: [{ id: 'fps', label: 'Кадров в секунду', type: 'number', value: 12, min: 1, max: 30 }, { id: 'width', label: 'Ширина, px', type: 'number', value: 480, min: 64, max: 1280 }, { id: 'dur', label: 'Макс. длительность, сек', type: 'number', value: 10, min: 1, max: 60 }] },
  { id: 'video-to-mp3', cat: 'video', name: 'Видео в MP3', desc: 'Извлечь аудиодорожку', icon: '♫', in: VID, out: ['mp3'], maxMB: 500, alias: ['MP4 в MP3'], proc: ['video', 'toMp3'], opts: [BR('192k')] },
  { id: 'video-compress', cat: 'video', name: 'Сжатие видео', desc: 'Уменьшить размер файла', icon: '⇣', in: VID, out: ['mp4'], maxMB: 500, proc: ['video', 'compress'],
    opts: [{ id: 'crf', label: 'Качество', type: 'select', value: '28', options: [q('24', 'Высокое (больше файл)'), q('28', 'Среднее'), q('33', 'Сильное сжатие')] }] },
  { id: 'video-resize', cat: 'video', name: 'Изменение разрешения', desc: 'Настроить размер кадра', icon: '▣', in: VID, out: ['mp4'], maxMB: 500, proc: ['video', 'resize'],
    opts: [{ id: 'height', label: 'Высота кадра', type: 'select', value: '720', options: [q('240', '240p'), q('360', '360p'), q('480', '480p'), q('720', '720p (HD)'), q('1080', '1080p (Full HD)')] }] },
  { id: 'video-trim', cat: 'video', name: 'Обрезка видео', desc: 'Выбрать нужный фрагмент', icon: '✂', in: VID, out: ['mp4'], maxMB: 500, proc: ['video', 'trim'], opts: TRIM('10') },
  // ---------- Изображения ----------
  img('jpg-to-png', 'JPG в PNG', 'Преобразовать изображение', ['jpg', 'jpeg'], ['png'], 'png'),
  img('png-to-jpg', 'PNG в JPG', 'Уменьшить размер изображения', ['png'], ['jpg'], 'jpg', [Q(90)]),
  img('webp-to-jpg', 'WEBP в JPG', 'Сделать изображение совместимым', ['webp'], ['jpg'], 'jpg', [Q(90)]),
  img('jpg-to-webp', 'JPG в WEBP', 'Современный формат изображений', ['jpg', 'jpeg'], ['webp'], 'webp', [Q(85)]),
  { id: 'heic-to-jpg', cat: 'images', name: 'HEIC в JPG', desc: 'Открывать фото на любых устройствах', icon: '▧', in: ['heic', 'heif'], out: ['jpg'], multiple: true, maxMB: 50, proc: ['image', 'heic'], opts: [Q(90)] },
  img('svg-to-png', 'SVG в PNG', 'Растровое изображение из SVG', ['svg'], ['png'], 'png', [{ id: 'width', label: 'Ширина PNG, px (0 — как в SVG)', type: 'number', value: 0, min: 0, max: 8000 }], { icon: '◇', maxMB: 10 }),
  img('gif-to-png', 'GIF в PNG', 'Извлечь кадр GIF', ['gif'], ['png'], 'png', null, { note: 'Сохраняется первый кадр анимации.' }),
  { id: 'image-compress', cat: 'images', name: 'Сжатие изображений', desc: 'Оптимизировать размер', icon: '⇣', in: IMG, out: ['jpg', 'webp'], multiple: true, maxMB: 50, proc: ['image', 'compress'],
    opts: [{ id: 'format', label: 'Формат результата', type: 'select', value: 'webp', options: [q('webp', 'WEBP (лучше сжатие)'), q('jpg', 'JPG')] }, Q(75)] },
  { id: 'image-resize', cat: 'images', name: 'Изменение размера', desc: 'Настроить ширину и высоту', icon: '↔', in: IMG, out: ['jpg', 'png', 'webp'], multiple: true, maxMB: 50, proc: ['image', 'resize'],
    opts: [{ id: 'width', label: 'Ширина, px (0 — авто)', type: 'number', value: 1280, min: 0, max: 10000 }, { id: 'height', label: 'Высота, px (0 — авто)', type: 'number', value: 0, min: 0, max: 10000 }, { id: 'format', label: 'Формат', type: 'select', value: 'same', options: [q('same', 'Как у исходного'), q('png', 'PNG'), q('jpg', 'JPG'), q('webp', 'WEBP')] }] },
  { id: 'image-crop', cat: 'images', name: 'Обрезка изображений', desc: 'Оставить нужную область', icon: '✂', in: IMG, out: ['jpg', 'png', 'webp'], maxMB: 50, proc: ['image', 'crop'],
    opts: [{ id: 'x', label: 'Отступ слева, %', type: 'number', value: 0, min: 0, max: 99 }, { id: 'y', label: 'Отступ сверху, %', type: 'number', value: 0, min: 0, max: 99 }, { id: 'w', label: 'Ширина области, %', type: 'number', value: 100, min: 1, max: 100 }, { id: 'h', label: 'Высота области, %', type: 'number', value: 100, min: 1, max: 100 }] },
  // ---------- Аудио ----------
  { id: 'mp3-to-wav', cat: 'audio', name: 'MP3 в WAV', desc: 'Несжатый аудиоформат', icon: '♫', in: ['mp3'], out: ['wav'], maxMB: 200, proc: ['audio', 'toWav'] },
  ...[['wav', 'WAV в MP3', 'Компактный аудиофайл', ['wav']], ['m4a', 'M4A в MP3', 'Конвертация аудио', ['m4a']], ['flac', 'FLAC в MP3', 'Сделать файл компактнее', ['flac']], ['ogg', 'OGG в MP3', 'Преобразовать OGG', ['ogg']], ['aac', 'AAC в MP3', 'Универсальный формат аудио', ['aac', 'm4a']]].map(([k, name, desc, inn]) => (
    { id: `${k}-to-mp3`, cat: 'audio', name, desc, icon: '♫', in: inn, out: ['mp3'], maxMB: 200, proc: ['audio', 'toMp3'], opts: [BR('192k')] })),
  { id: 'audio-trim', cat: 'audio', name: 'Обрезка аудио', desc: 'Выбрать фрагмент записи', icon: '✂', in: AUD, out: ['mp3'], maxMB: 200, proc: ['audio', 'trim'], opts: TRIM('30') },
  { id: 'audio-compress', cat: 'audio', name: 'Сжатие аудио', desc: 'Уменьшить размер аудио', icon: '⇣', in: AUD, out: ['mp3'], maxMB: 200, proc: ['audio', 'compress'], opts: [{ id: 'bitrate', label: 'Битрейт', type: 'select', value: '96k', options: [q('64k', '64 кбит/с (речь)'), q('96k', '96 кбит/с'), q('128k', '128 кбит/с')] }] },
  // ---------- Документы / PDF ----------
  { id: 'pdf-to-word', cat: 'documents', lists: ['documents', 'pdf'], name: 'PDF в Word', desc: 'Редактируйте содержимое документа', icon: '▤', in: ['pdf'], out: ['docx'], maxMB: 100, proc: ['pdf', 'toWord'], note: 'Извлекается текст PDF. Сложная вёрстка, таблицы и изображения не переносятся; сканы без текстового слоя не поддерживаются.' },
  { id: 'word-to-pdf', cat: 'documents', lists: ['documents', 'pdf'], name: 'Word в PDF', desc: 'Подготовить документ к отправке', icon: '▤', in: ['docx', 'doc', 'odt', 'rtf'], out: ['pdf'], maxMB: 25, server: 'libreoffice', proc: ['server', 'officeToPdf'], note: 'Выполняется на сервере через LibreOffice. Файл удаляется сразу после конвертации.' },
  { id: 'pdf-to-jpg', cat: 'documents', lists: ['documents', 'pdf'], name: 'PDF в JPG', desc: 'Страницы PDF как изображения', icon: '▧', in: ['pdf'], out: ['jpg'], maxMB: 100, proc: ['pdf', 'toImages', { to: 'jpg' }], opts: SCALE },
  { id: 'jpg-to-pdf', cat: 'documents', lists: ['documents', 'pdf'], name: 'JPG в PDF', desc: 'Собрать изображения в PDF', icon: '▤', in: ['jpg', 'jpeg', 'png', 'webp'], out: ['pdf'], multiple: true, maxMB: 50, proc: ['pdf', 'imagesToPdf'] },
  { id: 'pdf-to-png', cat: 'documents', lists: ['documents', 'pdf'], name: 'PDF в PNG', desc: 'Экспортировать страницы', icon: '▧', in: ['pdf'], out: ['png'], maxMB: 100, proc: ['pdf', 'toImages', { to: 'png' }], opts: SCALE },
  { id: 'merge-pdf', cat: 'pdf', name: 'Объединение PDF', desc: 'Соединить несколько документов', icon: '＋', in: ['pdf'], out: ['pdf'], multiple: true, minFiles: 2, maxMB: 100, proc: ['pdf', 'merge'] },
  { id: 'split-pdf', cat: 'pdf', name: 'Разделение PDF', desc: 'Разделить документ на части', icon: '↗', in: ['pdf'], out: ['pdf'], maxMB: 100, proc: ['pdf', 'split'], opts: RANGE('Диапазоны страниц (например 1-3, 5, 7-9). Пусто — каждая страница отдельно') },
  { id: 'compress-pdf', cat: 'pdf', name: 'Сжатие PDF', desc: 'Уменьшить размер документа', icon: '⇣', in: ['pdf'], out: ['pdf'], maxMB: 100, proc: ['pdf', 'compress'], opts: [{ id: 'mode', label: 'Режим', type: 'select', value: 'light', wide: true, options: [q('light', 'Без потерь: оптимизация структуры (выигрыш небольшой)'), q('strong', 'Сильное: страницы превращаются в изображения (текст перестаёт быть выделяемым)')] }, { id: 'quality', label: 'Качество изображений при сильном сжатии, %', type: 'number', value: 60, min: 20, max: 95 }] },
  { id: 'delete-pages', cat: 'pdf', name: 'Удаление страниц', desc: 'Убрать ненужные страницы', icon: '✕', in: ['pdf'], out: ['pdf'], maxMB: 100, proc: ['pdf', 'deletePages'], opts: RANGE('Какие страницы удалить (например 2, 4-6)') },
  { id: 'extract-pages', cat: 'pdf', name: 'Извлечение страниц', desc: 'Сохранить выбранные страницы', icon: '⇧', in: ['pdf'], out: ['pdf'], maxMB: 100, proc: ['pdf', 'extractPages'], opts: RANGE('Какие страницы оставить (например 1-3, 8)') },
  // ---------- Архивы ----------
  { id: 'create-zip', cat: 'archives', name: 'Создать ZIP', desc: 'Упаковать файлы в ZIP', icon: '▣', in: ['*'], out: ['zip'], multiple: true, maxMB: 500, proc: ['archive', 'createZip'] },
  { id: 'unzip', cat: 'archives', name: 'Распаковать ZIP', desc: 'Извлечь файлы из архива', icon: '▤', in: ['zip'], out: ['*'], maxMB: 500, proc: ['archive', 'unzip'] },
  { id: 'unrar', cat: 'archives', name: 'Распаковать RAR', desc: 'Открыть архив RAR', icon: '▤', in: ['rar'], out: ['*'], maxMB: 500, proc: ['archive', 'libarchive'], note: 'Архивы RAR с паролем не поддерживаются.' },
  { id: 'un7z', cat: 'archives', name: 'Распаковать 7Z', desc: 'Извлечь содержимое 7Z', icon: '▤', in: ['7z'], out: ['*'], maxMB: 500, proc: ['archive', 'libarchive'], note: '7Z-архивы с паролем не поддерживаются.' },
  // ---------- Другие ----------
  { id: 'qr-code', cat: 'other', name: 'Генератор QR-кодов', desc: 'Создать QR-код', icon: '▦', mode: 'form', out: ['png'], proc: ['other', 'qr'], action: 'Создать QR-код',
    opts: [{ id: 'text', label: 'Текст или ссылка', type: 'textarea', value: 'https://', wide: true }, { id: 'ecc', label: 'Коррекция ошибок', type: 'select', value: 'M', options: [q('L', 'L (7%)'), q('M', 'M (15%)'), q('Q', 'Q (25%)'), q('H', 'H (30%)')] }, { id: 'size', label: 'Размер модуля, px', type: 'number', value: 8, min: 2, max: 20 }] },
  { id: 'unit-converter', cat: 'other', name: 'Конвертер единиц', desc: 'Перевести единицы измерения', icon: '⇄', mode: 'form', proc: ['other', 'units'], action: 'Перевести',
    opts: [{ id: 'kind', label: 'Величина', type: 'select', value: 'length', options: [q('length', 'Длина'), q('mass', 'Масса'), q('temp', 'Температура'), q('volume', 'Объём'), q('speed', 'Скорость'), q('area', 'Площадь')] }, { id: 'value', label: 'Значение', type: 'number', value: 1, step: 'any' }, { id: 'from', label: 'Из', type: 'select', value: '', options: [] }, { id: 'to', label: 'В', type: 'select', value: '', options: [] }] },
  { id: 'filesize', cat: 'other', name: 'Размеры файлов', desc: 'Конвертер единиц размера', icon: '▤', mode: 'form', proc: ['other', 'filesize'], action: 'Перевести',
    opts: [{ id: 'value', label: 'Значение', type: 'number', value: 1, min: 0, step: 'any' }, { id: 'unit', label: 'Единица', type: 'select', value: 'MB', options: [q('B', 'Байты'), q('KB', 'Килобайты'), q('MB', 'Мегабайты'), q('GB', 'Гигабайты'), q('TB', 'Терабайты')] }, { id: 'base', label: 'Система', type: 'select', value: '1024', options: [q('1024', 'Двоичная (1 КБ = 1024 Б)'), q('1000', 'Десятичная (1 КБ = 1000 Б)')] }] },
  { id: 'password-generator', cat: 'other', name: 'Генератор паролей', desc: 'Создать надёжную комбинацию', icon: '✧', mode: 'form', proc: ['other', 'password'], action: 'Сгенерировать',
    opts: [{ id: 'len', label: 'Длина', type: 'number', value: 16, min: 8, max: 128 }, ...['upper:Заглавные буквы', 'digits:Цифры', 'symbols:Спецсимволы'].map((s) => { const [id, label] = s.split(':'); return { id, label, type: 'select', value: '1', options: [q('1', 'Да'), q('0', 'Нет')] }; })] },
  { id: 'metadata', cat: 'other', name: 'Метаданные', desc: 'Просмотреть свойства файла', icon: 'ⓘ', in: ['*'], maxMB: 500, proc: ['other', 'metadata'], action: 'Показать метаданные', note: 'Файл не загружается на сервер — данные читаются в браузере.' },
];

export const POPULAR = [
  ['video-to-mp3', 'MP4 в MP3', 'Извлеките звук из видео'], ['mov-to-mp4', null, 'Подготовьте видео к просмотру'], ['jpg-to-png', null, 'Измените формат изображения'],
  ['png-to-jpg', null, 'Уменьшите размер картинки'], ['webp-to-jpg', null, 'Конвертируйте WEBP в JPG'], ['pdf-to-word', null, 'Редактируйте PDF-документы'],
  ['word-to-pdf', null, 'Сохраните документ в PDF'], ['compress-pdf', null, 'Уменьшите размер PDF'], ['merge-pdf', null, 'Соедините несколько файлов'],
  ['mp3-to-wav', null, 'Преобразуйте аудиофайл'], ['mp4-to-gif', 'Видео в GIF', 'Создайте анимацию из видео'], ['image-compress', null, 'Оптимизируйте изображения'],
];

export const catOf = (id) => CATEGORIES.find((c) => c.id === id);
export const toolPath = (t) => `/${catOf(t.cat).slug}/${t.id}`;
export const toolsOfCat = (cid) => TOOLS.filter((t) => (t.lists || [t.cat]).includes(cid));
export const getTool = (id) => TOOLS.find((t) => t.id === id);
export const plural = (n, [a, b, c]) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
export const toolTitle = (t) => `${t.name} онлайн — бесплатно | ConvertHub`;
export const toolDescription = (t) => `${t.name}: ${t.desc.toLowerCase()}. Без регистрации, обработка прямо в браузере. ${t.note || ''}`.trim();

// ---------- Маршруты и SEO-данные страниц (общие для браузера и сервера) ----------
export const BRAND = ' | ConvertHub';
export const HOME_TITLE = 'ConvertHub — онлайн-конвертер видео, изображений, аудио и PDF';
export const HOME_DESC = 'ConvertHub: бесплатные онлайн-инструменты для конвертации видео, изображений, аудио, документов и PDF. Без регистрации, обработка прямо в браузере.';
export const NOT_FOUND_TITLE = 'Страница не найдена' + BRAND;
export const TOOLS_DESC = 'Полный каталог инструментов ConvertHub: видео, изображения, аудио, документы, PDF и архивы.';
export const OG_IMAGE = '/frontend/assets/images/og.png';
// Разбор адреса: kind = home | category | tools | page | tool | notfound.
// canonical — основной адрес страницы (у инструментов из «Документов» есть второй адрес в разделе PDF).
export function routeInfo(rawPath) {
  const path = String(rawPath || '/').replace(/\/+$/, '') || '/';
  if (path === '/') return { kind: 'home', path, canonical: '/', title: HOME_TITLE, desc: HOME_DESC, active: '/' };
  const seg = path.split('/');
  const bad = { kind: 'notfound', path, canonical: null, title: NOT_FOUND_TITLE, desc: HOME_DESC, active: null };
  if (seg[0] !== '' || seg.length > 3 || seg.slice(1).some((s) => !s)) return bad;
  const [a, b] = seg.slice(1);
  if (!b) {
    const c = CATEGORIES.find((x) => x.slug === a);
    if (c) return { kind: 'category', path, canonical: path, title: `${c.title} онлайн${BRAND}`, desc: c.desc, active: c.slug, cat: c };
    if (a === 'tools') return { kind: 'tools', path, canonical: path, title: 'Все инструменты' + BRAND, desc: TOOLS_DESC, active: null };
    const hit = Object.entries(PAGES).find(([, p]) => p.path === path);
    if (hit) return { kind: 'page', path, canonical: path, title: hit[1].name + BRAND, desc: `${hit[1].name} — ConvertHub: онлайн-инструменты для работы с файлами.`, active: null, key: hit[0] };
    return bad;
  }
  const t = getTool(b);
  if (t && (catOf(t.cat).slug === a || (t.lists || []).includes(a))) return { kind: 'tool', path, canonical: toolPath(t), title: toolTitle(t), desc: toolDescription(t), active: a, tool: t };
  return bad;
}
