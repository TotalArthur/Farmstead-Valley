import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ongoing, taskProgress, TASKS } from '@/core/tasks';
import { ANIMALS, CROPS, FARMHOUSE, ITEMS, RECIPES, orderCoins, plotCost, sellPrice, timeLeft, xpToNext } from '@/core/config';
import { act, isRipe, newGame, orderable, plotsLeft, room, settle, stored, upgrade, type Action, type GameState } from '@/core/engine';
import { canClaim, canPlace, cellNo, DECOR, findSpot, landCost, landOpen, occupant, onOwnLand, PARCELS, permits, SCENERY, sizeOf, tile, WORLD } from '@/core/land';
import { applyBatch } from '@/core/protocol';

const T0 = 1_800_000_000_000;
const all = (s: GameState) => s.plots.map((_, i) => i);
const rich = (patch: Partial<GameState> = {}): GameState => ({ ...newGame(T0, 7), coins: 1e6, gems: 1e4, level: 20, ...patch });

describe('formulas from the brief', () => {
  it('time left', () => {
    expect(timeLeft(T0, 10, T0 + 4000)).toBe(6000);
    expect(timeLeft(T0, 10, T0 + 99000)).toBe(0);
  });
  it('xp curve', () => expect([1, 2, 5, 10].map(xpToNext)).toEqual([20, 70, 362, 1262]));
  it('order reward', () => expect(orderCoins({ egg: 2, wheat: 3 })).toBe(Math.round(1.3 * (28 + 9))));
});

describe('data files', () => {
  it('only point at things that exist, within two processing tiers', () => {
    const tier = (id: string): number => (RECIPES[id] ? 1 + Math.max(...Object.keys(RECIPES[id].needs).map(tier)) : 0);
    for (const [id, r] of Object.entries(RECIPES)) {
      expect(ITEMS[id]).toBeDefined();
      for (const n of Object.keys(r.needs)) expect(ITEMS[n]).toBeDefined();
      expect(tier(id)).toBeLessThanOrEqual(2);
    }
    for (const a of Object.values(ANIMALS)) expect(ITEMS[a.feed] && ITEMS[a.makes]).toBeTruthy();
    expect([Object.keys(CROPS).length, Object.keys(ANIMALS).length, FARMHOUSE.length]).toEqual([6, 3, 10]);
  });
  it('recipes are worth more than their ingredients', () => {
    for (const [id, r] of Object.entries(RECIPES)) {
      const cost = Object.entries(r.needs).reduce((s, [n, c]) => s + c * ITEMS[n].price, 0);
      expect(ITEMS[id].price * r.makes, id).toBeGreaterThan(cost);
    }
  });
  it('seeds can never be flipped straight back for a loss-free loop hole or a dead end', () => {
    expect(CROPS.wheat.seedCost).toBe(0);
    for (const [id, c] of Object.entries(CROPS)) expect(sellPrice(id) * c.yield, id).toBeGreaterThan(c.seedCost);
  });
});

