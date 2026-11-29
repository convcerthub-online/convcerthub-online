# ConvertHub

Онлайн-инструменты для работы с файлами: конвертация видео, изображений, аудио, документов, работа с PDF и архивами, небольшие утилиты.
Дизайн — из прототипа `converthub-prototype.html` (палитра, шрифты DM Sans/Manrope, светлая/тёмная темы, адаптивность) без изменений в концепции.

**Принцип работы.** Почти все операции выполняются **в браузере пользователя** (файл не покидает устройство). На сервере (Node.js) — только раздача сайта, `sitemap.xml`/`robots.txt`, форма «Контакты» и единственная серверная конвертация: **Word → PDF через LibreOffice**.

## Быстрый старт

Требуется **Node.js 18+** (проверялось на 22).

```bash
npm install        # клиентские библиотеки (FFmpeg.wasm, PDF.js, pdf-lib, JSZip, heic2any, libarchive.js, qrcode-generator)
npm run check      # самопроверка: синтаксис, реестр инструментов, зависимости
npm start          # http://localhost:3000
```

Переменные окружения (необязательно):

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `PORT` | `3000` | порт сервера |
| `SITE_URL` | `http://localhost:PORT` | публичный адрес — попадает в `sitemap.xml` и `robots.txt` (**задайте на продакшене**) |
| `TG_BOT_TOKEN` | — | токен Telegram-бота, в который приходят сообщения из формы «Контакты» (**только на сервере, не в git**) |
| `TG_CHAT_ID` | — | числовой id чата, куда бот пишет |
| `MAX_OFFICE_MB` | `25` | лимит размера для Word → PDF |
| `SOFFICE_BIN` | авто | полный путь к LibreOffice (`soffice`/`soffice.exe`). Если не задан, сервер ищет в PATH и в стандартных папках (на Windows — `C:\Program Files\LibreOffice\program\soffice.exe`) |

Для режима разработки: `npm run dev` (автоперезапуск сервера).

### Word → PDF (серверная настройка)
Если LibreOffice установлен уже после запуска сервера, перезапуск не нужен: сервер перепроверяет наличие каждые ~10 секунд. На Windows установщик не добавляет `soffice` в PATH — сервер сам найдёт его в `Program Files`, либо укажите `SOFFICE_BIN`.

Нужен установленный LibreOffice (`soffice` в PATH):
```bash
sudo apt install libreoffice-writer      # Debian/Ubuntu
brew install --cask libreoffice          # macOS
```
Без него сайт работает, а страница «Word в PDF» честно сообщает, что инструмент недоступен.

## Что реализовано

**Видео** (FFmpeg.wasm): MP4→AVI, AVI/MOV/MKV/WEBM→MP4, видео→GIF, видео→MP3, сжатие, смена разрешения, обрезка.
**Изображения** (Canvas): JPG↔PNG, WEBP→JPG, JPG→WEBP, SVG→PNG, GIF→PNG (1-й кадр), сжатие, изменение размера, обрезка (по процентам); HEIC→JPG (heic2any). Пакетная обработка.
**Аудио** (FFmpeg.wasm): MP3→WAV, WAV/M4A/FLAC/OGG/AAC→MP3, обрезка, сжатие.
**Документы и PDF**: PDF→JPG/PNG (PDF.js), JPG/PNG/WEBP→PDF, объединение, разделение, удаление и извлечение страниц, сжатие (pdf-lib), PDF→Word (извлечение текста в DOCX), Word→PDF (сервер, LibreOffice).
**Архивы**: создание и распаковка ZIP (JSZip, защита от zip-бомб и `../` в путях), распаковка RAR и 7Z (libarchive.js).
**Другое**: генератор QR-кодов, конвертер единиц (6 величин), размеры файлов, генератор паролей (`crypto.getRandomValues`), просмотр метаданных (имя, размер, EXIF JPEG, длительность медиа, свойства PDF).

**Интерфейс:** drag&drop, имя/размер/формат файла, удаление и замена файла, проверка формата, размера **и сигнатуры содержимого**, реальный прогресс, скачивание результата (в т.ч. «всё одним ZIP»), тосты, модальные окна, skeleton-загрузка, поиск (с клавиатурой), фильтры каталога, история операций (только метаданные, `localStorage`), сохранение темы без вспышки при загрузке.
**SEO:** уникальные title/description/canonical/Open Graph на каждой странице, ЧПУ (`/video/mp4-to-avi`), favicon, динамические `sitemap.xml` (61 URL) и `robots.txt`, JSON-LD, один H1 на странице.
**Безопасность:** строгая CSP (без внешних CDN, `script-src 'self'`), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`; защита от path traversal; лимиты тела запроса; лимит запросов по IP; проверка сигнатуры файла на сервере; фиксированные имена во временной папке LibreOffice, удаление временных файлов сразу после конвертации (в т.ч. при ошибке); honeypot в форме контактов; секретов в клиентском коде нет.

## Ограничения (честно)

- **PDF → Word** переносит только текст: таблицы, изображения и вёрстка теряются; сканы без текстового слоя не поддерживаются (OCR нет).
- **Сжатие PDF**: режим «без потерь» даёт небольшой выигрыш; «сильное» превращает страницы в изображения (текст перестаёт выделяться).
- **GIF → PNG** сохраняет первый кадр.
- **RAR/7Z/ZIP с паролем** не поддерживаются.
- Видео/аудио обрабатываются однопоточным FFmpeg.wasm — это приватно, но медленнее десктопных программ; первый запуск загружает ≈30 МБ ядра. Лимиты размера на страницах инструментов.
- Форма «Контакты» сохраняет сообщения в `data/messages.jsonl` на сервере (почта не отправляется — подключите свою рассылку в `backend/routes/api.js`).
- Лимитер запросов хранится в памяти процесса; за reverse-proxy (nginx) учитывайте, что IP берётся из сокета.

## Структура

```
index.html                 оболочка SPA (все «чистые» URL отдают её)
frontend/
  css/  themes.css style.css responsive.css
  js/   app.js navigation.js pages.js tools.js upload.js search.js home.js theme.js theme-init.js
        ui.js history.js util.js data.js (реестр страниц и инструментов — единый источник для UI и sitemap)
        processors/  ffmpeg.js video.js audio.js image.js pdf.js archive.js other.js server.js
  assets/  icons/favicon.svg  images/og.svg
backend/
  server.js  routes/{api,seo}.js  services/office.js  utils/{http,static,security,ratelimit}.js
scripts/check.js
```

Добавить инструмент: описать его в `frontend/js/data.js` (поля `in/out/opts/proc`) и реализовать функцию в нужном модуле `processors/` — страница, поиск, каталог и sitemap подхватят его автоматически; `npm run check` проверит связку.

## Деплой
Любой хостинг с Node.js: `npm install --omit=dev && SITE_URL=https://example.com PORT=3000 npm start` за nginx/Caddy с HTTPS. Статические файлы отдаются самим сервером (с gzip).
