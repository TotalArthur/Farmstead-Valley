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

await Promise.all([mkdir(cache, { recursive: true }), mkdir(`${out}icons`, { recursive: true }), mkdir(`${root}design/textures`, { recursive: true })]);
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
const spills = await main.evaluate(() => art.spills());
if (spills.length) { console.error(`Too big for the grid:\n${spills.join('\n')}`); await browser.close(); process.exit(1); }
const { sprites, flat, icons, size } = await main.evaluate(() => ({ sprites: art.sprites, flat: art.flat, icons: art.icons, size: art.size }));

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
const land = await main.evaluate(() => art.island());
const home = await main.evaluate(() => art.home());
const CUT = 2, LAP = 2, chunks = [], masks = []; // chunks overlap by a hair so no seam shows when zoomed
if (want('ground')) {
  const cw = Math.ceil(land.w / CUT), ch = Math.ceil(land.h / CUT);
  for (let i = 0; i < CUT * CUT; i++) {
    const x = (i % CUT) * cw, y = Math.floor(i / CUT) * ch, w = Math.min(cw + LAP, land.w - x), h = Math.min(ch + LAP, land.h - y);
    chunks.push({ x, y, w, h });
    jobs.push(async page => sharp(buf(await page.evaluate(o => art.ground(o), { x: x - 4, y: y - 4, w: w + 8, h: h + 8 }))).resize(w + 8, h + 8, { kernel: 'lanczos3' }).extract({ left: 4, top: 4, width: w, height: h }).webp({ quality: 90, alphaQuality: 90, effort: 5 }).toFile(`${out}ground${i}.webp`));
  }
  jobs.push(async page => sharp(buf(await page.evaluate(o => art.ground(o), { ...home, home: true }))).resize(home.w, home.h, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 90, effort: 5 }).toFile(`${out}home.webp`));
  for (let p = 0; p < land.parcels; p++) jobs.push(async page => {
    const k = 2, w = Math.floor(land.w / k), h = Math.floor(land.h / k);
    masks[p] = await sharp(buf(await page.evaluate(o => art.ground(o), { x: 0, y: 0, w: land.w, h: land.h, ss: 1 / k, parcel: p }))).resize(w, h).raw().toBuffer({ resolveWithObject: true });
  });
}
const city = {}, cityBox = await main.evaluate(() => art.cityBox());
if (want('city')) for (const name of ['city', 'cityFront']) jobs.push(async page => {
  const png = buf(await page.evaluate(o => art.city(o), { ...cityBox, front: name === 'cityFront' })), raw = await sharp(png).resize(cityBox.w, cityBox.h, { kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true }), b = bounds(raw);
  city[name] = { x: cityBox.x + b.left, y: cityBox.y + b.top };
  await sharp(raw.data, { raw: raw.info }).extract(b).webp({ quality: 88, alphaQuality: 90, effort: 5 }).toFile(`${out}${name}.webp`);
});
if (want('water')) jobs.push(async page => { await sharp(buf(await page.evaluate(() => art.water()))).webp({ lossless: true }).toFile(`${out}water.webp`); });
if (want('app')) jobs.push(async page => {
  const png = await sharp(buf(await page.evaluate(() => art.icon('farmhouse4')))).trim().toBuffer();
  for (const n of [192, 512]) await sharp({ create: { width: n, height: n, channels: 4, background: '#00c49a' } }).composite([{ input: await sharp(png).resize(Math.round(n * 0.74), Math.round(n * 0.74), { fit: 'contain', background: '#0000' }).toBuffer() }]).png().toFile(`${root}public/icon-${n}.png`);
});
await Promise.all([main, await open(), await open()].map(async page => { while (jobs.length) await jobs.shift()(page); }));
await browser.close();

if (want('city')) await writeFile(`${out}city.json`, JSON.stringify(city));
if (want('ground')) await writeFile(`${out}ground.json`, JSON.stringify({ ...land, home, chunks }));

/** Smallest box holding every visible pixel. */
function bounds({ data, info }) {
  let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < x0 ? null : { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
async function pack(name, cells, options) {
  const PAD = 2, WIDTH = 2048, frames = {};
  cells.sort((a, b) => b.h - a.h);
  let x = PAD, y = PAD, row = 0;
  for (const c of cells) {
    if (x + c.w + PAD > WIDTH) { x = PAD; y += row + PAD; row = 0; }
    Object.assign(c, { left: x, top: y }); x += c.w + PAD; row = Math.max(row, c.h);
    frames[c.name] = { frame: { x: c.left, y: c.top, w: c.w, h: c.h }, ...c.extra };
  }
  const height = y + row + PAD;
  if (height > 4096) throw new Error(`${name} is ${height} tall, too big for phones`);
  await sharp({ create: { width: WIDTH, height, channels: 4, background: '#0000' } }).composite(cells.map(({ input, left, top }) => ({ input, left, top }))).webp(options).toFile(`${out}${name}.webp`);
  await writeFile(`${out}${name}.json`, JSON.stringify({ frames, meta: { app: 'AWD Labs art pipeline', image: `${name}.webp`, size: { w: WIDTH, h: height }, scale: '1' } }));
  console.log(`${name} ${WIDTH}x${height}, ${cells.length} frames`);
}
if (masks.length) await pack('land', await Promise.all(masks.map(async (m, p) => {
  const b = bounds(m);
  return { name: `parcel${p}`, w: b.width, h: b.height, input: await sharp(m.data, { raw: m.info }).extract(b).png().toBuffer(), extra: { at: { x: b.left * 2, y: b.top * 2 } } };
})), { quality: 80, alphaQuality: 90 });

// ---------- pack sprites and shadows into one atlas ----------
const cells = [];
for (const n of sprites) for (const kind of ['sprite', 'shadow']) {
  if (kind === 'shadow' && flat.includes(n)) continue;
  const raw = await sharp(await readFile(`${cache}${kind}_${n}.png`)).raw().toBuffer({ resolveWithObject: true }), b = bounds(raw);
  if (!b) continue;
  if (kind === 'shadow') for (let i = 0; i < raw.data.length; i += 4) raw.data[i] = raw.data[i + 1] = raw.data[i + 2] = 255; // tinted in game
  const input = await sharp(raw.data, { raw: raw.info }).extract(b).png().toBuffer();
  if (kind === 'sprite' && !n.endsWith('_t')) await writeFile(`${root}design/textures/${n}.png`, input); // one picture each, for design tools
  cells.push({ name: kind === 'shadow' ? `${n}_shadow` : n, w: b.width, h: b.height, input, extra: { anchor: { x: +((size / 2 - b.left) / b.width).toFixed(4), y: +((size / 2 + 150 - b.top) / b.height).toFixed(4) } } });
}
// Turned buildings have a sheet of their own, as phones can't load pictures taller than 4096.
const turned = c => /_t(_shadow)?$/.test(c.name);
await pack('sprites', cells.filter(c => !turned(c)), { quality: 92, alphaQuality: 95 });
await pack('turned', cells.filter(turned), { quality: 92, alphaQuality: 95 });
