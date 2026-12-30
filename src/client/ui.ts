import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { game } from './game';

export type Panel =
  | { kind: 'orders' } | { kind: 'build' } | { kind: 'farmhouse' } | { kind: 'settings' }
  | { kind: 'store'; tab: 'silo' | 'barn' } | { kind: 'building'; id: string } | { kind: 'pen'; id: string }
  | { kind: 'plot'; index: number } | { kind: 'seeds'; index?: number } | { kind: 'level'; level: number };

let state: { panel: Panel | null; seed: string | null } = { panel: null, seed: null };
const listeners = new Set<() => void>();
export const ui = {
  get: () => state,
  set(patch: Partial<typeof state>) { state = { ...state, ...patch }; listeners.forEach(f => f()); },
  /** Opening anything else puts the seed bag away. */
  open(panel: Panel | null) { ui.set({ panel, seed: panel?.kind === 'seeds' ? state.seed : null }); },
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
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '/';
export const asset = (path: string) => `${BASE}assets/${path}`;
