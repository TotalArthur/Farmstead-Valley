import { expect, it } from 'vitest';
import { act, newGame, type Action } from '@/core/engine';
import { guideGoal, hint } from '@/client/guide';
import type { Hand, Panel } from '@/client/ui';

const T0 = 1_800_000_000_000;

it('walks a new player round the whole loop, always pointing at the next thing', () => {
  let s = newGame(T0, 7), now = T0;
  const say = (panel: Panel | null = null, hand: Hand | null = null) => hint(s, now, panel, hand)!;
  const go = (a: Action, seconds = 0) => { now += seconds * 1000; s = act(s, a, now); };
  const tray = (target: string): Panel => ({ kind: 'tools', target }), held = (tool: Hand['tool'], id = ''): Hand => ({ tool, id, stuck: false });

  expect(say().at).toBe('plot:0');
  expect(say(tray('plot:0')).drag).toEqual({ from: '.tool-scythe', to: 'plot:0' });
  expect(say(tray('plot:0'), held('scythe')).at).toBe('plot:0');
  expect(say({ kind: 'settings' }).at).toBeUndefined(); // never points through a panel
  go({ type: 'harvest', plots: [0, 1, 2, 3] });

  expect(say().at).toBe('plot:0');
  expect(say(tray('plot:0')).drag).toEqual({ from: '.tool-wheat', to: 'plot:0' });
  go({ type: 'plant', crop: 'wheat', plots: [0, 1, 2] });

  expect(say().at).toBe('feedMill');
  expect(say({ kind: 'building', id: 'feedMill' }).at).toBe('.make-chickenFeed');
  go({ type: 'craft', recipe: 'chickenFeed' });
  expect(say().at).toBeUndefined();
  now += 30_000;
  expect(say().at).toBe('feedMill');
  go({ type: 'collect', building: 'feedMill' });

  expect(say().at).toBe('hen');
  expect(say(tray('hen')).drag).toEqual({ from: '.tool-feed', to: 'hen' });
  go({ type: 'feed', animal: 'hen' });
  expect(say().text).toContain('1m 30s');
  now += 90_000;
  expect(say(tray('hen')).drag).toEqual({ from: '.tool-basket', to: 'hen' });
  go({ type: 'gather', animal: 'hen' });

  expect(say().at).toBe('.dock .main');
  expect(say({ kind: 'orders' }).at).toBe('.order.ready .btn.green');
  go({ type: 'deliver', order: s.orders[0].id });
  expect(say().at).toBe('farmhouse');
  s = { ...s, coins: 1e5 };
  go({ type: 'build', target: 'farmhouse' });
  expect(guideGoal(s)).toBeNull();
});
