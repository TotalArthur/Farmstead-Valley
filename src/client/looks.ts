import layout from '@/game/layout.json';

/** Decorations with a picture for each way they can face. The rest look the same from any side. Every building has two. */
const TURNS = ['bench', 'flowers', 'scarecrow', 'well', 'crates'];
export const canTurn = (key: string, item?: string) => (item ? TURNS.includes(item) : !key.includes(':'));
/** What each tool does to wild trees, bushes and rocks. */
export const CLEARS = { axe: 'Chop down', spade: 'Dig up', pickaxe: 'Break up' };

/** The picture for a building that changes as it is upgraded. The Farmhouse has one per level, storage a new one every few. */
export function look(id: string, level: number): string {
  if (id === 'farmhouse') return `farmhouse${level}`;
  const from = (layout.looks as Record<string, number[]>)[id];
  return from ? `${id}${from.filter(n => n <= level).length}` : id;
}
/** The level a changing building is at, or 0 for everything else. */
export const levelOf = (s: { farmhouse: number; silo: number; barn: number }, id: string) => (id === 'farmhouse' || id === 'silo' || id === 'barn' ? s[id] : 0);
