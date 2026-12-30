import { ANIMALS, timeLeft } from '@/core/config';
import { animalReady, has, isRipe, jobDone, type GameState } from '@/core/engine';
import { GOALS } from './goals';
import { clock, type Hand, type Panel } from './ui';

/** What the guide says, and where it points. `at` is a thing on the farm, or a page selector starting with a dot. `drag` shows a hand going from a tool to the farm. */
export interface Hint { text: string; at?: string; drag?: { from: string; to: string } }
export const guideGoal = (s: GameState) => { const i = GOALS.findIndex(g => !g.done(s)); return i >= 0 && i < 8 ? i : null; };

/** The first few minutes, one small step at a time. Points at the very next thing to touch. */
export function hint(s: GameState, now: number, panel: Panel | null, hand: Hand | null): Hint | null {
  const step = guideGoal(s);
  if (step === null) return null;
  const tray = panel?.kind === 'tools' ? panel.target : null, busy = !!panel && !tray;
  const plot = (want: (i: number) => boolean) => { const i = s.plots.findIndex((_, n) => want(n)); return i < 0 ? undefined : `plot:${i}`; };
  /** Tap the thing, then drag the tool over it. */
  const work = (tool: string, target: string | undefined, right: boolean, tap: string, drag: string, use: string): Hint => {
    if (!target || busy) return { text: tap };
    if (hand) return hand.tool === tool ? { text: use, at: target } : { text: tap };
    return tray && right ? { text: drag, drag: { from: tool === 'seed' ? '.tool-wheat' : `.tool-${tool}`, to: target } } : { text: tap, at: target };
  };
  const trayPlot = tray?.startsWith('plot:') ? s.plots[Number(tray.slice(5))] : undefined, hens = s.pens.hen ?? [];
  switch (step) {
    case 0: return work('scythe', plot(i => isRipe(s.plots[i], now)), !!trayPlot, s.stats.harvest ? 'Lovely. Now cut the rest.' : 'Hi, I\u2019m Dottie! Your wheat is ripe. Tap it.', 'Hold the scythe and drag it over the wheat.', 'Sweep it across the crops.');
    case 1: return work('seed', plot(i => !s.plots[i]), trayPlot === null, 'Time to plant. Tap an empty plot.', 'Hold the wheat and drag it over the empty plots.', 'Drag it over each empty plot.');
    case 2: return panel?.kind === 'building' && panel.id === 'feedMill' ? { text: 'Make some hen feed.', at: has(s, { wheat: 2 }) ? '.make-chickenFeed' : undefined } : { text: 'The hens are hungry. Tap the Feed Mill.', at: busy || hand ? undefined : 'feedMill' };
    case 3: {
      const q = s.buildings.feedMill?.queue ?? [];
      if (q.some(j => jobDone(j, now))) return { text: 'The feed is ready. Tap the mill to collect it.', at: panel?.kind === 'building' ? '.collect' : busy || hand ? undefined : 'feedMill' };
      return { text: 'The mill is grinding. It won\u2019t be long.' };
    }
    case 4: return work('feed', s.inv[ANIMALS.hen.feed] ? 'hen' : undefined, tray === 'hen', 'Now tap the hens.', 'Hold the feed and drag it over each hen.', 'Hover over each hungry hen.');
    case 5: {
      if (hens.some(f => animalReady('hen', f, now))) return work('basket', 'hen', tray === 'hen', 'Eggs! Tap the hens.', 'Hold the basket and drag it over the eggs.', 'Drag it over each egg.');
      const left = Math.min(...hens.filter(f => f !== null).map(f => timeLeft(f!, ANIMALS.hen.seconds, now)));
      return { text: Number.isFinite(left) ? `Good job. Eggs in ${clock(left)}. Plant more while you wait.` : 'Feed the hens again for more eggs.' };
    }
    case 6: {
      const ready = s.orders.some(o => o.availableAt <= now && has(s, o.items));
      if (panel?.kind === 'orders') return ready ? { text: 'This one is ready. Send it off!', at: '.order.ready .btn.green' } : { text: 'Grow and collect what an order asks for.' };
      return { text: ready ? 'You can fill an order. Open the truck.' : 'See what the truck needs.', at: busy || hand || tray ? undefined : '.dock .main' };
    }
    default: return panel?.kind === 'farmhouse' ? { text: 'A better Farmhouse unlocks more.', at: '.upgrade:enabled' } : { text: 'Upgrade your Farmhouse. Tap it.', at: busy || hand || tray ? undefined : 'farmhouse' };
  }
}
