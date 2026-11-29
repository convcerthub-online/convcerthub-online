import { ffRun } from './ffmpeg.js';
import { baseName, sniffTime } from '../util.js';
const one = async (files, build, ctx) => { const f = files[0]; const { out, ...rest } = build(f); return [{ name: out, blob: await ffRun(f, { ...rest, out }, ctx) }]; };

export const toWav = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}.wav`, args: ['-vn', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le'] }), ctx);
export const toMp3 = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}.mp3`, args: ['-vn', '-c:a', 'libmp3lame', '-b:a', o.bitrate] }), ctx);
export const compress = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}-compressed.mp3`, args: ['-vn', '-c:a', 'libmp3lame', '-b:a', o.bitrate, ...(o.bitrate === '128k' ? [] : ['-ac', '1'])] }), ctx);
export const trim = (files, o, ctx) => {
  const s = sniffTime(o.start), e = sniffTime(o.end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) throw new Error('Укажите время в секундах или в формате мм:сс.');
  if (e <= s) throw new Error('Конец фрагмента должен быть позже начала.');
  return one(files, (f) => ({ out: `${baseName(f.name)}-trim.mp3`, pre: ['-ss', String(s)], args: ['-t', String(e - s), '-vn', '-c:a', 'libmp3lame', '-b:a', '192k'] }), ctx);
};
