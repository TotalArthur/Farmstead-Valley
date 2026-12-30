import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { act, newGame, type GameState } from '@/core/engine';
import { BALANCE, BUILDINGS, MAX_FARMHOUSE } from '@/core/config';
import { DECOR, SCENERY, WORLD } from '@/core/land';
import { canTurn, CLEARS, look } from '@/client/looks';
import { readPrefs } from '@/client/prefs';
import { status } from '@/client/status';
import { farmhouseUnlocks, levelUnlocks } from '@/client/unlocks';
import layout from '@/game/layout.json';

const T0 = 1_800_000_000_000, fresh = () => newGame(T0, 7);
const icon = (name: string) => existsSync(new URL(`../public/assets/icons/${name}.webp`, import.meta.url));

it('has a picture for every level of the Farmhouse and storage, starting from a ruin', () => {
  for (let n = 1; n <= MAX_FARMHOUSE; n++) expect(icon(look('farmhouse', n)), `farmhouse ${n}`).toBe(true);
  const top = MAX_FARMHOUSE * BALANCE.storage.maxPerFarmhouse;
  for (const id of ['silo', 'barn']) {
    for (let n = 1; n <= top + 1; n++) expect(icon(look(id, n)), `${id} ${n}`).toBe(true);
    expect([look(id, 1), look(id, 2), look(id, top)]).toEqual([`${id}1`, `${id}2`, `${id}5`]);
  }
  expect(look('bakery', 0)).toBe('bakery');
});

it('says how things are getting on', () => {
  let s = act(fresh(), { type: 'harvest', plots: [0, 1] }, T0);
  expect(status(s, 'plot:0', T0)).toEqual({ title: 'Empty plot', note: 'Tap to plant something' });
  expect(status(s, 'plot:2', T0)).toMatchObject({ title: 'Wheat', done: 1, label: 'Ripe' });
  s = act(s, { type: 'plant', crop: 'wheat', plots: [0] }, T0);
  expect(status(s, 'plot:0', T0 + 30_000)).toMatchObject({ done: 0.25, label: '1m 30s' });
  expect(status(s, 'silo', T0)).toMatchObject({ title: 'Silo, level 1', done: 0.1, label: '4 / 40' });
  s = act(s, { type: 'craft', recipe: 'chickenFeed' }, T0);
  expect(status(s, 'feedMill', T0 + 15_000)).toMatchObject({ title: 'Feed Mill: hen feed', done: 0.5, label: '15s' });
  expect(status(s, 'feedMill', T0 + 30_000)).toMatchObject({ done: 1, label: '1 ready' });
  expect(status(s, 'hen', T0)).toMatchObject({ note: '2 hungry' });
  s = act({ ...s, inv: { chickenFeed: 1 } }, { type: 'feed', animal: 'hen' }, T0);
  expect(status(s, 'hen', T0 + 45_000)).toMatchObject({ title: 'Hen coop: egg', note: '1 hungry', done: 0.5 });
  s = act({ ...s, coins: 80 }, { type: 'build', target: 'farmhouse' }, T0);
  expect(status(s, 'farmhouse', T0 + 10_000)).toMatchObject({ note: 'Being upgraded', done: 0.5, label: '10s' });
  for (const odd of ['plot:99', 'plot:x', 'land:99', 'land:5', 'cow', 'toString', '']) expect(status(s, odd, T0), odd).toBeNull();
});

it('names every piece of land and says what it takes to claim it', () => {
  const s: GameState = { ...fresh(), level: 3 };
  expect(status(s, 'land:8', T0)).toEqual({ title: WORLD.names[8], note: 'Free to claim' });
  expect(status(s, 'land:0', T0)?.note).toContain('next to it first');
  expect(status({ ...s, level: 1 }, 'land:8', T0)?.note).toBe('Next land permit at level 2');
});

it('ignores damaged settings', () => {
  const start = { sound: true, volume: 70, calm: false, borders: true, hover: true, saver: false };
  for (const bad of [null, 'x', 7, [], { volume: 900 }, { volume: 'loud', calm: 1 }]) expect(readPrefs(bad, start)).toEqual(start);
  expect(readPrefs({ volume: 25, calm: true, extra: 1 }, start)).toEqual({ ...start, volume: 25, calm: true });
});

it('shows what every level brings, with a picture for each', () => {
  for (let n = 1; n <= 20; n++) for (const u of levelUnlocks(n)) expect(icon(u.icon), `${u.name} at level ${n}`).toBe(true);
  for (let n = 2; n <= MAX_FARMHOUSE; n++) for (const u of farmhouseUnlocks(n)) expect(icon(u.icon), `${u.name} at Farmhouse ${n}`).toBe(true);
  expect(levelUnlocks(2).map(u => u.name)).toEqual(['Corn', 'Land permit', '2 gems']);
  expect(farmhouseUnlocks(2).map(u => u.icon)).toContain('bakery');
  expect(farmhouseUnlocks(MAX_FARMHOUSE + 1)).toEqual([]);
});

it('has a tool and a price for every wild thing', () => {
  for (const d of Object.values(SCENERY)) { expect(icon(d.tool)).toBe(true); expect(CLEARS[d.tool]).toBeTruthy(); }
  const s = fresh(), d = SCENERY[WORLD.scenery[0].s];
  expect(status(s, 'scenery:0', T0)).toEqual({ title: d.name, note: `${CLEARS[d.tool]} for ${d.coins} coins` });
  expect(status({ ...s, cleared: [0] }, 'scenery:0', T0)).toBeNull();
});

it('has a second picture for everything that can be turned, on a sheet phones can load', () => {
  const sheet = JSON.parse(readFileSync(new URL('../public/assets/turned.json', import.meta.url), 'utf8')), frames = Object.keys(sheet.frames);
  for (const id of [...Object.keys(BUILDINGS), 'board', ...['farmhouse', 'silo', 'barn'].flatMap(b => [look(b, 1), look(b, 10)]), 'henBack', 'cowBack', 'pigBack', ...Object.keys(DECOR).filter(d => canTurn('decor:1', d))]) expect(frames, id).toContain(`${id}_t`);
  expect(sheet.meta.size.h).toBeLessThanOrEqual(4096);
});

it('keeps the city clear of the farm island, with room to grow north, east and south', () => {
  const { city } = layout, w = city.map[0].length;
  expect(city.map.every(r => r.length === w)).toBe(true);
  expect(city.bridge).toEqual([WORLD.map.length, city.z]);
  expect(city.z).toBeGreaterThan(WORLD.map.length + 4);
  for (let z = 0; z < 9; z++) expect(city.map[z][WORLD.road.x - city.x], `street at ${z}`).toBe('r');
});
