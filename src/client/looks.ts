import layout from '@/game/layout.json';

/** The picture for a building that changes as it is upgraded. The Farmhouse has one per level, storage a new one every few. */
export function look(id: string, level: number): string {
  if (id === 'farmhouse') return `farmhouse${level}`;
  const from = (layout.looks as Record<string, number[]>)[id];
  return from ? `${id}${from.filter(n => n <= level).length}` : id;
}
/** The level a changing building is at, or 0 for everything else. */
export const levelOf = (s: { farmhouse: number; silo: number; barn: number }, id: string) => (id === 'farmhouse' || id === 'silo' || id === 'barn' ? s[id] : 0);
