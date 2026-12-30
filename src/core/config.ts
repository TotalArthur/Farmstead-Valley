import items from './data/items.json';
import crops from './data/crops.json';
import recipes from './data/recipes.json';
import buildings from './data/buildings.json';
import animals from './data/animals.json';
import farmhouse from './data/farmhouse.json';
import balance from './data/balance.json';

export type Bag = Record<string, number>;
export interface ItemDef { name: string; store: 'silo' | 'barn'; price: number; orderable?: boolean }
export interface CropDef { level: number; seconds: number; seedCost: number; yield: number; xp: number }
export interface RecipeDef { building: string; level: number; seconds: number; makes: number; xp: number; needs: Bag }
export interface BuildingDef { name: string; farmhouse: number; coins: number; seconds: number; xp: number }
export interface AnimalDef {
  name: string; pen: string; feed: string; makes: string; seconds: number; xp: number;
  farmhouse: number; penCoins: number; penSeconds: number; price: number; caps: number[];
}
export interface FarmhouseDef { coins: number; seconds: number; level: number; plots: number; builders: number }

export const ITEMS = items as unknown as Record<string, ItemDef>;
export const CROPS = crops as Record<string, CropDef>;
export const RECIPES = recipes as unknown as Record<string, RecipeDef>;
export const BUILDINGS = buildings as Record<string, BuildingDef>;
export const ANIMALS = animals as Record<string, AnimalDef>;
export const FARMHOUSE = farmhouse as FarmhouseDef[];
export const BALANCE = balance;
export const MAX_FARMHOUSE = FARMHOUSE.length;

/** Time left on a job in ms: t_r = max(0, t_s + T - t) */
export const timeLeft = (startAt: number, seconds: number, now: number) =>
  Math.max(0, startAt + seconds * 1000 - now);

/** XP to go from level L to L + 1: X(L) = round(20 L^1.8) */
export const xpToNext = (level: number) => Math.round(BALANCE.xpBase * level ** BALANCE.xpPower);

/** Order reward in coins: C = 1.3 * sum(n_i p_i) */
export const orderCoins = (bag: Bag) =>
  Math.round(BALANCE.orderMultiplier * Object.entries(bag).reduce((s, [id, n]) => s + n * ITEMS[id].price, 0));

export const orderSlots = (level: number) =>
  BALANCE.orderSlots[Math.min(level, BALANCE.orderSlots.length) - 1];

export const gemCost = (msLeft: number) => Math.max(1, Math.ceil(msLeft / 1000 / BALANCE.secondsPerGem));

export const storageCap = (level: number) => BALANCE.storage.base + BALANCE.storage.step * (level - 1);
export const storageUpgrade = (level: number) => ({
  coins: Math.round(BALANCE.storage.coins * level ** BALANCE.storage.coinsPower),
  seconds: BALANCE.storage.seconds * level * level,
});
/** Price of the next plot once k have been dug by hand: nothing for the first f, then C = c + d(k - f) */
export const plotCost = (plots: number) => {
  const { free, coins, step } = BALANCE.farmland, k = plots - FARMHOUSE[0].plots;
  return k < free ? 0 : coins + step * (k - free);
};
export const sellPrice = (item: string) => Math.max(1, Math.floor(ITEMS[item].price * BALANCE.sellMultiplier));
