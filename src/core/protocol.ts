import type { Player } from './player';
import { act, RuleError, type Action, type GameState } from './engine';

/** What the client sends. `seq` numbers each action so a retried batch is never applied twice. */
export interface Batch { client: string; firstSeq: number; actions: Action[] }
export interface Save { state: GameState; seq: number; client: string }
export interface Reply { state: GameState; seq: number; now: number; rejected: string[]; /** Sent when a farm is loaded. Null until an account is finished. */ player?: Player | null }
export const MAX_BATCH = 50;

/** Run a batch against the stored save. Used inside the Cloud Function transaction. */
export function applyBatch(save: Save, batch: Batch, now: number): Reply {
  let { state, seq } = save;
  const rejected: string[] = [];
  // Another tab or device has played since. Its save wins, and this one is told to refresh.
  const stale = batch.firstSeq > seq + 1 || (batch.client !== save.client && batch.firstSeq !== seq + 1);
  if (stale) return { state, seq, now, rejected: ['Your farm was open somewhere else, so it was refreshed.'] };
  batch.actions.forEach((a, i) => {
    const n = batch.firstSeq + i;
    if (n <= seq) return;
    seq = n;
    try {
      state = act(state, a, now);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      rejected.push(e.message);
    }
  });
  return { state, seq, now, rejected };
}
