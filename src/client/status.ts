import { ANIMALS, BUILDINGS, CROPS, ITEMS, RECIPES, storageCap, timeLeft } from '@/core/config';
import { animalReady, has, jobDone, quote, stored, type GameState } from '@/core/engine';
import { canClaim, landCost, permits, SCENERY, WORLD } from '@/core/land';
import { CLEARS } from './looks';
import { clock } from './ui';

/** What to say about something on the farm. `done` runs from 0 to 1 and draws a bar with `label` on it. */
export interface Status { title: string; note?: string; done?: number; label?: string }
const during = (startAt: number, seconds: number, now: number) => { const left = timeLeft(startAt, seconds, now); return { done: 1 - left / (seconds * 1000), label: clock(left) }; };
const titles: Record<string, string> = { farmhouse: 'Farmhouse', silo: 'Silo', barn: 'Barn', orders: 'Truck orders' };

/** How something is getting on, for the label that shows when a mouse rests on it. */
export function status(s: GameState, key: string, now: number): Status | null {
  const [kind, no] = key.split(':');
  if (kind === 'plot') {
    const p = s.plots[Number(no)];
    if (p === undefined) return null;
    if (!p) return { title: 'Empty plot', note: 'Tap to plant something' };
    const left = timeLeft(p.startAt, CROPS[p.crop].seconds, now);
    return { title: ITEMS[p.crop].name, ...(left ? during(p.startAt, CROPS[p.crop].seconds, now) : { done: 1, label: 'Ripe' }) };
  }
  if (kind === 'scenery') {
    const t = WORLD.scenery[Number(no)];
    return t && !s.cleared.includes(Number(no)) ? { title: SCENERY[t.s].name, note: `${CLEARS[SCENERY[t.s].tool]} for ${SCENERY[t.s].coins} coins` } : null;
  }
  if (kind === 'land') {
    const n = Number(no), name = WORLD.names[n];
    if (name === undefined || s.land.includes(n)) return null;
    if (!canClaim(s, n)) return { title: name, note: 'Claim the land next to it first' };
    const cost = landCost(s);
    return { title: name, note: permits(s) > 0 ? (cost ? `${cost.toLocaleString('en-GB')} coins to claim` : 'Free to claim') : `Next land permit at level ${s.level + 1}` };
  }
  if (!Object.hasOwn(s.spots, key)) return null;
  const w = s.works.find(x => x.target === key), title = titles[key] ?? BUILDINGS[key]?.name ?? ANIMALS[key]?.pen;
  if (!title) return null;
  if (w) return { title, note: s.buildings[key] || s.pens[key] || titles[key] ? 'Being upgraded' : 'Being built', ...during(w.startAt, w.seconds, now) };
  if (key === 'farmhouse') { const q = quote(s, key); return { title: `Farmhouse, level ${s.farmhouse}`, note: q.blocked ?? `Next level costs ${q.coins.toLocaleString('en-GB')} coins` }; }
  if (key === 'silo' || key === 'barn') { const used = stored(s, key), cap = storageCap(s[key]); return { title: `${title}, level ${s[key]}`, done: Math.min(1, used / cap), label: used >= cap ? `Full, ${used} / ${cap}` : `${used} / ${cap}` }; }
  if (key === 'orders') { const here = s.orders.filter(o => o.availableAt <= now), n = here.filter(o => has(s, o.items)).length; return { title, note: n ? `${n} ready to send` : `${here.length} waiting` }; }
  if (s.buildings[key]) {
    const q = s.buildings[key].queue, ready = q.filter(j => jobDone(j, now)).length, job = q.find(j => !jobDone(j, now));
    if (!q.length) return { title, note: 'Nothing being made' };
    const note = ready ? `${ready} ready to collect` : undefined;
    return job ? { title: `${title}: ${ITEMS[job.recipe].name.toLowerCase()}`, note, ...during(job.startAt, RECIPES[job.recipe].seconds, now) } : { title, done: 1, label: `${ready} ready` };
  }
  const pen = s.pens[key], a = ANIMALS[key];
  if (!pen) return null;
  const ready = pen.filter(f => animalReady(key, f, now)).length, hungry = pen.filter(f => f === null).length, busy = pen.filter((f): f is number => f !== null && !animalReady(key, f, now));
  const note = [ready && `${ready} ready`, hungry && `${hungry} hungry`].filter(Boolean).join(', ') || undefined;
  return busy.length ? { title: `${title}: ${ITEMS[a.makes].name.toLowerCase()}`, note, ...during(Math.min(...busy), a.seconds, now) } : { title, note };
}