describe('farm rules', () => {
  it('runs the whole loop in under five minutes', () => {
    let t = T0, s = newGame(t, 1);
    const go = (a: Action, wait = 0) => { t += wait * 1000; s = act(s, a, t); };
    go({ type: 'harvest', plots: all(s) }, 5);
    go({ type: 'plant', crop: 'wheat', plots: all(s) }, 5);
    go({ type: 'craft', recipe: 'chickenFeed' }, 5);
    go({ type: 'collect', building: 'feedMill' }, 30);
    go({ type: 'feed', animal: 'hen' }, 5);
    go({ type: 'gather', animal: 'hen' }, 90);
    go({ type: 'deliver', order: 1 }, 5);
    go({ type: 'build', target: 'farmhouse' }, 5);
    s = settle(s, (t += 20_000));
    expect(s.farmhouse).toBe(2);
    expect(s.plots).toHaveLength(6);
    for (const x of [14, 15, 16]) go({ type: 'plot', x, z: 16 }, 2);
    expect(s.plots).toHaveLength(9);
    expect((t - T0) / 1000).toBeLessThan(300);
  });
  it('crops never die', () => expect(isRipe(newGame(T0, 1).plots[0], T0 + 1e12)).toBe(true));
  it('does not touch the input state', () => {
    const s = newGame(T0, 1), before = structuredClone(s);
    act(s, { type: 'harvest', plots: [0] }, T0);
    expect(s).toEqual(before);
  });
  it('refuses early harvests', () => {
    const s = act(rich({ plots: [null] }), { type: 'plant', crop: 'pineapple', plots: [0] }, T0 + 5000);
    expect(() => act(s, { type: 'harvest', plots: [0] }, T0 + 60_000)).toThrow('Not ripe');
  });
  it('winding the clock back does not create extra time', () => {
    const s = act(rich({ plots: [null] }), { type: 'plant', crop: 'wheat', plots: [0] }, T0 - 1e9);
    expect(s.plots[0]!.startAt).toBe(T0);
  });
  it('silo limit stops a harvest part way and keeps the rest growing', () => {
    const s0 = rich({ inv: { wheat: 37 } });
    const s = act(s0, { type: 'harvest', plots: all(s0) }, T0);
    expect(s.inv.wheat).toBe(39);
    expect(s.plots.filter(Boolean)).toHaveLength(5);
    expect(() => act(s, { type: 'harvest', plots: all(s) }, T0)).toThrow('silo is full');
  });
  it('queues jobs back to back and rushing pulls later ones forward', () => {
    let s = rich({ inv: { wheat: 4 } });
    s = act(s, { type: 'craft', recipe: 'chickenFeed' }, T0);
    s = act(s, { type: 'craft', recipe: 'chickenFeed' }, T0 + 1000);
    expect(s.buildings.feedMill.queue[1].startAt).toBe(T0 + 30_000);
    s = act(s, { type: 'rush', kind: 'building', id: 'feedMill' }, T0 + 10_000);
    expect(s.gems).toBe(1e4 - 1);
    expect(s.buildings.feedMill.queue[1].startAt).toBe(T0 + 10_000);
  });
  it('builders limit parallel work', () => {
    const s = act(rich(), { type: 'build', target: 'silo' }, T0);
    expect(() => act(s, { type: 'build', target: 'barn' }, T0)).toThrow('builders are busy');
  });
  it('gates buildings behind the Farmhouse', () => {
    expect(() => act(rich(), { type: 'build', target: 'bakery' }, T0)).toThrow('Needs Farmhouse 2');
    expect(() => act({ ...rich(), level: 1, farmhouse: 2 }, { type: 'build', target: 'farmhouse' }, T0)).toThrow('player level 3');
  });
  it('orders only ask for things the player can make', () => {
    let s = newGame(T0, 99);
    for (let i = 0; i < 300; i++) {
      const o = s.orders[i % s.orders.length];
      for (const id of Object.keys(o.items)) expect(orderable(s)).toContain(id);
      s = act({ ...s, orders: s.orders.map(x => ({ ...x, availableAt: 0 })) }, { type: 'bin', order: o.id }, T0);
    }
  });
  it('rejects hostile input', () => {
    const bad = [
      { type: 'plant', crop: '__proto__', plots: [0] }, { type: 'plant', crop: 'wheat', plots: [-1] },
      { type: 'plant', crop: 'wheat', plots: [0.5] }, { type: 'plant', crop: 'wheat', plots: 'x' },
      { type: 'sell', item: 'wheat', count: -5 }, { type: 'sell', item: 'wheat', count: 1.5 }, { type: 'sell', item: 'wheat', count: NaN },
      { type: 'build', target: 'constructor' }, { type: 'build', target: null }, { type: 'craft', recipe: 'toString' },
      { type: 'rush', kind: 'plot', id: 'length' }, { type: 'rush', kind: 'works', id: 'farmhouse' }, { type: 'nope' }, { type: 'buySlot', building: 'hasOwnProperty' },
      { type: 'move', key: '__proto__', x: 9, z: 9 }, { type: 'move', key: 'plot:99', x: 9, z: 9 }, { type: 'move', key: 'plot:length', x: 9, z: 9 }, { type: 'move', key: 'barn', x: 9.5, z: 9 }, { type: 'move', key: 'barn', x: 1e9, z: -4 }, { type: 'move', key: null, x: 1, z: 1 },
      { type: 'path', style: 'constructor', cells: [400] }, { type: 'path', style: 'plank', cells: [-1] }, { type: 'path', style: 'plank', cells: 'all' }, { type: 'path', style: null, cells: ['__proto__'] },
      { type: 'clear', scenery: -1 }, { type: 'clear', scenery: '0' }, { type: 'decorate', item: 'toString', x: 17, z: 10 }, { type: 'decorate', item: 'well', x: null, z: 10 }, { type: 'store', id: 4 }, { type: 'turn', key: 'toString' }, { type: 'turn', key: 'decor:9' }, { type: 'turn' }, { type: 'reward', task: 'toString' }, { type: 'reward' },
      { type: 'plot', x: 17, z: 16.5 }, { type: 'plot', x: '17', z: 16 }, { type: 'plot' }, { type: 'land', parcel: 'length' }, { type: 'land', parcel: 99 }, { type: 'build', target: 'cow', x: 'a', z: 0 },
    ];
    for (const a of bad) expect(() => act(rich({ inv: { wheat: 10 } }), a as unknown as Action, T0), JSON.stringify(a)).toThrow(expect.objectContaining({ constructor: expect.objectContaining({ name: 'RuleError' }) }));
  });
});

