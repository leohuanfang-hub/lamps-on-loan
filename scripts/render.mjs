// Render a film page to MP4, or some of its frames to PNG.
//   node scripts/render.mjs examples/first-loan out/first-loan.mp4
//   node scripts/render.mjs examples/first-loan out/frames --at 0.5,3,7
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { serve } from './serve.mjs';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
const { values, positionals } = parseArgs({ allowPositionals: true, options: { at: { type: 'string' } } });
const [film = 'examples/first-loan', out = values.at ? 'out/look' : `out/${path.basename(film)}.mp4`] = positionals;
const at = values.at?.split(',').map(Number);
if (at?.some((t) => !(t >= 0))) throw new Error('--at needs seconds, such as --at 0.5,3,7');
if (!existsSync(path.join(import.meta.dirname, '..', film, 'index.html'))) throw new Error(`No film at ${film}`);
const { server, url } = await serve();
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
async function open() {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${url}/${film}/?render`);
  await page.waitForFunction(() => window.film?.ready || window.filmError, null, { timeout: 60000 }).catch(() => { throw new Error('The film did not load. ' + errors.join('\n')); });
  const bad = await page.evaluate(() => window.filmError); if (bad) throw new Error(bad);
  return page;
}
const shot = async (page, t, type) => Buffer.from((await page.evaluate(([t, type]) => { window.film.draw(t); return document.querySelector('canvas').toDataURL(type, 0.95); }, [t, type])).split(',')[1], 'base64');
try {
  const first = await open(), { seconds, fps } = await first.evaluate(() => ({ seconds: window.film.seconds, fps: window.film.fps }));
  if (at) {
    await mkdir(out, { recursive: true });
    for (const t of at) await writeFile(path.join(out, `${t.toFixed(2)}.png`), await shot(first, t, 'image/png'));
    console.log(`${at.length} frames in ${out}`);
  } else {
    if (spawnSync('ffmpeg', ['-version']).status !== 0) throw new Error('ffmpeg is needed to write an MP4.');
    await mkdir(path.dirname(out), { recursive: true });
    const n = Math.round(seconds * fps), started = Date.now(), size = Math.ceil(n / 4), parts = [];
    const pages = [first, ...await Promise.all(Array.from({ length: Math.ceil(n / size) - 1 }, open))];
    await Promise.all(pages.map(async (page, w) => {
      const part = `${out}.part${w}.mp4`; parts[w] = part;
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', part], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg failed')) : ok())));
      for (let i = w * size; i < Math.min(n, (w + 1) * size); i++) if (!ff.stdin.write(await shot(page, i / fps, 'image/jpeg'))) await new Promise((ok) => ff.stdin.once('drain', ok));
      ff.stdin.end(); await done;
    }));
    const list = `${out}.txt`;
    await writeFile(list, parts.map((p) => `file '${path.resolve(p)}'`).join('\n'));
    const join = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
    await Promise.all([list, ...parts].map((f) => rm(f, { force: true })));
    if (join.status) throw new Error('joining failed');
    console.log(`${out}: ${n} frames in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
} finally { await browser.close(); server.close(); }
