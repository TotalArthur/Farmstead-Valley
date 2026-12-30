import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newGame } from '@/core/engine';
import { applyBatch, type Batch, type Save } from '@/core/protocol';
import { AccountError, type Backend } from '@/client/backend';

const NOW = 1_800_000_000_000;
let save: Save, down = false;
const backend: Backend = {
  online: true,
  load: async () => ({ state: save.state, seq: save.seq, now: Date.now(), rejected: [] }),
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
  down = false;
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
