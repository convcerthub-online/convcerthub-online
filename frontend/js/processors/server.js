// Операции, требующие сервера: Word → PDF (LibreOffice)
import { baseName } from '../util.js';
export function officeToPdf(files, o, ctx) {
  const f = files[0];
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/convert/office-to-pdf'); x.responseType = 'blob';
    x.setRequestHeader('Content-Type', 'application/octet-stream'); x.setRequestHeader('X-Filename', encodeURIComponent(f.name));
    x.upload.onprogress = (e) => e.lengthComputable && ctx.progress(Math.min(60, (e.loaded / e.total) * 60), 'Отправка на сервер…');
    x.upload.onload = () => ctx.progress(65, 'Конвертация на сервере…');
    x.onerror = () => reject(new Error('Нет связи с сервером.'));
    x.onload = async () => {
      if (x.status === 200) return resolve([{ name: `${baseName(f.name)}.pdf`, blob: x.response }]);
      let msg = `Ошибка сервера (${x.status}).`; try { msg = JSON.parse(await x.response.text()).error || msg; } catch { }
      reject(new Error(msg));
    };
    x.send(f);
  });
}
