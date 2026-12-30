import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newGame } from '@/core/engine';
import { applyBatch, type Batch, type Save } from '@/core/protocol';
import { LEGAL_VERSION, nameProblem, passwordChecks } from '@/core/player';
import { AccountError, type Account, type Backend } from '@/client/backend';

const NOW = 1_800_000_000_000;
let save: Save, down = false;
let kind: 'none' | 'guest' | 'member' = 'guest', player: { name: string; legal: string } | null = null;
const load = vi.fn(async () => ({ state: save.state, seq: save.seq, now: Date.now(), rejected: [], player }));
const backend: Backend = {
  account: { info: () => ({ kind, email: null, unconfirmed: false }) } as Account,
  online: true,
  load,
  send: async (batch: Batch) => {
    if (down) throw new Error('offline');
    const r = applyBatch(save, batch, Date.now());
    save = { state: r.state, seq: r.seq, client: batch.client };
    return r;
  },
};
vi.mock('@/client/backend', async original => ({ ...await original<object>(), openBackend: async () => backend }));

const reload = vi.fn();
const open = async () => {
  vi.resetModules();
  const { game } = await import('@/client/game');
  await game.start();
  return game;
};
const ripe = () => save.state.plots.findIndex(p => p?.crop);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('document', { addEventListener: () => {}, hidden: false });
  vi.stubGlobal('location', { reload });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  reload.mockClear();
  down = false; kind = 'guest'; player = null;
  load.mockClear();
  save = { state: newGame(NOW - 86_400_000, 7), seq: 0, client: '' };
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('changing farm saves the last moves first, then starts again', async () => {
  const game = await open();
  expect(game.dispatch({ type: 'harvest', plots: [ripe()] })).toBe(true);
  let seqWhenLeaving = -1;
  await game.leave(async () => { seqWhenLeaving = save.seq; });
  expect(seqWhenLeaving).toBe(1);
  expect(reload).toHaveBeenCalledOnce();
  expect(game.dispatch({ type: 'harvest', plots: [ripe()] })).toBe(false); // the old farm takes no more moves
});

test('with no connection it stays put rather than lose moves', async () => {
  const game = await open();
  down = true;
  game.dispatch({ type: 'harvest', plots: [ripe()] });
  const go = vi.fn(async () => {});
  await expect(game.leave(go)).rejects.toThrow('not saved yet');
  expect(go).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

test('a failed sign in leaves the farm playable', async () => {
  const game = await open();
  await expect(game.leave(async () => { throw new AccountError('no'); })).rejects.toThrow('no');
  expect(reload).not.toHaveBeenCalled();
  expect(game.dispatch({ type: 'harvest', plots: [ripe()] })).toBe(true);
});

test('nobody signed in sees the welcome screen, and no farm is made for them', async () => {
  kind = 'none';
  const game = await open();
  expect(game.live).toBe(false);
  expect(load).not.toHaveBeenCalled();
  expect(game.dispatch({ type: 'harvest', plots: [0] })).toBe(false); // the farm behind it is only for show
  kind = 'guest';
  await game.enter();
  expect(game.live).toBe(true);
  expect(game.dispatch({ type: 'harvest', plots: [ripe()] })).toBe(true);
});

test('an account needs a farmer name and the latest terms, an older guest is asked to sign up instead', async () => {
  expect((await open()).unfinished).toBe(false);
  kind = 'member';
  expect((await open()).unfinished).toBe(true);
  player = { name: 'sunny', legal: '2020-01-01' };
  expect((await open()).unfinished).toBe(true);
  player = { name: 'sunny', legal: LEGAL_VERSION };
  expect((await open()).unfinished).toBe(false);
});

test('farmer names and passwords follow the rules', () => {
  for (const ok of ['sunny', 'Sunny_Acres', 'abc', 'a234567890123456']) expect(nameProblem(ok), ok).toBeNull();
  for (const bad of ['', 'ab', 'a2345678901234567', 'two words', 'caf\u00e9', 'a/b', '../x', 'AWDLabs', 'admin']) expect(nameProblem(bad), bad).not.toBeNull();
  expect(passwordChecks('Farmhouse1').every(c => c.ok)).toBe(true);
  expect(passwordChecks('farmhouse').filter(c => c.ok)).toHaveLength(1);
});
