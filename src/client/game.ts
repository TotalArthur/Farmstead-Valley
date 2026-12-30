import { act, newGame, RuleError, settle, type Action, type GameState } from '@/core/engine';
import { LEGAL_VERSION, type Player } from '@/core/player';
import { MAX_BATCH } from '@/core/protocol';
import { AccountError, openBackend, type Backend } from './backend';

const TOURED = 'fv:toured';
export const rememberTour = () => { try { localStorage.setItem(TOURED, '1'); } catch { /* it may show again */ } };
const forgetTour = () => { try { localStorage.removeItem(TOURED); } catch { /* storage blocked */ } };
/** A brand new farm that hasn't been shown round yet. */
export const wantsTour = (s: GameState) => { try { return s.level === 1 && !s.stats.harvest && !localStorage.getItem(TOURED); } catch { return false; } };

type Listener = () => void;
const clientId = Math.random().toString(36).slice(2);

/**
 * Holds the farm for this tab. Actions are predicted at once with the shared engine, sent in batches,
 * then replaced by whatever the backend says is true.
 */
class GameClient {
  state: GameState | null = null;
  backend: Backend | null = null;
  player: Player | null = null;
  /** False on the welcome screen, where the farm is only for show. */
  live = false;
  offline = false;
  error: string | null = null;
  private confirmed: GameState | null = null;
  private seq = 0;
  private pending: Action[] = [];
  private offset = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private sending = false;
  private listeners = new Set<Listener>();
  private notices = new Set<(message: string) => void>();
  private actions = new Set<(a: Action, before: GameState, after: GameState) => void>();

  now = () => Date.now() + this.offset;
  subscribe = (f: Listener) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  onNotice = (f: (message: string) => void) => { this.notices.add(f); return () => { this.notices.delete(f); }; };
  onAction = (f: (a: Action, before: GameState, after: GameState) => void) => { this.actions.add(f); return () => { this.actions.delete(f); }; };
  notice(message: string) { this.notices.forEach(f => f(message)); }
  /** Something outside the farm changed, such as the login. */
  changed() { this.state = this.state && { ...this.state }; this.emit(); }
  private emit() { this.listeners.forEach(f => f()); }

  private started = false;
  async start() {
    if (this.started) return;
    this.started = true;
    try {
      this.backend ??= await openBackend();
      if (this.backend.account?.info().kind === 'none') { this.state = newGame(Date.now(), 7); this.emit(); } else await this.enter();
      document.addEventListener('visibilitychange', () => { if (!document.hidden && this.live && this.backend?.online) void this.refresh().catch(() => this.lost()); });
      setInterval(() => this.tick(), 1000);
    } catch (e) {
      console.error(e);
      this.started = false;
      this.error = 'We could not reach your farm. Check your connection and try again.';
      this.emit();
    }
  }
  /** Open the farm of whoever is signed in. */
  async enter() { await this.refresh(); this.emit(); }
  /** An account still needs a farmer name, or hasn't agreed to the latest terms. */
  get unfinished() { return this.live && this.backend?.account?.info().kind === 'member' && this.player?.legal !== LEGAL_VERSION; }
  setPlayer(player: Player) { this.player = player; this.changed(); }
  private async refresh() {
    if (this.closed || this.sending || this.pending.length) return;
    const r = await this.backend!.load();
    if (this.sending || this.pending.length) return; // the player acted while we were asking
    if (r.player !== undefined) this.player = r.player;
    this.accept(r.state, r.seq, r.now);
  }
  private accept(state: GameState, seq: number, now: number) {
    this.live = true; // only a real farm gets here
    this.confirmed = state;
    this.seq = seq;
    // Ignores travel time, so our clock runs a touch behind the server and never ahead of it.
    if (this.backend!.online) this.offset = now - Date.now();
    this.offline = false;
    this.error = null;
    let s = state;
    for (const a of this.pending) try { s = act(s, a, this.now()); } catch { /* the backend will say why */ }
    this.state = settle(s, this.now());
    this.emit();
  }
  /** Lets finished building work show up without the player touching anything. */
  private tick() {
    if (!this.state) return;
    const s = settle(this.state, this.now());
    if (s !== this.state) { this.state = s; this.emit(); }
  }

  /** Returns true if the rules allowed it. Shows the reason if not. */
  dispatch(a: Action): boolean {
    if (!this.state || !this.live || this.closed) return false;
    if (this.offline) { this.notice('No connection. Trying to get back to your farm.'); return false; }
    const before = this.state;
    try {
      this.state = act(before, a, this.now());
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      this.notice(e.message);
      return false;
    }
    this.pending.push(a);
    this.actions.forEach(f => f(a, before, this.state!));
    this.emit();
    this.schedule(this.backend!.online ? 350 : 0);
    return true;
  }
  private schedule(ms: number) { this.timer ??= setTimeout(() => { this.timer = null; void this.flush(); }, ms); }
  private async flush() {
    if (this.sending || !this.pending.length) return;
    this.sending = true;
    const actions = this.pending.slice(0, MAX_BATCH);
    try {
      const r = await this.backend!.send({ client: clientId, firstSeq: this.seq + 1, actions });
      this.pending = this.pending.slice(actions.length);
      this.accept(r.state, r.seq, r.now);
      r.rejected.forEach(m => this.notice(m));
      this.sending = false;
      if (this.pending.length) this.schedule(0);
    } catch (e) {
      console.warn('sync failed, retrying', e);
      this.sending = false;
      this.lost();
    }
  }
  private lost() {
    this.offline = true;
    this.emit();
    setTimeout(() => { if (this.pending.length) void this.flush(); else void this.refresh().catch(() => this.lost()); }, 4000);
  }
  private closed = false;
  /** Finish saving this farm, stop play, then sign in or out and start again. */
  async leave(go: () => Promise<void>) {
    const until = Date.now() + 10_000;
    while (this.sending || this.pending.length) {
      if (this.offline || Date.now() > until) throw new AccountError('No connection, so your last moves are not saved yet. Try again in a moment.');
      if (this.sending) await new Promise(f => setTimeout(f, 50)); else await this.flush();
    }
    this.closed = true;
    try { await go(); } catch (e) { this.closed = false; throw e; }
    forgetTour();
    location.reload();
  }
  resetLocal() { this.backend?.reset?.(); forgetTour(); location.reload(); }
}

export const game = new GameClient();
