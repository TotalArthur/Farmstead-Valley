/** Where things can stand. Cells are whole numbers, x runs down-right and z runs down-left on screen. */
import world from './data/world.json';
import decor from './data/decor.json';
import scenery from './data/scenery.json';
import { ANIMALS, BALANCE } from './config';
import type { GameState } from './engine';

export interface Cell { x: number; z: number }
export const WORLD = world;
export const DECOR = decor as Record<string, { name: string; coins: number }>;
export const SCENERY = scenery as Record<string, { name: string; coins: number; xp: number; tool: 'spade' | 'axe' | 'pickaxe' }>;
export const WIDTH = world.map[0].length;
export const PARCELS = world.names.length;

export const cellNo = (x: number, z: number) => z * WIDTH + x;
export const cellAt = (n: number): Cell => ({ x: n % WIDTH, z: Math.floor(n / WIDTH) });
export const tile = (x: number, z: number) => world.map[z]?.[x] ?? '.';
/** 0 is sea, 1 the main ground, 2 a terrace. */
export const levelAt = (x: number, z: number) => { const t = tile(x, z); return t === '.' ? 0 : t === 'S' || t === 'G' ? 2 : 1; };
/** The harbour road is the way off the island, so nothing may stand on it. */
export const isRoad = (x: number, z: number) => { const t = tile(x, z); return t === 'r' || t === '#'; };
export const parcelOf = (x: number, z: number) => {
  const { parcel: p, columns: c } = world, px = Math.floor(x / p), pz = Math.floor(z / p);
  return px < 0 || pz < 0 || px >= c || pz >= PARCELS / c ? -1 : pz * c + px;
};
export const parcelCentre = (n: number): Cell => ({ x: ((n % world.columns) + 0.5) * world.parcel, z: (Math.floor(n / world.columns) + 0.5) * world.parcel });

export const sizeOf = (id: string) => (id === 'farmhouse' || Object.hasOwn(ANIMALS, id) ? 3 : 2);
export const onOwnLand = (s: GameState, x: number, z: number) =>
  Number.isInteger(x) && Number.isInteger(z) && levelAt(x, z) > 0 && !isRoad(x, z) && s.land.includes(parcelOf(x, z));

const covers = (at: Cell, size: number, x: number, z: number) => x >= at.x && x < at.x + size && z >= at.z && z < at.z + size;
/** What stands on a cell: a building id, plot:n, decor:id or scenery:n. Paths don't count. */
export function occupant(s: GameState, x: number, z: number, ignore?: string): string | null {
  for (const [id, at] of Object.entries(s.spots)) if (id !== ignore && covers(at, sizeOf(id), x, z)) return id;
  const bed = s.beds.findIndex((b, i) => b.x === x && b.z === z && `plot:${i}` !== ignore);
  if (bed >= 0) return `plot:${bed}`;
  const d = s.decor.find(q => q.x === x && q.z === z && `decor:${q.id}` !== ignore);
  if (d) return `decor:${d.id}`;
  const t = world.scenery.findIndex((q, i) => q.x === x && q.z === z && !s.cleared.includes(i));
  return t >= 0 ? `scenery:${t}` : null;
}
/** Paths underneath are fine, they get lifted. The ground has to be level. */
export function canPlace(s: GameState, size: number, x: number, z: number, ignore?: string) {
  const level = levelAt(x, z);
  for (let j = z; j < z + size; j++) for (let i = x; i < x + size; i++)
    if (!onOwnLand(s, i, j) || levelAt(i, j) !== level || occupant(s, i, j, ignore)) return false;
  return true;
}
/** Nearest free spot. Keeps off paths unless there is nowhere else. */
export function findSpot(s: GameState, size: number, near: Cell, throughTrees = false): Cell | null {
  const cells: (Cell & { d: number })[] = [];
  for (let z = 0; z < world.map.length; z++) for (let x = 0; x < WIDTH; x++)
    if (onOwnLand(s, x, z)) cells.push({ x, z, d: (x - near.x) ** 2 + (z - near.z) ** 2 });
  cells.sort((a, b) => a.d - b.d);
  const view = throughTrees ? { ...s, cleared: world.scenery.map((_, i) => i) } : s;
  const onPath = (c: Cell) => { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (s.paths[cellNo(c.x + i, c.z + j)]) return true; return false; };
  const fits = cells.filter(c => canPlace(view, size, c.x, c.z)), best = fits.find(c => !onPath(c)) ?? fits[0];
  return best ? { x: best.x, z: best.z } : null;
}

// ---------- land permits: one for every level after the first, spent on a parcel you choose ----------
const claimed = (s: GameState) => s.land.length - world.start.land.length;
export const permits = (s: GameState) => Math.min(s.level - 1, PARCELS - world.start.land.length) - claimed(s);
/** The rest of the island stays out of sight until the first permit, at level 2. */
export const landOpen = (s: GameState) => s.level > 1 || claimed(s) > 0;
export const landCost = (s: GameState) => BALANCE.landCoins[Math.min(claimed(s), BALANCE.landCoins.length - 1)];
export const canClaim = (s: GameState, n: number) => !s.land.includes(n) && s.land.some(m => {
  const c = world.columns, dx = Math.abs((m % c) - (n % c)), dz = Math.abs(Math.floor(m / c) - Math.floor(n / c));
  return dx + dz === 1;
});
