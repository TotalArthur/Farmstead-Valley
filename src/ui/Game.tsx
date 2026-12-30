'use client';
import { useEffect, useRef, useState } from 'react';
import { xpToNext } from '@/core/config';
import { builders, has } from '@/core/engine';
import { game, wantsTour } from '@/client/game';
import { currentGoal } from '@/client/goals';
import { play } from '@/client/sound';
import { asset, ui, useGame, useLive, useStatus, useUi, type Panel } from '@/client/ui';
import { Auth } from './Auth';
import { Icon, Sheet } from './Bits';
import { EditTray } from './EditTray';
import { LEGAL } from './Legal';
import { PanelView } from './Panels';
import { Tour } from './Tour';

export default function Game() {
  const stage = useRef<HTMLDivElement>(null);
  const s = useGame(), status = useStatus(), live = useLive(), { panel, seed, edit, screen, legal, tour } = useUi();
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const loaded = !!s;

  useEffect(() => { void game.start(); return game.onNotice(text => setToast({ id: Date.now(), text })); }, []);
  useEffect(() => {
    if (!loaded || !stage.current) return;
    const el = stage.current;
    let stop: (() => void) | undefined, dead = false;
    void Promise.all([import('@/game/start'), document.fonts.load('800 30px "Baloo 2 Variable"').catch(() => null)]).then(([m]) => { if (!dead) stop = m.startGame(el); });
    return () => { dead = true; stop?.(); };
  }, [loaded, live]); // the island behind the welcome screen makes way for the player's own
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const level = useRef(0);
  useEffect(() => {
    if (!s || !live) return;
    if (level.current && s.level > level.current) {
      const to = s.level;
      play('level');
      setTimeout(() => ui.open({ kind: 'level', level: to }), 700); // let the harvest or delivery land first
    }
    level.current = s.level;
  }, [s, live]);

  const account = game.backend?.account, front = !s || !account ? null : !live ? (screen ?? 'welcome') : screen ?? (game.unfinished ? 'finish' : null), quiet = !!front || tour !== null || !live;
  const fresh = !!s && !quiet && !panel && !edit && wantsTour(s);
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => (account?.info().kind === 'member' ? ui.open({ kind: 'tour' }) : ui.set({ tour: 0 })), 900); // let the farm draw first
    return () => clearTimeout(t);
  }, [fresh, account]);

  const goal = s && currentGoal(s);
  const go = (p: Panel) => { play('tap'); ui.open(p); };
  const ready = s ? s.orders.filter(o => o.availableAt <= game.now() && has(s, o.items)).length : 0;
  const goalPanel = (t: string): Panel | null => (t === 'field' || t === 'land' ? null : t === 'orders' ? { kind: 'orders' } : t === 'farmhouse' ? { kind: 'farmhouse' } : s?.buildings[t] ? { kind: 'building', id: t } : s?.pens[t] ? { kind: 'pen', id: t } : { kind: 'build' });

  return (
    <main className="app">
      <div className="stage" ref={stage} aria-label="Your farm" />
      {s ? <>
        {!front && live && <div className="hud">
          <div className="lvl" style={{ '--p': s.xp / xpToNext(s.level) } as React.CSSProperties} title={`${s.xp} of ${xpToNext(s.level)} XP`}><Icon id="xp" size={58} /><b>{s.level}</b><div className="xp"><i /><span>{Math.floor((s.xp / xpToNext(s.level)) * 100)}%</span></div></div>
          <div className="pill" aria-label="Coins"><Icon id="coin" size={34} /><b>{s.coins.toLocaleString('en-GB')}</b></div>
          <div className="pill" aria-label="Gems"><Icon id="gem" size={32} /><b>{s.gems.toLocaleString('en-GB')}</b></div>
          <div className="pill small" aria-label="Free builders"><Icon id="builder" size={32} /><b>{builders(s) - s.works.length}/{builders(s)}</b></div>
          <button className="cog" aria-label="Settings" onClick={() => go({ kind: 'settings' })}><i /><i /><i />{s.level > 1 && game.backend?.account?.info().kind === 'guest' && <em aria-label="Your farm is not saved to a login yet" />}</button>
        </div>}
        {goal && !quiet && !panel && !edit && <button className="goal" onClick={() => { const p = goalPanel(goal.target); if (p) go(p); else { play('tap'); ui.look(goal.target); } }}><Icon id={goal.target === 'field' ? 'wheat' : goal.target === 'farmhouse' ? 'farmhouse1' : goal.target} size={34} />{goal.text}</button>}
        {!front && live && !edit && panel?.kind !== 'seeds' && panel?.kind !== 'plot' && <nav className="dock">
          <button data-tour="build" onClick={() => go({ kind: 'build' })}><Icon id="build" size={56} /><span>Build</span></button>
          <button data-tour="storage" onClick={() => go({ kind: 'store', tab: 'silo' })}><Icon id="barnIcon" size={56} /><span>Storage</span></button>
          <button data-tour="edit" onClick={() => { play('tap'); ui.edit({ tool: 'move' }); }}><Icon id="spade" size={56} /><span>Edit</span></button>
          <button className="main" onClick={() => go({ kind: 'orders' })}><Icon id="orders" size={64} /><span>Orders</span>{ready > 0 && <em aria-label={`${ready} ready`}>{ready}</em>}</button>
        </nav>}
        {edit && <EditTray s={s} edit={edit} />}
        {tour !== null && !front && <Tour step={tour} />}
        {front && <Auth key={front} account={account!} screen={front} />}
        {panel && !front && <PanelView key={panel.kind + ('id' in panel ? panel.id : '')} s={s} panel={panel} seed={seed} />}
      </> : <div className="splash"><img src={asset('icons/farmhouse1.webp')} alt="" width={220} /><h1>Farmstead Valley</h1>
        {status === 'error' ? <><p>{game.error}</p><button className="btn green" onClick={() => void game.start()}>Try again</button></> : <p>Opening the gate</p>}</div>}
      {legal && <div className="top"><Sheet title={LEGAL[legal].title} onClose={() => ui.set({ legal: null })}><div className="legal">{LEGAL[legal].body}</div></Sheet></div>}
      {status === 'offline' && <p className="offline" role="status">No connection. Trying to get back to your farm.</p>}
      {toast && <p key={toast.id} className="toast" role="status">{toast.text}</p>}
    </main>
  );
}
