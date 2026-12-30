/**
 * Farmstead Valley rules engine. Pure functions, no clock and no I/O.
 * The browser uses it to predict, the Cloud Function uses it to decide, so both always agree.
 */
import {
  ANIMALS, BALANCE, BUILDINGS, CROPS, FARMHOUSE, ITEMS, MAX_FARMHOUSE, RECIPES, type Bag,
  gemCost, orderCoins, orderSlots, sellPrice, storageCap, storageUpgrade, timeLeft, xpToNext,
} from './config';

export interface Planting { crop: string; startAt: number }
export interface Job { recipe: string; startAt: number }
export interface Building { slots: number; queue: Job[] }
export interface Works { target: string; startAt: number; seconds: number }
export interface Order { id: number; items: Bag; coins: number; xp: number; availableAt: number }
export interface GameState {
  v: 1;
  lastAt: number;
  rng: number;
  coins: number;
  gems: number;
  level: number;
  xp: number;
  farmhouse: number;
  silo: number;
  barn: number;
  plots: (Planting | null)[];
  inv: Bag;
  buildings: Record<string, Building>;
  /** One entry per animal owned. null means hungry, a number is when it was fed. */
  pens: Record<string, (number | null)[]>;
  works: Works[];
  orders: Order[];
  nextOrder: number;
  stats: Bag;
}

export type Action =
  | { type: 'plant'; crop: string; plots: number[] }
  | { type: 'harvest'; plots: number[] }
  | { type: 'craft'; recipe: string }
  | { type: 'collect'; building: string }
  | { type: 'feed'; animal: string }
  | { type: 'gather'; animal: string }
  | { type: 'deliver'; order: number }
  | { type: 'bin'; order: number }
  | { type: 'build'; target: string }
  | { type: 'buyAnimal'; animal: string }
  | { type: 'buySlot'; building: string }
  | { type: 'sell'; item: string; count: number }
  | { type: 'rush'; kind: 'plot' | 'building' | 'works' | 'pen' | 'order'; id: string };

/** A rule was not met. The message is safe to show to the player. */
export class RuleError extends Error {}
function need(ok: unknown, message: string): asserts ok { if (!ok) throw new RuleError(message); }
/** Own keys only, so ids sent by a client can't reach the prototype. */
function def<T>(table: Record<string, T>, id: unknown): T {
  need(typeof id === 'string' && Object.hasOwn(table, id), 'That does not exist.');
  return table[id];
}

function random(s: GameState) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- queries ----------
export const isRipe = (p: Planting | null, now: number) => !!p && timeLeft(p.startAt, CROPS[p.crop].seconds, now) === 0;
export const jobDone = (j: Job, now: number) => timeLeft(j.startAt, RECIPES[j.recipe].seconds, now) === 0;
export const animalReady = (animal: string, fedAt: number | null, now: number) =>
  fedAt !== null && timeLeft(fedAt, ANIMALS[animal].seconds, now) === 0;
export const stored = (s: GameState, store: 'silo' | 'barn') =>
  Object.entries(s.inv).reduce((n, [id, c]) => n + (ITEMS[id].store === store ? c : 0), 0);
export const room = (s: GameState, store: 'silo' | 'barn') => Math.max(0, storageCap(s[store]) - stored(s, store));
export const builders = (s: GameState) => FARMHOUSE[s.farmhouse - 1].builders;
export const has = (s: GameState, bag: Bag) => Object.entries(bag).every(([id, n]) => (s.inv[id] ?? 0) >= n);
export const animalCap = (s: GameState, animal: string) => ANIMALS[animal].caps[s.farmhouse - 1];

export interface Quote { coins: number; seconds: number; blocked: string | null }
/** Price and any blocker for building or upgrading a target. */
export function quote(s: GameState, target: string): Quote {
  let coins = 0, seconds = 0, blocked: string | null = null;
  if (target === 'farmhouse') {
    if (s.farmhouse >= MAX_FARMHOUSE) return { coins, seconds, blocked: 'Top level reached' };
    const next = FARMHOUSE[s.farmhouse];
    ({ coins, seconds } = next);
    if (s.level < next.level) blocked = `Needs player level ${next.level}`;
  } else if (target === 'silo' || target === 'barn') {
    ({ coins, seconds } = storageUpgrade(s[target]));
    if (s[target] >= s.farmhouse * BALANCE.storage.maxPerFarmhouse) blocked = 'Upgrade the Farmhouse first';
  } else if (Object.hasOwn(BUILDINGS, target)) {
    const b = BUILDINGS[target];
    ({ coins, seconds } = b);
    if (s.buildings[target]) blocked = 'Already built';
    else if (s.farmhouse < b.farmhouse) blocked = `Needs Farmhouse ${b.farmhouse}`;
  } else {
    const a = def(ANIMALS, target);
    coins = a.penCoins; seconds = a.penSeconds;
    if (s.pens[target]) blocked = 'Already built';
    else if (s.farmhouse < a.farmhouse) blocked = `Needs Farmhouse ${a.farmhouse}`;
  }
  if (s.works.some(w => w.target === target)) blocked = 'Work under way';
  return { coins, seconds, blocked };
}

