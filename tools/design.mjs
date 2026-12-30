// npm run design: gathers the design system into .design/project, laid out for a Claude design system.
// Sources: design/ for words, tokens, components and textures, src/app/globals.css for the look, public/assets for the rest.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), out = `${root}.design/project/`;
const text = p => readFile(root + p, 'utf8'), copy = (from, to) => cp(root + from, out + to, { recursive: true });

await rm(`${root}.design`, { recursive: true, force: true });
await mkdir(`${out}components`, { recursive: true });
const t = JSON.parse(await text('design/tokens.json'));
await Promise.all([
  copy('design/README.md', 'README.md'), copy('design/tokens.json', 'tokens.json'), copy('design/components', 'components'),
  copy('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2', 'fonts/lilita-one-latin-400-normal.woff2'),
  copy('node_modules/@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2', 'fonts/baloo-2-latin-wght-normal.woff2'),
]);

const vars = (list, pad = '  ') => list.map(x => `${pad}--${x.name}: ${x.value};`).join('\n');
await writeFile(`${out}tokens.css`, `/* Farmstead Valley, generated from tokens.json */
:root, [data-theme="light"] {\n${vars([...t.color.tokens, ...t.shadow.tokens])}\n}
:root {\n${vars([...t.spacing.tokens, ...t.radius.tokens])}\n${Object.entries(t.type.families).map(([k, v]) => `  --font-${k}: ${v};`).join('\n')}\n}
${t.type.groups.flatMap(g => g.styles.map(s => `.${s.name} { font: ${s.fontWeight} ${s.fontSize}/${s.lineHeight} var(--font-${g.family}); }`)).join('\n')}
${t.type.fonts.map(f => `@font-face { font-family: '${f.family}'; src: url('${f.file}') format('woff2'); font-weight: ${f.weight}; font-display: swap; }`).join('\n')}
`);
// The game's own stylesheet, minus the colours (tokens.css has those) and the full-screen page rule.
const css = (await text('src/app/globals.css')).replace(/^:root \{[^}]*\}/, `:root { --head: var(--font-head); --text: var(--font-text); --safe-t: 0px; --safe-b: 0px; }`)
  .replace(/^html, body \{[^}]*\}/m, 'body { margin: 0; background: var(--cream); color: var(--ink); font: 600 16px/1.35 var(--text); }');
await writeFile(`${out}components/bundle.css`, css);

const GROUPS = {
  Buildings: [/^(farmhouse|feedMill|bakery|sugarMill|dairy|barn|silo|site|board|lot)/, 'Buildings, building sites and the order board. Each fits its grid squares.'],
  Animals: [/^(hen|cow|pig)/, 'Animals and their pens. A pen comes as a back and a front so animals stand between them.'],
  Crops: [/^(crop_|bed)/, 'The plot, the seedling every crop shares, then stage 1 (growing) and stage 2 (ripe).'],
  Nature: [/^(tree|palm|bush|rock|cloud)/, 'Wild scenery players can clear. Trees, palms and bushes are also sold as decorations. Clouds sit over the far side of the city.'],
  Decorations: [/^(bench|crates|flowers|lamp|pot|scarecrow|well)/, 'Things players buy and place, one square each.'],
  Paths: [/^(path|steps)/, 'Path pieces. Plank x and z are the two directions, and the numbers are variations to mix.'],
  Vehicles: [/^(truck|laden|boat)/, 'The delivery truck facing south, north, east and west. "Laden" is loaded with goods.'],
};
const sets = Object.fromEntries(Object.keys(GROUPS).map(k => [k, []]));
for (const f of (await readdir(`${root}design/textures`)).sort()) {
  const g = Object.keys(GROUPS).find(k => GROUPS[k][0].test(f));
  if (!g) throw new Error(`No group in tools/design.mjs for ${f}`);
  sets[g].push(f);
  await copy(`design/textures/${f}`, `assets/${g}/${f}`);
}
sets.Island = ['ground0.webp', 'ground1.webp', 'ground2.webp', 'ground3.webp', 'home.webp', 'city.webp', 'cityFront.webp', 'water.webp'];
sets.Icons = (await readdir(`${root}public/assets/icons`)).sort();
GROUPS.Island = [, 'The starter island (home), the full island in four pieces, the city over the bridge (cityFront is the part the truck drives behind), and the white wave pattern that is tinted over the sea.'];
GROUPS.Icons = [, 'Goods, crops, currencies and tools for the interface. Use between 22px and 72px.'];
for (const f of sets.Island) await copy(`public/assets/${f}`, `assets/Island/${f}`);
for (const f of sets.Icons) await copy(`public/assets/icons/${f}`, `assets/Icons/${f}`);
for (const [g, [, note]] of Object.entries(GROUPS)) await writeFile(`${out}assets/${g}/README.md`, `${note}\n`);

const { version } = JSON.parse(await text('package.json')), at = new Date().toISOString(), groups = Object.keys(sets);
await writeFile(`${out}design-system.json`, JSON.stringify({
  v: 3, layout: 'files', createdOnFiles: { v: 1, at }, title: 'Farmstead Valley', namespace: 'FarmsteadValley', libraries: [], sections: {}, groups,
  assetGroups: Object.fromEntries(groups.map(g => [g, { name: g, tile: g === 'Icons' || g === 'Paths' ? 's' : g === 'Island' ? 'l' : 'm', order: sets[g], files: {} }])),
  blobs: {}, docs: { readme: 'project/README.md', sections: [] }, lastChange: { by: 'AWD Labs', at, via: 'npm run design', note: `Game version ${version}` },
}, null, 1));
console.log(`Design system ${version}: ${t.color.tokens.length} colours, ${groups.map(g => `${sets[g].length} ${g}`).join(', ')}`);
