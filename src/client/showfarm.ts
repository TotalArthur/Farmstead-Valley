import { BUILDINGS, CROPS } from '@/core/config';
import { newGame, type GameState } from '@/core/engine';
import { cellNo, PARCELS, sizeOf, WORLD } from '@/core/land';

const SPOTS = { bakery: [15, 8], dairy: [18, 8], sugarMill: [5, 15], cow: [16, 22], pig: [22, 17] } as const;
/** One crop to a column of the field, so it reads as stripes. */
const FIELD = ['wheat', 'corn', 'carrot', 'tomato', 'sugarcane', 'pineapple'];
const DECOR: Record<string, [number, number][]> = {
  lamp: [[13, 14], [20, 14], [13, 20], [20, 20], [8, 12], [12, 12], [12, 8], [18, 12], [11, 20], [24, 13], [11, 16], [16, 20], [20, 17]],
  flowers: [[9, 12], [11, 12], [12, 9], [12, 11], [14, 14], [19, 14], [14, 20], [19, 20], [17, 12], [21, 14], [8, 9]],
  scarecrow: [[13, 17]], well: [[21, 15]], bench: [[17, 14], [22, 15]], crates: [[15, 21], [8, 15], [14, 12]],
  potMango: [[16, 14], [17, 10]], potPineapple: [[20, 15], [13, 12]], potSprout: [[20, 19]], tree2: [[22, 14], [14, 7], [7, 13]],
};

/** The dream farm behind the login screens. Only for looking at: it is never played or saved. */
export function showFarm(now: number): GameState {
  const s = newGame(now, 7), { field } = WORLD.start;
  const cells = Array.from({ length: 30 }, (_, i) => ({ x: field.x + (i % field.cols), z: field.z + Math.floor(i / field.cols) }));
  s.level = 30; s.farmhouse = 10; s.silo = 20; s.barn = 20; s.orders = [];
  s.land = Array.from({ length: PARCELS }, (_, i) => i);
  s.beds = cells;
  s.plots = cells.map(({ x }) => { const crop = FIELD[x - field.x]; return { crop, startAt: now - CROPS[crop].seconds * 1000 }; });
  for (const id of Object.keys(BUILDINGS)) s.buildings[id] = { slots: 2, queue: [] };
  s.pens = { hen: Array(6).fill(now), cow: Array(4).fill(now), pig: Array(4).fill(now) };
  for (const [id, [x, z]] of Object.entries(SPOTS)) s.spots[id] = { x, z };
  for (const [item, spots] of Object.entries(DECOR)) for (const [x, z] of spots) s.decor.push({ id: s.nextDecor++, item, x, z });
  // Nothing wild grows through what was built, and no path runs under it.
  const used = new Set([...s.beds, ...s.decor].map(c => cellNo(c.x, c.z)));
  for (const [id, at] of Object.entries(s.spots)) for (let j = 0; j < sizeOf(id); j++) for (let i = 0; i < sizeOf(id); i++) used.add(cellNo(at.x + i, at.z + j));
  for (const n of used) delete s.paths[n];
  // Trees just in front of a pen or building would hide it.
  const hides = (t: { x: number; z: number }) => Object.entries(s.spots).some(([id, a]) => t.x >= a.x && t.z >= a.z && t.x <= a.x + sizeOf(id) + 1 && t.z <= a.z + sizeOf(id) + 1);
  s.cleared = WORLD.scenery.flatMap((t, i) => (used.has(cellNo(t.x, t.z)) || hides(t) ? [i] : []));
  return s;
}