// ---------- mutation helpers (work on a private copy) ----------
const bump = (s: GameState, key: string, n = 1) => { s.stats[key] = (s.stats[key] ?? 0) + n; };
function add(s: GameState, id: string, n: number) { s.inv[id] = (s.inv[id] ?? 0) + n; }
function take(s: GameState, bag: Bag) {
  need(has(s, bag), 'Not enough ingredients.');
  for (const [id, n] of Object.entries(bag)) {
    s.inv[id] -= n;
    if (s.inv[id] === 0) delete s.inv[id];
  }
}
function pay(s: GameState, coins: number) {
  need(s.coins >= coins, 'Not enough coins.');
  s.coins -= coins;
}
function payGems(s: GameState, gems: number) {
  need(s.gems >= gems, 'Not enough gems.');
  s.gems -= gems;
}
function gainXp(s: GameState, xp: number, now: number) {
  s.xp += xp;
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    s.gems += BALANCE.gemsPerLevel;
  }
  while (s.orders.length < orderSlots(s.level)) s.orders.push(makeOrder(s, now));
}

/** Everything the player could make today, so an order can never ask for the impossible. */
export function orderable(s: GameState): string[] {
  const out = Object.keys(CROPS).filter(c => CROPS[c].level <= s.level);
  const ok = new Set(out);
  for (const [a, d] of Object.entries(ANIMALS)) if (s.pens[a]?.length) { ok.add(d.makes); out.push(d.makes); }
  for (let pass = 0; pass < 3; pass++)
    for (const [r, d] of Object.entries(RECIPES))
      if (!ok.has(r) && s.buildings[d.building] && d.level <= s.level && Object.keys(d.needs).every(n => ok.has(n))) {
        ok.add(r);
        if (ITEMS[r].orderable !== false) out.push(r);
      }
  return out;
}

function makeOrder(s: GameState, availableAt: number): Order {
  const pool = orderable(s);
  const kinds = Math.min(pool.length, 1 + Math.floor(random(s) * Math.min(3, 1 + s.level / 3)));
  const target = 18 + s.level * 14 * (0.7 + random(s) * 0.8);
  const items: Bag = {};
  for (let i = 0; i < kinds; i++) {
    const id = pool.splice(Math.floor(random(s) * pool.length), 1)[0];
    items[id] = Math.min(12, Math.max(1, Math.round(target / kinds / ITEMS[id].price)));
  }
  const coins = orderCoins(items);
  return { id: s.nextOrder++, items, coins, xp: Math.max(3, Math.round(coins * BALANCE.orderXpPerCoin)), availableAt };
}

function finishWorks(s: GameState, w: Works, at: number) {
  s.works = s.works.filter(x => x !== w);
  if (w.target === 'farmhouse') {
    s.farmhouse++;
    s.gems += BALANCE.gemsPerFarmhouse;
    while (s.plots.length < FARMHOUSE[s.farmhouse - 1].plots) s.plots.push(null);
    gainXp(s, 10 * s.farmhouse, at);
  } else if (w.target === 'silo' || w.target === 'barn') {
    s[w.target]++;
    gainXp(s, 3 * s[w.target], at);
  } else if (Object.hasOwn(BUILDINGS, w.target)) {
    s.buildings[w.target] = { slots: BALANCE.queue.start, queue: [] };
    gainXp(s, BUILDINGS[w.target].xp, at);
  } else {
    s.pens[w.target] = [null];
    gainXp(s, 20, at);
  }
  bump(s, `built:${w.target}`);
}

/** Apply building work that has finished. Returns the same object if nothing changed. */
export function settle(state: GameState, now: number): GameState {
  const done = state.works.filter(w => timeLeft(w.startAt, w.seconds, now) === 0);
  if (!done.length) return state;
  const s = structuredClone(state);
  const ready = s.works
    .filter(w => timeLeft(w.startAt, w.seconds, now) === 0)
    .sort((a, b) => a.startAt + a.seconds * 1000 - b.startAt - b.seconds * 1000);
  for (const w of ready) finishWorks(s, w, w.startAt + w.seconds * 1000);
  return s;
}

