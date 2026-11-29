import { ffRun } from './ffmpeg.js';
import { baseName, sniffTime } from '../util.js';

const X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
const one = async (files, build, ctx) => { const f = files[0]; const { out, ...rest } = build(f); return [{ name: out, blob: await ffRun(f, { ...rest, out }, ctx) }]; };

export const convert = (files, o, ctx, { to }) => one(files, (f) => ({
  out: `${baseName(f.name)}.${to}`,
  args: to === 'avi' ? ['-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'libmp3lame', '-b:a', '192k'] : ['-crf', '23', ...X264],
}), ctx);

export const toGif = (files, o, ctx) => one(files, (f) => ({
  out: `${baseName(f.name)}.gif`,
  args: ['-t', String(o.dur), '-vf', `fps=${+o.fps},scale=${+o.width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`, '-loop', '0'],
}), ctx);

export const toMp3 = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}.mp3`, args: ['-vn', '-c:a', 'libmp3lame', '-b:a', o.bitrate] }), ctx);
export const compress = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}-compressed.mp4`, args: ['-crf', String(o.crf), ...X264] }), ctx);
export const resize = (files, o, ctx) => one(files, (f) => ({ out: `${baseName(f.name)}-${o.height}p.mp4`, args: ['-vf', `scale=-2:min(${+o.height}\\,ih)`, '-crf', '23', ...X264] }), ctx);

export const trim = (files, o, ctx) => {
  const s = sniffTime(o.start), e = sniffTime(o.end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) throw new Error('Укажите время в секундах или в формате мм:сс.');
  if (e <= s) throw new Error('Конец фрагмента должен быть позже начала.');
  return one(files, (f) => ({ out: `${baseName(f.name)}-trim.mp4`, pre: ['-ss', String(s)], args: ['-t', String(e - s), '-crf', '23', ...X264] }), ctx);
};
