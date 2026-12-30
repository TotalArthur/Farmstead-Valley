import type { GameState } from '@/core/engine';

export interface Goal { text: string; target: string; done: (s: GameState) => boolean }
const count = (key: string, n: number) => (s: GameState) => (s.stats[key] ?? 0) >= n;

/** Walks a new player round the whole loop. Once these are done, the task list in `src/core/tasks.ts` takes over. */
export const GOALS: Goal[] = [
  { text: 'Your wheat is ripe. Drag across it to harvest.', target: 'field', done: count('harvest', 4) },
  { text: 'Tap an empty plot, pick wheat, then drag to plant.', target: 'field', done: count('plant', 3) },
  { text: 'Make hen feed at the Feed Mill.', target: 'feedMill', done: count('craft', 1) },
  { text: 'Collect the feed when it is ready.', target: 'feedMill', done: count('collect', 1) },
  { text: 'Feed your hens.', target: 'hen', done: count('feed', 1) },
  { text: 'Tap the hens again to collect eggs.', target: 'hen', done: count('gather', 1) },
  { text: 'Load the truck with an order from the board.', target: 'orders', done: count('deliver', 1) },
  { text: 'Upgrade the Farmhouse to unlock more.', target: 'farmhouse', done: s => s.farmhouse > 1 || !!s.stats['start:farmhouse'] },
];
