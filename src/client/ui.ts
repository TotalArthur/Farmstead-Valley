import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { game } from './game';

export type Panel =
  | { kind: 'orders' } | { kind: 'build' } | { kind: 'farmhouse' } | { kind: 'settings' } | { kind: 'account' }
  | { kind: 'store'; tab: 'silo' | 'barn' } | { kind: 'building'; id: string } | { kind: 'pen'; id: string }
  | { kind: 'plot'; index: number } | { kind: 'seeds'; index?: number } | { kind: 'level'; level: number }
  | { kind: 'land'; parcel: number };

/** What a finger does to the farm while editing. Null when farming as usual. */
export type Edit =
  | { tool: 'move' } | { tool: 'path'; style: string } | { tool: 'decor'; item: string }
  | { tool: 'remove'; key?: string }
  | { tool: 'place'; target: string; x: number; z: number };

let state: { panel: Panel | null; seed: string | null; edit: Edit | null } = { panel: null, seed: null, edit: null };
const listeners = new Set<() => void>();
const lookers = new Set<(target: string) => void>();
export const ui = {
  get: () => state,
  set(patch: Partial<typeof state>) { state = { ...state, ...patch }; listeners.forEach(f => f()); },
  /** Opening anything else puts the seed bag away. */
  open(panel: Panel | null) { ui.set({ panel, seed: panel?.kind === 'seeds' ? state.seed : null, edit: null }); },
  edit(edit: Edit | null) { ui.set({ panel: null, seed: null, edit }); },
  /** Ask the camera to show something: a building id, `field` or `land`. */
  look(target: string) { lookers.forEach(f => f(target)); },
  onLook(f: (target: string) => void) { lookers.add(f); return () => { lookers.delete(f); }; },
  subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};
export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get, ui.get);
export const useGame = () => useSyncExternalStore(game.subscribe, () => game.state, () => null);
export const useStatus = () => useSyncExternalStore(game.subscribe, () => (game.error ? 'error' : game.offline ? 'offline' : game.state ? 'ok' : 'loading'), () => 'loading');

/** Re-render twice a second and return game time, for countdowns. */
export function useNow() {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { const t = setInterval(tick, 500); return () => clearInterval(t); }, []);
  return game.now();
}
export const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : m ? `${m}m${s % 60 ? ` ${s % 60}s` : ''}` : `${s}s`;
};
/** Comes from package.json, the only place the version is written. */
export const VERSION = process.env.NEXT_PUBLIC_VERSION ?? 'dev';
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '/';
/** The version goes on every picture's address, so an update never mixes new code with old cached art. */
export const file = (name: string) => (BASE === './' ? name : `${name}?v=${VERSION}`);
export const asset = (path: string) => `${BASE}assets/${file(path)}`;
