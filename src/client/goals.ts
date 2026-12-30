import type { GameState } from '@/core/engine';

export interface Goal { text: string; target: string; done: (s: GameState) => boolean }
const count = (key: string, n: number) => (s: GameState) => (s.stats[key] ?? 0) >= n;

/** The first eight walk a new player round the whole loop. The rest point at the next big thing. */
export const GOALS: Goal[] = [
  { text: 'Your wheat is ripe. Drag across it to harvest.', target: 'field', done: count('harvest', 4) },
  { text: 'Tap an empty plot, pick wheat, then drag to plant.', target: 'field', done: count('plant', 3) },
  { text: 'Make hen feed at the Feed Mill.', target: 'feedMill', done: count('craft', 1) },
  { text: 'Collect the feed when it is ready.', target: 'feedMill', done: count('collect', 1) },
  { text: 'Feed your hens.', target: 'hen', done: count('feed', 1) },
  { text: 'Tap the hens again to collect eggs.', target: 'hen', done: count('gather', 1) },
  { text: 'Load the truck with an order from the board.', target: 'orders', done: count('deliver', 1) },
  { text: 'Upgrade the Farmhouse to unlock more.', target: 'farmhouse', done: s => s.farmhouse > 1 || !!s.stats['start:farmhouse'] },
  { text: 'You have a land permit. Pick where to grow.', target: 'land', done: s => s.level < 2 || (s.stats.land ?? 0) > 0 },
  { text: 'You can have more farmland now. Dig 3 new plots.', target: 'plots', done: s => s.farmhouse < 2 || s.plots.length >= 9 },
  { text: 'Build the Bakery.', target: 'bakery', done: s => !!s.buildings.bakery || !!s.stats['start:bakery'] },
  { text: 'Fill 5 truck orders.', target: 'orders', done: count('deliver', 5) },
  { text: 'Upgrade the Farmhouse to level 3.', target: 'farmhouse', done: s => s.farmhouse >= 3 },
  { text: 'Build the Cow pasture.', target: 'cow', done: s => !!s.pens.cow || !!s.stats['start:cow'] },
  { text: 'Upgrade the Farmhouse to level 4.', target: 'farmhouse', done: s => s.farmhouse >= 4 },
  { text: 'Build the Sugar Mill.', target: 'sugarMill', done: s => !!s.buildings.sugarMill || !!s.stats['start:sugarMill'] },
  { text: 'Fill 25 truck orders.', target: 'orders', done: count('deliver', 25) },
  { text: 'Upgrade the Farmhouse to level 5.', target: 'farmhouse', done: s => s.farmhouse >= 5 },
  { text: 'Build the Dairy.', target: 'dairy', done: s => !!s.buildings.dairy || !!s.stats['start:dairy'] },
  { text: 'Upgrade the Farmhouse to level 6.', target: 'farmhouse', done: s => s.farmhouse >= 6 },
  { text: 'Build the Pig wallow.', target: 'pig', done: s => !!s.pens.pig || !!s.stats['start:pig'] },
  { text: 'Upgrade the Farmhouse to level 10.', target: 'farmhouse', done: s => s.farmhouse >= 10 },
];
export const currentGoal = (s: GameState) => GOALS.find(g => !g.done(s)) ?? null;
export const isTutorial = (g: Goal | null) => !!g && GOALS.indexOf(g) < 8;
