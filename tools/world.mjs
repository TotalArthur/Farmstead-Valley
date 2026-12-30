// Draws the island map once and saves it to src/core/data/world.json. Re-run only to redesign the land:
// saved farms refer to its cells and to scenery by position in the list.
import { writeFileSync } from 'node:fs';
const N = 32, P = 8, ROWS = N + 3, ROAD = 12;
let seed = 20261;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wob = Array.from({ length: 4 }, () => Array.from({ length: N + 1 }, () => rnd()));
const smooth = (a, i) => (a[i] + a[Math.max(0, i - 1)] + a[Math.min(N, i + 1)]) / 3;
const inset = (side, i) => Math.round(smooth(wob[side], i) * 2.6 + 3.4 * (Math.abs(i - 15.5) / 15.5) ** 5);
const g = Array.from({ length: ROWS }, () => Array(N).fill('.'));
for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
  const d = Math.min(x - inset(0, z), N - 1 - x - inset(1, z), z - inset(2, x), N - 1 - z - inset(3, x));
  if (d < 0) continue;
  const n = Math.sin(x * 0.61 + 1.3) + Math.sin(z * 0.53 + 0.4) + Math.sin((x - z) * 0.37);
  g[z][x] = d >= 1 && n > -0.95 ? 'g' : 's';
}
const fill = (x0, z0, x1, z1, edge, mid) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) g[z][x] = mid && x > x0 && x < x1 && z > z0 && z < z1 ? mid : edge; };
fill(8, 8, 23, 23, 'g');
fill(13, 14, 21, 14, 's'); fill(13, 20, 20, 20, 's'); fill(20, 15, 20, 20, 's'); fill(13, 15, 13, 20, 's'); fill(12, 13, 23, 13, 's'); fill(11, 13, 11, 23, 's'); fill(8, 13, 11, 13, 's');
fill(8, 8, 12, 12, 'S', 'G');                                       // farmhouse hill
fill(2, 3, 6, 6, 'S', 'G'); fill(26, 3, 29, 6, 'S', 'G'); fill(26, 18, 29, 21, 'S', 'G'); fill(2, 25, 5, 28, 'S', 'G');
for (let z = 24; z < ROWS; z++) { for (const x of [ROAD - 1, ROAD + 1]) if (z < 31 && g[z][x] !== 's') g[z][x] = 's'; g[z][ROAD] = z < 31 && z < N ? 'r' : '#'; }

const start = {
  spots: { farmhouse: { x: 9, z: 9 }, feedMill: { x: 15, z: 11 }, hen: { x: 20, z: 9 }, barn: { x: 9, z: 14 }, silo: { x: 9, z: 17 }, orders: { x: 13, z: 21 } },
  field: { x: 14, z: 15, cols: 6 },
  paths: [[10, 12], ...Array.from({ length: 14 }, (_, i) => [i + 10, 13]), ...Array.from({ length: 10 }, (_, i) => [12, i + 14])],
};
const taken = new Set(); const mark = (x, z, w = 1, h = w) => { for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) taken.add(`${i},${j}`); };
mark(9, 9, 3); mark(15, 11, 2); mark(20, 9, 3); mark(9, 14, 2); mark(9, 17, 2); mark(13, 21, 2); mark(14, 15, 6, 5); start.paths.forEach(([x, z]) => mark(x, z));
const scenery = [];
const put = (s, x, z) => { if (taken.has(`${x},${z}`) || !'sgSG'.includes(g[z]?.[x] ?? '.')) return false; mark(x, z); scenery.push({ s, x, z }); return true; };
for (const [s, x, z] of [['palm1', 8, 8], ['palm2', 12, 8], ['palm3', 8, 11], ['palm2', 23, 8], ['tree1', 18, 9], ['bush1', 14, 9], ['rock1', 17, 8], ['tree2', 22, 16], ['palm1', 22, 21], ['bush2', 21, 18], ['rock2', 19, 22], ['tree1', 8, 21], ['bush1', 10, 21], ['palm3', 9, 22], ['rock2', 8, 19], ['bush2', 22, 14]]) if (!put(s, x, z)) throw new Error(`blocked ${s} ${x},${z}`);
const mix = ['tree1', 'tree2', 'tree1', 'tree2', 'palm1', 'palm2', 'palm3', 'bush1', 'bush2', 'rock1', 'rock2'];
for (let pz = 0; pz < 4; pz++) for (let px = 0; px < 4; px++) {
  if (px > 0 && px < 3 && pz > 0 && pz < 3) continue;
  let n = 0, tries = 0;
  while (n < 13 && tries++ < 300) if (put(mix[Math.floor(rnd() * mix.length)], px * P + Math.floor(rnd() * P), pz * P + Math.floor(rnd() * P))) n++;
}
const names = ['High Meadow', 'North Shore', 'Coconut Row', 'Lookout Hill', 'Driftwood Cove', 'Home', 'Home', 'Sunrise Beach', 'Mango Grove', 'Home', 'Home', 'Turtle Bluff', 'Old Headland', 'Harbour Road', 'Shell Bay', 'Pebble Point'];
writeFileSync(new URL('../src/core/data/world.json', import.meta.url), `${JSON.stringify({ parcel: P, columns: N / P, road: { x: ROAD, z: 24, exit: ROWS + 0.6 }, map: g.map(r => r.join('')), names, start: { ...start, land: [5, 6, 9, 10] }, scenery }, null, 1)}\n`);
console.log(g.map(r => r.join('')).join('\n'), scenery.length);