export function newGame(now: number, seed: number): GameState {
  const ripe = now - CROPS.wheat.seconds * 1000;
  const s: GameState = {
    v: 1, lastAt: now, rng: seed >>> 0, coins: BALANCE.start.coins, gems: BALANCE.start.gems,
    level: 1, xp: 0, farmhouse: 1, silo: 1, barn: 1,
    plots: Array.from({ length: FARMHOUSE[0].plots }, () => ({ crop: 'wheat', startAt: ripe })),
    inv: {}, buildings: { feedMill: { slots: BALANCE.queue.start, queue: [] } },
    pens: { hen: Array(BALANCE.start.hens).fill(null) },
    works: [], orders: [], nextOrder: 1, stats: {},
  };
  // The first order is fixed so a new player meets the whole loop.
  const items = { egg: 2, wheat: 3 };
  s.orders.push({ id: s.nextOrder++, items, coins: orderCoins(items), xp: 14, availableAt: now });
  while (s.orders.length < orderSlots(1)) s.orders.push(makeOrder(s, now));
  return s;
}

function plotList(s: GameState, plots: unknown): number[] {
  need(Array.isArray(plots) && plots.length > 0 && plots.length <= s.plots.length, 'Pick a plot.');
  need(plots.every(p => Number.isInteger(p) && p >= 0 && p < s.plots.length), 'Pick a plot.');
  return [...new Set(plots as number[])];
}

/** Apply one action at time `now` (ms). Throws RuleError and leaves the input untouched if it isn't allowed. */
export function act(state: GameState, a: Action, clock: number): GameState {
  const now = Math.max(clock, state.lastAt); // a clock wound backwards gains nothing
  const settled = settle(state, now);
  const s = settled === state ? structuredClone(state) : settled;
  s.lastAt = now;

  switch (a.type) {
    case 'plant': {
      const crop = def(CROPS, a.crop);
      need(s.level >= crop.level, `Unlocks at level ${crop.level}.`);
      const free = plotList(s, a.plots).filter(i => !s.plots[i]);
      need(free.length, 'That plot is already growing.');
      pay(s, crop.seedCost * free.length);
      for (const i of free) s.plots[i] = { crop: a.crop, startAt: now };
      bump(s, 'plant', free.length);
      break;
    }
    case 'harvest': {
      const ripe = plotList(s, a.plots).filter(i => isRipe(s.plots[i], now));
      need(ripe.length, 'Not ripe yet.');
      let n = 0;
      for (const i of ripe) {
        const id = s.plots[i]!.crop, crop = CROPS[id];
        if (room(s, 'silo') < crop.yield) break;
        add(s, id, crop.yield);
        gainXp(s, crop.xp, now);
        s.plots[i] = null;
        n++;
      }
      need(n, 'The silo is full.');
      bump(s, 'harvest', n);
      break;
    }
    case 'craft': {
      const r = def(RECIPES, a.recipe);
      const b = s.buildings[r.building];
      need(b, 'Build it first.');
      need(s.level >= r.level, `Unlocks at level ${r.level}.`);
      need(b.queue.length < b.slots, 'The queue is full.');
      take(s, r.needs);
      const last = b.queue.at(-1);
      const free = last ? last.startAt + RECIPES[last.recipe].seconds * 1000 : 0;
      b.queue.push({ recipe: a.recipe, startAt: Math.max(now, free) });
      bump(s, 'craft');
      break;
    }
    case 'collect': {
      def(BUILDINGS, a.building);
      const b = s.buildings[a.building];
      need(b, 'Build it first.');
      need(b.queue.some(j => jobDone(j, now)), 'Nothing is ready yet.');
      let n = 0;
      while (b.queue.length && jobDone(b.queue[0], now)) {
        const id = b.queue[0].recipe, r = RECIPES[id];
        if (room(s, 'barn') < r.makes) break;
        add(s, id, r.makes);
        gainXp(s, r.xp, now);
        b.queue.shift();
        n++;
      }
      need(n, 'The barn is full.');
      bump(s, 'collect', n);
      break;
    }
    case 'feed': {
      const d = def(ANIMALS, a.animal);
      const pen = s.pens[a.animal];
      need(pen, 'Build it first.');
      const hungry = pen.filter(x => x === null).length;
      need(hungry, 'Nobody is hungry.');
      const n = Math.min(hungry, s.inv[d.feed] ?? 0);
      need(n, `You need ${ITEMS[d.feed].name.toLowerCase()}.`);
      take(s, { [d.feed]: n });
      let left = n;
      s.pens[a.animal] = pen.map(x => (x === null && left-- > 0 ? now : x));
      bump(s, 'feed', n);
      break;
    }
    case 'gather': {
      const d = def(ANIMALS, a.animal);
      const pen = s.pens[a.animal];
      need(pen, 'Build it first.');
      const ready = pen.filter(x => animalReady(a.animal, x, now)).length;
      need(ready, 'Nothing is ready yet.');
      const n = Math.min(ready, room(s, 'barn'));
      need(n, 'The barn is full.');
      let left = n;
      s.pens[a.animal] = pen.map(x => (animalReady(a.animal, x, now) && left-- > 0 ? null : x));
      add(s, d.makes, n);
      gainXp(s, d.xp * n, now);
      bump(s, 'gather', n);
      break;
    }
    case 'deliver':
    case 'bin': {
      const i = s.orders.findIndex(o => o.id === a.order);
      need(i >= 0, 'That order has gone.');
      const o = s.orders[i];
      need(o.availableAt <= now, 'This order is still on its way.');
      if (a.type === 'deliver') {
        take(s, o.items);
        s.coins += o.coins;
        gainXp(s, o.xp, now);
        bump(s, 'deliver');
      }
      const wait = a.type === 'deliver' ? BALANCE.deliverCooldown : BALANCE.binCooldown;
      s.orders[i] = makeOrder(s, now + wait * 1000);
      break;
    }
    case 'build': {
      need(typeof a.target === 'string', 'That does not exist.');
      const q = quote(s, a.target);
      need(!q.blocked, `${q.blocked}.`);
      need(s.works.length < builders(s), 'All your builders are busy.');
      pay(s, q.coins);
      s.works.push({ target: a.target, startAt: now, seconds: q.seconds });
      bump(s, `start:${a.target}`);
      break;
    }
    case 'buyAnimal': {
      const d = def(ANIMALS, a.animal);
      const pen = s.pens[a.animal];
      need(pen, 'Build the pen first.');
      need(pen.length < animalCap(s, a.animal), pen.length >= Math.max(...d.caps) ? 'The pen is full.' : 'Upgrade the Farmhouse for more room.');
      pay(s, d.price * pen.length);
      pen.push(null);
      break;
    }
    case 'buySlot': {
      def(BUILDINGS, a.building);
      const b = s.buildings[a.building];
      need(b, 'Build it first.');
      need(b.slots < BALANCE.queue.max, 'No more slots to open.');
      payGems(s, BALANCE.queue.gems[b.slots - BALANCE.queue.start]);
      b.slots++;
      break;
    }
    case 'sell': {
      def(ITEMS, a.item);
      need(Number.isInteger(a.count) && a.count > 0, 'Pick how many to sell.');
      take(s, { [a.item]: a.count });
      s.coins += sellPrice(a.item) * a.count;
      bump(s, 'sell', a.count);
      break;
    }
    case 'rush': rush(s, a.kind, a.id, now); break;
    default: need(false, 'Unknown action.');
  }
  return s;
}

