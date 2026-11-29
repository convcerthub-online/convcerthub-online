const fs = require('fs/promises'), path = require('path');
const { send, HttpError, readBody, clientIp } = require('../utils/http');
const { limiter } = require('../utils/ratelimit');
const office = require('../services/office');

const MAX_OFFICE_MB = +process.env.MAX_OFFICE_MB || 25;
const officeLimit = limiter('office', 10, 60000), contactLimit = limiter('contact', 5, 600000);
let active = 0; const MAX_ACTIVE = 2;
const DATA_DIR = path.join(__dirname, '..', '..', 'data');

async function health(req, res) { send(res, 200, { ok: true, capabilities: { libreoffice: await office.isAvailable() } }); }

async function officeToPdf(req, res) {
  if (req.method !== 'POST') throw new HttpError(405, 'Метод не поддерживается.');
  if (!officeLimit(clientIp(req))) throw new HttpError(429, 'Слишком много запросов. Подождите минуту.');
  if (!(await office.isAvailable())) throw new HttpError(501, 'На сервере не установлен LibreOffice.');
  if (active >= MAX_ACTIVE) throw new HttpError(503, 'Сервер занят конвертацией. Повторите через несколько секунд.');
  let name = ''; try { name = decodeURIComponent(req.headers['x-filename'] || ''); } catch { }
  const ext = (/\.([a-z0-9]+)$/i.exec(name) || [])[1]?.toLowerCase();
  if (!['docx', 'doc', 'odt', 'rtf'].includes(ext)) throw new HttpError(400, 'Поддерживаются только DOCX, DOC, ODT и RTF.');
  const buf = await readBody(req, MAX_OFFICE_MB * 1048576);
  if (!buf.length) throw new HttpError(400, 'Файл пустой.');
  if (!office.checkType(buf, ext)) throw new HttpError(415, 'Содержимое файла не соответствует его расширению.');
  active++;
  try {
    const pdf = await office.officeToPdf(buf, ext);
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length, 'Cache-Control': 'no-store' }); res.end(pdf);
  } catch { throw new HttpError(500, 'Не удалось конвертировать документ. Файл повреждён или защищён паролем.'); }
  finally { active--; }
}

// Отправка заявки в Telegram. Токен и id чата берутся только из переменных окружения (TG_BOT_TOKEN, TG_CHAT_ID).
async function sendToTelegram({ name, email, message }) {
  const token = process.env.TG_BOT_TOKEN, chat = process.env.TG_CHAT_ID;
  if (!token || !chat) { console.warn('[contact] TG_BOT_TOKEN / TG_CHAT_ID не заданы — сообщение сохранено только в файл'); return false; }
  const text = `Новая заявка с сайта ConvertHub\n\nИмя: ${name}\nEmail: ${email}\n\n${message}`.slice(0, 4000);
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('telegram ' + r.status);
  return true;
}

async function contact(req, res) {
  if (req.method !== 'POST') throw new HttpError(405, 'Метод не поддерживается.');
  if (!contactLimit(clientIp(req))) throw new HttpError(429, 'Слишком много сообщений. Попробуйте позже.');
  let d; try { d = JSON.parse((await readBody(req, 20 * 1024)).toString('utf8')); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'Некорректный запрос.'); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new HttpError(400, 'Некорректный запрос.'); // null, [], 123, "строка"
  if (d.website) return send(res, 200, { ok: true }); // honeypot: боты заполняют скрытое поле
  if (['name', 'email', 'message'].some((k) => typeof d[k] !== 'string')) throw new HttpError(400, 'Проверьте имя, email и текст сообщения.'); // поля — только строки
  const name = d.name.trim().slice(0, 100), email = d.email.trim().slice(0, 200), message = d.message.trim().slice(0, 3000);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || message.length < 10) throw new HttpError(400, 'Проверьте имя, email и текст сообщения.');
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.appendFile(path.join(DATA_DIR, 'messages.jsonl'), JSON.stringify({ ts: new Date().toISOString(), name, email, message }) + '\n', { mode: 0o600 });
  try { await sendToTelegram({ name, email, message }); }
  catch (e) { console.error('[contact] ошибка отправки в Telegram:', e.message); throw new HttpError(502, 'Не удалось отправить сообщение. Попробуйте позже или напишите в Telegram: @Jehwow.'); }
  send(res, 200, { ok: true });
}

module.exports = { health, officeToPdf, contact };
