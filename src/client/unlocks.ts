import { ANIMALS, BALANCE, BUILDINGS, CROPS, FARMHOUSE, ITEMS, orderSlots, RECIPES } from '@/core/config';
import { PARCELS, WORLD } from '@/core/land';
import { look } from './looks';

/** Something new, with the picture that stands for it. */
export interface Unlock { icon: string; name: string }

/** What reaching a player level brings. */
export function levelUnlocks(level: number): Unlock[] {
  return [
    ...Object.keys(CROPS).filter(c => CROPS[c].level === level).map(c => ({ icon: c, name: ITEMS[c].name })),
    ...Object.keys(RECIPES).filter(r => RECIPES[r].level === level).map(r => ({ icon: r, name: ITEMS[r].name })),
    ...FARMHOUSE.flatMap((f, i) => (i && f.level === level ? [{ icon: look('farmhouse', i + 1), name: `Farmhouse level ${i + 1}` }] : [])),
    ...(level > 1 && level - 1 <= PARCELS - WORLD.start.land.length ? [{ icon: 'land', name: 'Land permit' }] : []),
    ...(level > 1 && orderSlots(level) > orderSlots(level - 1) ? [{ icon: 'orders', name: 'Extra truck order' }] : []),
    ...(level > 1 ? [{ icon: 'gem', name: `${BALANCE.gemsPerLevel} gems` }] : []),
  ];
}

/** What a Farmhouse level brings. */
export function farmhouseUnlocks(level: number): Unlock[] {
  const now = FARMHOUSE[level - 1], was = FARMHOUSE[level - 2];
  if (!now || !was) return [];
  const store = level * BALANCE.storage.maxPerFarmhouse;
  return [
    ...Object.keys(BUILDINGS).filter(b => BUILDINGS[b].farmhouse === level).map(b => ({ icon: b, name: BUILDINGS[b].name })),
    ...Object.keys(ANIMALS).filter(a => ANIMALS[a].farmhouse === level).map(a => ({ icon: a, name: ANIMALS[a].pen })),
    { icon: 'plot', name: `${now.plots - was.plots} more plots` },
    ...(now.builders > was.builders ? [{ icon: 'builder', name: 'Another builder' }] : []),
    ...Object.keys(ANIMALS).filter(a => ANIMALS[a].farmhouse < level && ANIMALS[a].caps[level - 1] > ANIMALS[a].caps[level - 2]).map(a => ({ icon: a, name: `Room for ${ANIMALS[a].caps[level - 1]} ${ANIMALS[a].name.toLowerCase()}s` })),
    { icon: look('silo', store), name: `Silo up to level ${store}` }, { icon: look('barn', store), name: `Barn up to level ${store}` },
    { icon: 'gem', name: `${BALANCE.gemsPerFarmhouse} gems` },
  ];
}