/** Every cell holds one thing at most, on land the player owns. */
function noOverlaps(s: GameState) {
  const seen = new Set<string>();
  const put = (x: number, z: number, size: number, what: string) => {
    for (let j = z; j < z + size; j++) for (let i = x; i < x + size; i++) {
      expect(onOwnLand(s, i, j), `${what} at ${i},${j}`).toBe(true);
      expect(seen.has(`${i},${j}`), `${what} overlaps at ${i},${j}`).toBe(false);
      expect(s.paths[cellNo(i, j)], `${what} on a path`).toBeUndefined();
      seen.add(`${i},${j}`);
    }
  };
  for (const [id, at] of Object.entries(s.spots)) put(at.x, at.z, sizeOf(id), id);
  s.beds.forEach((b, i) => put(b.x, b.z, 1, `plot ${i}`));
  s.decor.forEach(d => put(d.x, d.z, 1, d.item));
  WORLD.scenery.forEach((t, i) => { if (onOwnLand(s, t.x, t.z) && !s.cleared.includes(i)) put(t.x, t.z, 1, t.s); });
}

describe('land and layout', () => {
  it('has a tidy starting farm and sound data', () => {
    noOverlaps(newGame(T0, 1));
    for (const [x, z] of WORLD.start.paths) expect(occupant(newGame(T0, 1), x, z)).toBeNull();
    for (const t of WORLD.scenery) { expect(SCENERY[t.s]).toBeDefined(); expect('sgSG').toContain(tile(t.x, t.z)); }
    expect(WORLD.map.every(r => r.length === WORLD.map[0].length)).toBe(true);
  });
  it('starts every player on the same island, whatever their seed', () => {
    const island = (seed: number) => { const { rng: _r, orders: _o, ...rest } = newGame(T0, seed); return rest; };
    for (const seed of [2, 99, 2 ** 32 - 1]) expect(island(seed)).toEqual(island(1));
  });
  it('keeps the rest of the island hidden at level 1', () => {
    const one = newGame(T0, 1);
    expect([landOpen(one), permits(one)]).toEqual([false, 0]);
    expect(landOpen({ ...one, level: 2 })).toBe(true);
  });
  it('moves buildings, plots and lifts paths underneath', () => {
    let s = act(newGame(T0, 1), { type: 'move', key: 'barn', x: 12, z: 16 }, T0);
    expect(s.spots.barn).toEqual({ x: 12, z: 16 });
    expect(s.paths[cellNo(12, 16)]).toBeUndefined();
    s = act(s, { type: 'move', key: 'plot:0', x: 9, z: 14 }, T0);
    noOverlaps(s);
    expect(() => act(s, { type: 'move', key: 'barn', x: 15, z: 11 }, T0)).toThrow('does not fit');   // feed mill
    expect(() => act(s, { type: 'move', key: 'barn', x: 12, z: 12 }, T0)).toThrow('does not fit');   // half on the hill
    expect(() => act(s, { type: 'move', key: 'barn', x: 4, z: 14 }, T0)).toThrow('does not fit');    // not our land
    expect(act(s, { type: 'move', key: 'barn', x: 13, z: 16 }, T0).spots.barn.x).toBe(13);            // may overlap its old self
  });
  it('digs plots where the player wants, up to what the Farmhouse allows', () => {
    const one = newGame(T0, 1);
    expect(() => act(one, { type: 'plot', x: 14, z: 16 }, T0)).toThrow('Upgrade the Farmhouse');
    let s: GameState = { ...one, farmhouse: 2, coins: 100 };
    expect(plotsLeft(s)).toBe(3);
    expect([6, 7, 29].map(plotCost)).toEqual([0, 0, 110]);
    expect(() => act(s, { type: 'plot', x: 15, z: 11 }, T0)).toThrow('does not fit'); // feed mill
    expect(() => act(s, { type: 'plot', x: 2, z: 18 }, T0)).toThrow('does not fit'); // not our land
    expect(() => act({ ...s, farmhouse: 3, coins: 9, plots: Array(9).fill(null) }, { type: 'plot', x: 14, z: 16 }, T0)).toThrow('Not enough coins');
    s = act(s, { type: 'plot', x: 14, z: 13 }, T0); // on the boardwalk, which lifts
    s = act(s, { type: 'plot', x: 14, z: 16 }, T0);
    s = act(s, { type: 'plot', x: 15, z: 16 }, T0);
    expect([s.coins, s.plots.length, s.beds.length, plotsLeft(s)]).toEqual([100, 9, 9, 0]);
    noOverlaps(s);
    expect(() => act(s, { type: 'plot', x: 16, z: 16 }, T0)).toThrow('Upgrade the Farmhouse');
    expect(act(s, { type: 'plant', crop: 'wheat', plots: [8] }, T0).plots[8]?.crop).toBe('wheat');
  });
  it('keeps every plot of a farm from before plots were dug by hand', () => {
    const old = { ...newGame(T0, 1), farmhouse: 2, plots: Array(9).fill(null), beds: Array.from({ length: 9 }, (_, i) => ({ x: 14 + (i % 6), z: 15 + Math.floor(i / 6) })) };
    const s = act(upgrade(structuredClone(old)), { type: 'plant', crop: 'wheat', plots: [8] }, T0);
    expect([s.plots.length, plotsLeft(s)]).toEqual([9, 0]);
  });
  it('clears trees for coins, once', () => {
    const s = act(newGame(T0, 1), { type: 'clear', scenery: 0 }, T0);
    expect(s.coins).toBe(40 - SCENERY[WORLD.scenery[0].s].coins);
    expect(() => act(s, { type: 'clear', scenery: 0 }, T0)).toThrow('gone');
    const far = WORLD.scenery.findIndex(t => !onOwnLand(s, t.x, t.z));
    expect(() => act(s, { type: 'clear', scenery: far }, T0)).toThrow('Claim this land');
  });
  it('paints, restyles and removes paths, charging only for new cells', () => {
    const a = cellNo(16, 13), b = cellNo(17, 14);
    let s = act(rich(), { type: 'path', style: 'plank', cells: [a, b] }, T0);
    expect(1e6 - s.coins).toBe(2);
    s = act(s, { type: 'path', style: 'stone', cells: [a] }, T0);
    expect(s.paths[a]).toBe('stone');
    s = act(s, { type: 'path', style: null, cells: [a, b] }, T0);
    expect(s.paths[a]).toBeUndefined();
    expect(() => act(s, { type: 'path', style: 'plank', cells: [cellNo(12, 26)] }, T0)).toThrow('go there'); // harbour road
  });
  it('decorations never pay back more than they cost', () => {
    for (const item of Object.keys(DECOR)) {
      const s = act(rich(), { type: 'decorate', item, x: 17, z: 10 }, T0);
      expect(act(s, { type: 'store', id: 1 }, T0).coins).toBeLessThan(1e6);
    }
  });
  it('gives a land permit per level and the first parcel free', () => {
    const one = newGame(T0, 1);
    expect(() => act(one, { type: 'land', parcel: 4 }, T0)).toThrow('permit');
    const two = { ...one, level: 2 };
    expect(permits(two)).toBe(1);
    expect(() => act(two, { type: 'land', parcel: 0 }, T0)).toThrow('next to your own');
    const s = act(two, { type: 'land', parcel: 4 }, T0);
    expect([s.coins, permits(s)]).toEqual([40, 0]);
    expect(canPlace(s, 2, 2, 14)).toBe(WORLD.scenery.every(t => !(t.x >= 2 && t.x < 4 && t.z >= 14 && t.z < 16)));
  });
  it('carries farms over from version 1', () => {
    const { land: _l, spots: _s, beds: _b, paths: _p, cleared: _c, decor: _d, nextDecor: _n, ...rest } = newGame(T0, 1);
    const b = { slots: 2, queue: [] };
    const v1 = { ...rest, v: 1, farmhouse: 10, level: 20, coins: 777, plots: Array(30).fill(null), buildings: { feedMill: b, bakery: b, sugarMill: b, dairy: b }, pens: { hen: [null], cow: [null], pig: [null] } };
    const s = upgrade(v1);
    expect([s.v, s.coins, s.beds.length, Object.keys(s.spots).length]).toEqual([3, 777, 30, 11]);
    noOverlaps(s);
    expect(upgrade(s)).toBe(s);
  });
  it('carries farms over from version 2, without paying for tasks done long ago', () => {
    const { turned: _t, tasks: _k, ...rest } = newGame(T0, 1), old = { ...rest, v: 2, level: 4, farmhouse: 3, coins: 500, stats: { deliver: 9, harvest: 12 } };
    const s = upgrade(structuredClone(old));
    expect(s).toEqual({ ...old, v: 3, turned: [], tasks: ['orders5', 'farmhouse3'] });
    expect(ongoing(s).map(t => t.id)).toEqual(['land1', 'plots9', 'bakery', 'harvest40']);
    expect(() => act(s, { type: 'reward', task: 'orders5' }, T0)).toThrow('already');
  });
  it('turns buildings and decorations round and back', () => {
    let s = act(rich(), { type: 'turn', key: 'barn' }, T0);
    expect(s.turned).toEqual(['barn']);
    expect(act(s, { type: 'turn', key: 'barn' }, T0).turned).toEqual([]);
    s = act(act(s, { type: 'decorate', item: 'bench', x: 17, z: 10 }, T0), { type: 'turn', key: 'decor:1' }, T0);
    expect(s.turned).toEqual(['barn', 'decor:1']);
    expect(act(s, { type: 'store', id: 1 }, T0).turned).toEqual(['barn']);
  });
});

