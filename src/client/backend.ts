import { newGame, upgrade } from '@/core/engine';
import { applyBatch, type Batch, type Reply, type Save } from '@/core/protocol';

/** A sign in problem, worded for the player. An empty message means they changed their mind. */
export class AccountError extends Error {}
/** The login they chose already has its own farm. `open` goes to it. */
export class FarmTaken extends Error { constructor(readonly open: () => Promise<void>) { super('taken'); } }
export interface Account {
  info(): { guest: boolean; email: string | null; unconfirmed: boolean };
  /** These two attach a login to the guest farm being played, which keeps its place. */
  saveWithGoogle(): Promise<void>;
  saveWithEmail(email: string, password: string): Promise<void>;
  /** These change which farm is open, so call them through `game.leave`. */
  openWithEmail(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  remove(): Promise<void>;
  resetPassword(email: string): Promise<void>;
}
export interface Backend {
  /** Missing when saves live in the browser. */
  readonly account?: Account;
  readonly online: boolean;
  load(): Promise<Reply>;
  send(batch: Batch): Promise<Reply>;
  reset?(): void;
}

const KEY = 'farmstead-valley:v1';

/** Saves in this browser. Used until Firebase keys are set, so it trusts the device clock. */
export class LocalBackend implements Backend {
  readonly online = false;
  private save: Save;
  constructor() {
    let save: Save | null = null;
    try { save = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* storage blocked or corrupt */ }
    if (save) try { save = { ...save, state: upgrade(save.state) }; } catch { save = null; }
    this.save = save ?? { state: newGame(Date.now(), (Math.random() * 2 ** 32) >>> 0), seq: 0, client: '' };
  }
  private store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* play on without saving */ } }
  async load(): Promise<Reply> { return { state: this.save.state, seq: this.save.seq, now: Date.now(), rejected: [] }; }
  async send(batch: Batch): Promise<Reply> {
    const reply = applyBatch(this.save, batch, Date.now());
    this.save = { state: reply.state, seq: reply.seq, client: batch.client };
    this.store();
    return reply;
  }
  reset() { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } }
}

const env = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export async function openBackend(): Promise<Backend> {
  if (!env.apiKey || !env.projectId) return new LocalBackend();
  const { openFirebase } = await import('./firebase');
  return openFirebase(env);
}
