// Renders the scene frame-by-frame in headless Chromium, synthesizes the
// soundtrack from the scene's cue list, then stitches with ffmpeg.
//
//   node render.mjs                       full render -> out/gift-stacker-reel.mp4
//   node render.mjs --cta=example.com     put a URL on the end card
//   node render.mjs --stills=0.5,6.6,12   just a few PNGs for review
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { synthSoundtrack } from './audio.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));
const outDir = path.resolve(here, args.out || 'out');
const frameDir = path.resolve(args.frames || path.join(outDir, 'frames'));
fs.mkdirSync(outDir, { recursive: true });

// --- tiny static server (canvas must not be tainted, so no file://) ---
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(repoRoot, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!p.startsWith(repoRoot) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const exe = process.env.CHROMIUM_PATH || (() => {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) { const p = path.join(base, d, 'chrome-win64', 'chrome.exe'); if (fs.existsSync(p)) return p; }
  return undefined; // fall back to Playwright's own
})();
const browser = await chromium.launch({ executablePath: exe, args: ['--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('page error:', e.message));
const q = new URLSearchParams({ render: '1' });
if (args.cta) q.set('cta', args.cta);
await page.goto(`http://127.0.0.1:${port}/promo/fb-reel/index.html?${q}`);
await page.evaluate(() => window.sceneReady);
const scene = await page.evaluate(() => window.SCENE);

async function grab(t, file) {
  const b64 = await page.evaluate(t => {
    window.renderAt(t);
    return document.getElementById('c').toDataURL('image/png').split(',')[1];
  }, t);
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
}

if (args.stills) {
  for (const s of String(args.stills).split(',')) {
    const f = path.join(outDir, `still-${s}.png`);
    await grab(parseFloat(s), f);
    console.log(f);
  }
  await browser.close(); server.close();
  process.exit(0);
}

// --- frames ---
fs.rmSync(frameDir, { recursive: true, force: true });
fs.mkdirSync(frameDir, { recursive: true });
const total = Math.round(scene.DURATION * scene.FPS);
const t0 = Date.now();
for (let f = 0; f < total; f++) {
  await grab(f / scene.FPS, path.join(frameDir, `f${String(f).padStart(5, '0')}.png`));
  if (f % 60 === 0) console.log(`frame ${f}/${total}`);
}
console.log(`rendered ${total} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
await browser.close(); server.close();

// --- audio ---
const wav = path.join(outDir, 'soundtrack.wav');
fs.writeFileSync(wav, synthSoundtrack(scene.events, scene.DURATION));

// --- stitch ---
const mp4 = path.join(outDir, args.name || 'gift-stacker-reel.mp4');
const ff = spawnSync('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', String(scene.FPS), '-i', path.join(frameDir, 'f%05d.png'),
  '-i', wav,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
  '-profile:v', 'high', '-level', '4.1',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
  '-movflags', '+faststart', '-shortest', mp4
], { stdio: 'inherit' });
if (ff.status !== 0) process.exit(ff.status ?? 1);
console.log('wrote', mp4);