describe('a greedy bot', () => {
  it('reaches Farmhouse 10 without getting stuck or breaking an invariant', () => {
    let t = T0, s = newGame(t, 5);
    const tryAct = (a: Action) => { try { s = act(s, a, t); return true; } catch { return false; } };
    let steps = 0;
    while (s.farmhouse < 10 && steps < 60_000) {
      steps++; t += 60_000;
      s = settle(s, t);
      for (const o of s.orders) tryAct({ type: 'deliver', order: o.id });
      for (const b of Object.keys(s.buildings)) tryAct({ type: 'collect', building: b });
      for (const a of Object.keys(ANIMALS)) { tryAct({ type: 'gather', animal: a }); tryAct({ type: 'feed', animal: a }); }
      tryAct({ type: 'harvest', plots: all(s) });
      const crops = Object.keys(CROPS).filter(c => CROPS[c].level <= s.level);
      const scarce = crops.sort((a, b) => (s.inv[a] ?? 0) - (s.inv[b] ?? 0));
      s.plots.forEach((p, i) => { if (!p) tryAct({ type: 'plant', crop: scarce[i % Math.min(3, scarce.length)], plots: [i] }); });
      for (const r of Object.keys(RECIPES)) if ((s.inv[r] ?? 0) < 4) tryAct({ type: 'craft', recipe: r });
      for (const b of ['farmhouse', 'bakery', 'cow', 'sugarMill', 'dairy', 'pig', 'silo', 'barn']) tryAct({ type: 'build', target: b });
      const [f] = s.beds, by = plotsLeft(s) ? findSpot(s, 1, f) : null;
      if (by) tryAct({ type: 'plot', ...by });
      for (const a of Object.keys(ANIMALS)) if (s.coins > 500) tryAct({ type: 'buyAnimal', animal: a });
      if (permits(s) > 0) for (let p = 0; p < PARCELS; p++) if (canClaim(s, p) && s.coins > landCost(s) * 2) { tryAct({ type: 'land', parcel: p }); break; }
      if (steps % 30 === 0) for (const o of s.orders) tryAct({ type: 'bin', order: o.id });
      for (const st of ['silo', 'barn'] as const) if (room(s, st) < 4) {
        const big = Object.keys(s.inv).filter(i => ITEMS[i].store === st).sort((a, b) => s.inv[b] - s.inv[a])[0];
        if (big) tryAct({ type: 'sell', item: big, count: Math.ceil(s.inv[big] / 2) });
      }
      expect(s.coins).toBeGreaterThanOrEqual(0);
      expect(stored(s, 'silo')).toBeLessThanOrEqual(40 + 20 * (s.silo - 1));
    }
    console.log(`bot: farmhouse 10 after ${((t - T0) / 36e5).toFixed(1)} h of play, level ${s.level}`);
    expect(s.farmhouse).toBe(10);
    while (plotsLeft(s)) s = act({ ...s, coins: 1e4 }, { type: 'plot', ...findSpot(s, 1, s.beds[0])! }, t); // the last level brought more
    expect(s.plots).toHaveLength(30);
    expect(s.land).toHaveLength(PARCELS);
    noOverlaps(s);
  }, 60_000);
});

