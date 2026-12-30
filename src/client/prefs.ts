import { useSyncExternalStore } from 'react';

/** How this player likes the game. Kept on this device only, never sent anywhere. */
export interface Prefs {
  sound: boolean;
  /** 0 to 100. */
  volume: number;
  /** Stops swaying, bobbing and sliding. Starts off as whatever the device asks for. */
  calm: boolean;
  /** Outlines round land that isn't yours yet. */
  borders: boolean;
  /** Progress when a mouse rests on something. */
  hover: boolean;
  /** Draws fewer pixels, for old phones and flat batteries. */
  saver: boolean;
}
const KEY = 'fv:settings', listeners = new Set<() => void>();
const asked = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fills gaps and ignores anything that makes no sense, so an old or damaged copy can't break the game. */
export function readPrefs(raw: unknown, start: Prefs): Prefs {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out = { ...start };
  for (const k of ['sound', 'calm', 'borders', 'hover', 'saver'] as const) if (typeof saved[k] === 'boolean') out[k] = saved[k];
  if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 100) out.volume = Math.round(saved.volume);
  return out;
}
function load(): Prefs {
  const start: Prefs = { sound: true, volume: 70, calm: asked(), borders: true, hover: true, saver: false };
  try {
    start.sound = localStorage.getItem('fv:muted') !== '1'; // from before there were proper settings
    return readPrefs(JSON.parse(localStorage.getItem(KEY) ?? 'null'), start);
  } catch { return start; } // storage blocked or damaged
}
let state = load();
const show = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm', state.calm); };
show();

export const prefs = {
  get: () => state,
  set(patch: Partial<Prefs>) {
    state = readPrefs({ ...state, ...patch }, state);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* lasts until the page closes */ }
    show();
    listeners.forEach(f => f());
  },
  subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
};
export const usePrefs = () => useSyncExternalStore(prefs.subscribe, prefs.get, prefs.get);
/** Screen pixels drawn for each page pixel. */
export const sharpness = () => Math.min(devicePixelRatio || 1, state.saver ? 1 : 2.5);
