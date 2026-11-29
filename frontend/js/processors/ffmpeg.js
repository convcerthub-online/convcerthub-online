// Обёртка над FFmpeg.wasm (однопоточное ядро: не требует COOP/COEP-заголовков).
import { extOf } from '../util.js';
let loading = null;
async function getFFmpeg(ctx) {
  if (!loading) {
    loading = (async () => {
      ctx.progress(0, 'Загрузка FFmpeg (≈30 МБ, один раз)…');
      const { FFmpeg } = await import('/vendor/ffmpeg/index.js');
      const f = new FFmpeg();
      await f.load({ coreURL: '/vendor/ffmpeg-core/ffmpeg-core.js', wasmURL: '/vendor/ffmpeg-core/ffmpeg-core.wasm' });
      return f;
    })().catch((e) => { loading = null; throw new Error('Не удалось запустить FFmpeg: ' + (e.message || e) + '. Проверьте, что выполнен npm install.'); });
  }
  return loading;
}

const MIME = { mp4: 'video/mp4', avi: 'video/x-msvideo', gif: 'image/gif', mp3: 'audio/mpeg', wav: 'audio/wav' };

/** pre — ключи до -i, args — после; out — имя результата */
export async function ffRun(file, { pre = [], args = [], out }, ctx) {
  const ff = await getFFmpeg(ctx);
  const ext = extOf(file.name).replace(/[^a-z0-9]/g, '') || 'bin';
  const inName = `input.${ext}`, outName = `output.${extOf(out)}`;
  const onProg = ({ progress }) => ctx.progress(Math.max(1, Math.min(99, Math.round(progress * 100))), 'Обработка…');
  const logs = []; const onLog = ({ message }) => logs.push(message);
  ff.on('progress', onProg); ff.on('log', onLog);
  try {
    ctx.progress(1, 'Чтение файла…');
    await ff.writeFile(inName, new Uint8Array(await file.arrayBuffer()));
    const code = await ff.exec([...pre, '-i', inName, ...args, '-y', outName]);
    if (code !== 0) throw new Error('FFmpeg не смог обработать файл (код ' + code + '). ' + (logs.slice(-2).join(' ') || 'Возможно, файл повреждён.'));
    const data = await ff.readFile(outName);
    if (!data || !data.length) throw new Error('Результат пустой. Проверьте параметры (например, диапазон обрезки).');
    return new Blob([data], { type: MIME[extOf(out)] || 'application/octet-stream' });
  } finally {
    ff.off('progress', onProg); ff.off('log', onLog);
    for (const n of [inName, outName]) { try { await ff.deleteFile(n); } catch { } }
  }
}