describe('tasks', () => {
  it('gives each reward once, only when the task is finished', () => {
    const s: GameState = { ...newGame(T0, 1), stats: { deliver: 4 } }, t = TASKS.find(q => q.id === 'orders5')!;
    expect(taskProgress(s, t)).toEqual({ have: 4, need: 5 });
    expect(() => act(s, { type: 'reward', task: 'orders5' }, T0)).toThrow('not finished');
    const paid = act({ ...s, stats: { deliver: 5 } }, { type: 'reward', task: 'orders5' }, T0);
    expect([paid.coins - s.coins, paid.xp - s.xp, paid.tasks]).toEqual([t.coins, t.xp, ['orders5']]);
    expect(() => act(paid, { type: 'reward', task: 'orders5' }, T0)).toThrow('already');
    expect(() => act({ ...s, stats: { land: 1 } }, { type: 'reward', task: 'land1' }, T0)).toThrow('does not exist'); // from level 2
  });
  it('shows a few at a time, finished ones first, and never runs dry before the last one', () => {
    const s: GameState = { ...newGame(T0, 1), level: 20, stats: { deliver: 5 } };
    expect(ongoing(s)[0].id).toBe('orders5');
    expect(ongoing(s)).toHaveLength(4);
    expect(ongoing({ ...s, tasks: TASKS.slice(1).map(t => t.id) }).map(t => t.id)).toEqual(['land1']);
    expect(new Set(TASKS.map(t => t.id)).size).toBe(TASKS.length);
    for (const t of TASKS) expect(existsSync(new URL(`../public/assets/icons/${t.icon}.webp`, import.meta.url)), t.icon).toBe(true);
  });
  it('gives a little XP for crops, eggs and goods', () => {
    for (const d of [...Object.values(CROPS), ...Object.values(ANIMALS), ...Object.values(RECIPES)]) expect(d.xp).toBeGreaterThan(0);
    const s = newGame(T0, 1);
    expect(act(s, { type: 'harvest', plots: [0] }, T0).xp).toBe(1);
    expect(act({ ...s, pens: { hen: [0] } }, { type: 'gather', animal: 'hen' }, T0).xp).toBe(2);
  });
});

