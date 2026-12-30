import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { game } from './game';

export type BuildTab = 'farm' | 'land' | 'goods' | 'animals' | 'decor';
export type Panel =
  | { kind: 'orders' } | { kind: 'build'; tab?: BuildTab } | { kind: 'farmhouse' } | { kind: 'settings' }
  | { kind: 'store'; tab: 'silo' | 'barn' } | { kind: 'building'; id: string } | { kind: 'pen'; id: string }
  | { kind: 'plot'; index: number } | { kind: 'tools'; /** A pen, or `plot:3`. */ target: string } | { kind: 'level'; level: number }
  | { kind: 'land'; parcel: number } | { kind: 'xp' } | { kind: 'tasks' }
  /** The menu for a wild tree, bush or rock. `target` is `scenery:3`. */
  | { kind: 'wild'; target: string };

/** What a finger does to the farm while editing. Null when farming as usual. */
export type Edit =
  | { tool: 'move'; /** What was last picked up, so it can be turned. */ key?: string } | { tool: 'path'; style: string } | { tool: 'decor'; item: string } | { tool: 'plot' }
  | { tool: 'remove'; key?: string }
  | { tool: 'place'; target: string; x: number; z: number };

/** Account screens, which cover everything. Follows welcome, sign up, confirm email. */
export type Screen = 'welcome' | 'register' | 'email' | 'login' | 'forgot' | 'verify';
export type Legal = 'terms' | 'privacy';
/** A tool in the player's hand. `id` is the crop to plant or the animal to tend. `stuck` means it stays there until put away. */
export interface Hand { tool: 'scythe' | 'seed' | 'feed' | 'basket'; id: string; stuck: boolean }
interface Ui { panel: Panel | null; hand: Hand | null; edit: Edit | null; screen: Screen | null; legal: Legal | null; /** What the mouse is resting on: a building, `plot:3` or `land:2`. */ hover: string | null }
export interface Box { x: number; y: number; w: number; h: number }

let state: Ui = { panel: null, hand: null, edit: null, screen: null, legal: null, hover: null };
let user: ((x: number, y: number) => void) | null = null;
let finder: ((target: string) => Box | null) | null = null;
const listeners = new Set<() => void>();
const lookers = new Set<(target: string) => void>();
export const ui = {
  get: () => state,
  set(patch: Partial<typeof state>) { state = { ...state, ...patch }; listeners.forEach(f => f()); },
  /** Opening anything puts the tool in hand away. */
  open(panel: Panel | null) { ui.set({ panel, hand: null, edit: null }); },
  edit(edit: Edit | null) { ui.set({ panel: null, hand: null, edit }); },
  drop() { ui.set({ hand: null, panel: state.panel?.kind === 'tools' ? null : state.panel }); },
  /** Use the tool in hand at a point on the page. The scene does the work. */
  use(x: number, y: number) { user?.(x, y); },
  onUse(f: (x: number, y: number) => void) { user = f; return () => { if (user === f) user = null; }; },
  /** Ask the camera to show something: a building id, `field` or `land`. */
  look(target: string) { lookers.forEach(f => f(target)); },
  onLook(f: (target: string) => void) { lookers.add(f); return () => { lookers.delete(f); }; },
  /** Where something on the farm is on the page right now. The scene answers. */
  find: (target: string) => finder?.(target) ?? null,
  onFind(f: (target: string) => Box | null) { finder = f; return () => { if (finder === f) finder = null; }; },
  subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};
export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get, ui.get);
export const useGame = () => useSyncExternalStore(game.subscribe, () => game.state, () => null);
export const useLive = () => useSyncExternalStore(game.subscribe, () => game.live, () => false);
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