function rush(s: GameState, kind: string, id: string, now: number) {
  const spend = (ms: number) => { need(ms > 0, 'That is already done.'); payGems(s, gemCost(ms)); };
  if (kind === 'plot') {
    const p = /^\d+$/.test(id) ? s.plots[Number(id)] : null;
    need(p, 'Nothing is growing there.');
    const ms = timeLeft(p.startAt, CROPS[p.crop].seconds, now);
    spend(ms);
    p.startAt -= ms;
  } else if (kind === 'building') {
    def(BUILDINGS, id);
    const q = s.buildings[id]?.queue ?? [];
    const i = q.findIndex(j => !jobDone(j, now));
    need(i >= 0, 'Nothing is in the queue.');
    const ms = timeLeft(q[i].startAt, RECIPES[q[i].recipe].seconds, now);
    spend(ms);
    for (const j of q.slice(i)) j.startAt -= ms; // later jobs move up too
  } else if (kind === 'pen') {
    const d = def(ANIMALS, id);
    const pen = s.pens[id] ?? [];
    const ms = Math.max(0, ...pen.map(f => (f === null ? 0 : timeLeft(f, d.seconds, now))));
    spend(ms);
    s.pens[id] = pen.map(f => (f === null ? f : Math.min(f, now - d.seconds * 1000)));
  } else if (kind === 'works') {
    const w = s.works.find(x => x.target === id);
    need(w, 'No work under way.');
    spend(timeLeft(w.startAt, w.seconds, now));
    finishWorks(s, w, now);
  } else if (kind === 'order') {
    const o = s.orders.find(x => String(x.id) === id);
    need(o, 'That order has gone.');
    spend(o.availableAt - now);
    o.availableAt = now;
  } else need(false, 'Unknown action.');
}