describe('server batches', () => {
  it('ignores a retried batch and reports rejected actions', () => {
    const save = { state: newGame(T0, 1), seq: 0, client: '' };
    const batch = { client: 'a', firstSeq: 1, actions: [{ type: 'harvest', plots: [0] }, { type: 'harvest', plots: [0] }] as Action[] };
    const one = applyBatch(save, batch, T0);
    expect(one.state.inv.wheat).toBe(2);
    expect(one.rejected).toEqual(['Not ripe yet.']);
    const again = applyBatch({ state: one.state, seq: one.seq, client: 'a' }, batch, T0 + 5);
    expect(again.state).toEqual(one.state);
    const other = applyBatch({ state: one.state, seq: one.seq, client: 'a' }, { ...batch, client: 'b' }, T0 + 5);
    expect(other.state).toEqual(one.state);
    expect(other.rejected[0]).toMatch('somewhere else');
  });
});

describe('tending one animal at a time', () => {
  const herd = (hen: (number | null)[], inv = {}) => rich({ pens: { hen }, inv });
  it('feeds only the animals picked, and uses that much feed', () => {
    const s = act(herd([null, null, null], { chickenFeed: 3 }), { type: 'feed', animal: 'hen', which: [1] }, T0);
    expect(s.pens.hen).toEqual([null, T0, null]);
    expect(s.inv.chickenFeed).toBe(2);
  });
  it('collects only from the animals picked', () => {
    const fed = T0 - 90_000, s = act(herd([fed, fed, null]), { type: 'gather', animal: 'hen', which: [0] }, T0);
    expect(s.pens.hen).toEqual([null, fed, null]);
    expect(s.inv.egg).toBe(1);
    expect(() => act(s, { type: 'gather', animal: 'hen', which: [0] }, T0)).toThrow('Nothing is ready');
  });
  it('still does the whole pen when nobody is picked, as older versions of the game ask', () => {
    expect(act(herd([null, null], { chickenFeed: 5 }), { type: 'feed', animal: 'hen' }, T0).pens.hen).toEqual([T0, T0]);
  });
  it('refuses a list that makes no sense', () => {
    for (const which of [[], [9], [-1], [0.5], ['0'], 'all', [0, 0, 0, 0], null] as never[]) expect(() => act(herd([null, null], { chickenFeed: 5 }), { type: 'feed', animal: 'hen', which }, T0)).toThrow('not there');
  });
  it('one animal picked twice still eats once', () => {
    const s = act(herd([null, null], { chickenFeed: 5 }), { type: 'feed', animal: 'hen', which: [0, 0] }, T0);
    expect([s.pens.hen, s.inv.chickenFeed]).toEqual([[T0, null], 4]);
  });
});
