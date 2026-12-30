// npm run art            render everything
// npm run art -- hen cow only refresh those sprites or icons (the atlas is always rebuilt from cache)
import { build } from 'esbuild';
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const root = new URL('../../', import.meta.url).pathname, cache = `${root}tools/art/.cache/`, out = `${root}public/assets/`;
const only = process.argv.slice(2), want = n => !only.length || only.includes(n);
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(`${execSync('npm root -g').toString().trim()}/playwright`); }

await Promise.all([mkdir(cache, { recursive: true }), mkdir(`${out}icons`, { recursive: true })]);
const { outputFiles } = await build({ entryPoints: [`${root}tools/art/page.js`], bundle: true, write: false, format: 'iife', loader: { '.json': 'json' } });
const buf = url => Buffer.from(url.split(',')[1], 'base64');

const browser = await pw.chromium.launch();
const open = async () => {
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error('page error', e); process.exitCode = 1; });
  await page.setContent('<canvas></canvas>');
  await page.addScriptTag({ content: outputFiles[0].text });
  return page;
};
const main = await open();
const { sprites, icons, size, ss } = await main.evaluate(() => ({ sprites: art.sprites, icons: art.icons, size: art.size, ss: art.ss }));

const jobs = [];
for (const n of sprites) if (want(n)) jobs.push(async page => {
  for (const kind of ['sprite', 'shadow']) {
    const png = buf(await page.evaluate(([k, n]) => art[k](n), [kind, n]));
    await writeFile(`${cache}${kind}_${n}.png`, await sharp(png).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer());
  }
});
for (const n of icons) if (want(n) || want(`icon_${n}`)) jobs.push(async page => {
  const png = buf(await page.evaluate(n => art.icon(n), n));
  await sharp(await sharp(png).trim().toBuffer()).resize(...(/^farmhouse/.test(n) ? [312, 312] : [152, 152]), { fit: 'contain', background: '#0000' }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#0000' }).webp({ quality: 92 }).toFile(`${out}icons/${n}.webp`);
});
if (want('ground')) jobs.unshift(async page => {
  const g = await page.evaluate(() => art.ground());
  await sharp(buf(g.url)).resize(g.w, g.h, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 90, effort: 5 }).toFile(`${out}ground.webp`);
  await writeFile(`${out}ground.json`, JSON.stringify({ w: g.w, h: g.h, ox: g.ox, oy: g.oy }));
});
if (want('water')) jobs.push(async page => { await sharp(buf(await page.evaluate(() => art.water()))).webp({ lossless: true }).toFile(`${out}water.webp`); });
if (want('app')) jobs.push(async page => {
  const png = await sharp(buf(await page.evaluate(() => art.icon('farmhouse1')))).trim().toBuffer();
  for (const n of [192, 512]) await sharp({ create: { width: n, height: n, channels: 4, background: '#00c49a' } }).composite([{ input: await sharp(png).resize(Math.round(n * 0.74), Math.round(n * 0.74), { fit: 'contain', background: '#0000' }).toBuffer() }]).png().toFile(`${root}public/icon-${n}.png`);
});
await Promise.all([main, await open(), await open()].map(async page => { while (jobs.length) await jobs.shift()(page); }));
await browser.close();

// ---------- pack sprites and shadows into one atlas ----------
const PAD = 2, WIDTH = 2048, cells = [];
for (const n of sprites) for (const kind of ['sprite', 'shadow']) {
  const { data, info } = await sharp(await readFile(`${cache}${kind}_${n}.png`)).raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) continue;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (kind === 'shadow') for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255; // tinted in game
  const input = await sharp(data, { raw: info }).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
  cells.push({ name: kind === 'shadow' ? `${n}_shadow` : n, w, h, input, ax: (size / 2 - x0) / w, ay: (size / 2 + 150 - y0) / h });
}
cells.sort((a, b) => b.h - a.h);
let x = PAD, y = PAD, row = 0;
const frames = {};
for (const c of cells) {
  if (x + c.w + PAD > WIDTH) { x = PAD; y += row + PAD; row = 0; }
  Object.assign(c, { left: x, top: y }); x += c.w + PAD; row = Math.max(row, c.h);
  frames[c.name] = { frame: { x: c.left, y: c.top, w: c.w, h: c.h }, anchor: { x: +c.ax.toFixed(4), y: +c.ay.toFixed(4) } };
}
const height = y + row + PAD;
await sharp({ create: { width: WIDTH, height, channels: 4, background: '#0000' } }).composite(cells.map(({ input, left, top }) => ({ input, left, top }))).webp({ quality: 92, alphaQuality: 95 }).toFile(`${out}sprites.webp`);
await writeFile(`${out}sprites.json`, JSON.stringify({ frames, meta: { app: 'AWD Labs art pipeline', image: 'sprites.webp', size: { w: WIDTH, h: height }, scale: '1' } }));
console.log(`atlas ${WIDTH}x${height}, ${cells.length} frames, ${icons.length} icons`);
