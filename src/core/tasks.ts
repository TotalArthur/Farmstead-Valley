/** Jobs to aim for, each with a small reward. The server hands the rewards out, so what counts as done is worked out here. */
import tasks from './data/tasks.json';
import type { GameState } from './engine';

export interface TaskDef {
  id: string; text: string; icon: string; /** Where the Go button leads. */ go: string; /** Player level it turns up at. */ level: number;
  /** What is counted: a running total in `stats`, `plots`, `farmhouse`, or `has:` and a building. */ count: string;
  need: number; /** Counting starts here, for things every farm begins with. */ from?: number; coins: number; xp: number; gems: number;
}
export const TASKS = tasks as TaskDef[];
/** How many are shown at once. */
const SHOWN = 4;

export function taskProgress(s: GameState, t: TaskDef) {
  const from = t.from ?? 0, id = t.count.slice(4);
  const n = t.count === 'plots' ? s.plots.length : t.count === 'farmhouse' ? s.farmhouse : t.count.startsWith('has:') ? +!!(s.buildings[id] || s.pens[id]) : s.stats[t.count] ?? 0;
  return { have: Math.min(t.need, Math.max(from, n)) - from, need: t.need - from };
}
export const taskDone = (s: GameState, t: TaskDef) => { const { have, need } = taskProgress(s, t); return have >= need; };
/** The jobs on the go right now, finished ones first. */
export const ongoing = (s: GameState) => TASKS.filter(t => !s.tasks.includes(t.id) && s.level >= t.level).slice(0, SHOWN).sort((a, b) => +taskDone(s, b) - +taskDone(s, a));
