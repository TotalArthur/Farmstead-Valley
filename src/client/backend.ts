import { newGame, upgrade } from '@/core/engine';
import type { Player } from '@/core/player';
import { applyBatch, type Batch, type Reply, type Save } from '@/core/protocol';

/** A sign in problem, worded for the player. An empty message means they changed their mind. */
export class AccountError extends Error {}
/** The login they chose already has its own farm. `open` goes to it. */
export class FarmTaken extends Error { constructor(readonly open: () => Promise<void>) { super('taken'); } }
export interface Account {
  /** `none` means nobody has signed in or chosen to be a guest yet. */
  info(): { kind: 'none' | 'guest' | 'member'; email: string | null; unconfirmed: boolean };
  playAsGuest(): Promise<void>;
  /** Google and register keep the farm if a guest is playing. */
  google(): Promise<void>;
  register(email: string, password: string, name: string): Promise<Player>;
  /** Log in, sign out and remove change which farm is open, so while one is open call them through `game.leave`. */
  logIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  remove(): Promise<void>;
  nameFree(name: string): Promise<boolean>;
  /** Picks a farmer name if there isn't one, and records agreement to the current terms. */
  finish(name?: string): Promise<Player>;
  resendEmail(): Promise<void>;
  emailConfirmed(): Promise<boolean>;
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
