'use client';
import { useEffect, useRef, useState } from 'react';
import { ANIMALS, xpToNext } from '@/core/config';
import { builders, has } from '@/core/engine';
import { game } from '@/client/game';
import { currentGoal, isTutorial } from '@/client/goals';
import { usePrefs } from '@/client/prefs';
import { play } from '@/client/sound';
import { asset, ui, useGame, useLive, useStatus, useUi, type Panel } from '@/client/ui';
import { Auth } from './Auth';
import { Icon, Sheet } from './Bits';
import { EditTray } from './EditTray';
import { Guide, Held, Tools } from './Hands';
import { Hover } from './Hover';
import { LEGAL } from './Legal';
import { PanelView } from './Panels';

export default function Game() {
  const stage = useRef<HTMLDivElement>(null);
  const s = useGame(), status = useStatus(), live = useLive(), { panel, hand, edit, screen, legal, hover } = useUi(), { hover: hovers } = usePrefs();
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
      const show = () => { if (ui.get().hand) setTimeout(show, 300); else ui.open({ kind: 'level', level: to }); }; // never knock a tool out of someone's hand
      setTimeout(show, 700); // let the harvest or delivery land first
    }
    level.current = s.level;
  }, [s, live]);

  const account = game.backend?.account, guest = account?.info().kind === 'guest';
  const front = !s || !account ? null : !live ? (screen ?? 'welcome') : screen ?? (guest ? 'register' : game.unfinished ? 'finish' : null), quiet = !!front || !live;
  const goal = s && currentGoal(s);
  const go = (p: Panel) => { play('tap'); ui.open(p); };
  const ready = s ? s.orders.filter(o => o.availableAt <= game.now() && has(s, o.items)).length : 0;
  const goalPanel = (t: string): Panel | null => (t === 'field' || t === 'land' ? null : t === 'orders' ? { kind: 'orders' } : t === 'farmhouse' ? { kind: 'farmhouse' } : s?.buildings[t] ? { kind: 'building', id: t } : s?.pens[t] ? { kind: 'pen', id: t } : { kind: 'build', tab: t === 'plots' ? 'land' : ANIMALS[t] ? 'animals' : 'goods' });

  return (
    <main className="app">
      <div className="stage" ref={stage} aria-label="Your farm" />
      {s ? <>
        {!front && live && <div className="hud">
          <div className="lvl" style={{ '--p': s.xp / xpToNext(s.level) } as React.CSSProperties} title={`${s.xp} of ${xpToNext(s.level)} XP`}><Icon id="xp" size={58} /><b>{s.level}</b><div className="xp"><i /><span>{Math.floor((s.xp / xpToNext(s.level)) * 100)}%</span></div></div>
          <div className="pill" aria-label="Coins"><Icon id="coin" size={34} /><b>{s.coins.toLocaleString('en-GB')}</b></div>
          <div className="pill" aria-label="Gems"><Icon id="gem" size={32} /><b>{s.gems.toLocaleString('en-GB')}</b></div>
          <div className="pill small" aria-label="Free builders"><Icon id="builder" size={32} /><b>{builders(s) - s.works.length}/{builders(s)}</b></div>
          <button className="cog" aria-label="Settings" onClick={() => go({ kind: 'settings' })}><i /><i /><i /></button>
        </div>}
        {goal && !isTutorial(goal) && !quiet && !panel && !edit && !hand && <button className="goal" onClick={() => { const p = goalPanel(goal.target); if (p) go(p); else { play('tap'); ui.look(goal.target); } }}><Icon id={goal.target === 'field' ? 'wheat' : goal.target === 'farmhouse' ? 'farmhouse4' : goal.target === 'plots' ? 'plot' : goal.target} size={34} />{goal.text}</button>}
        {!front && live && !edit && !hand?.stuck && panel?.kind !== 'plot' && panel?.kind !== 'land' && <nav className="dock">
          <button onClick={() => go({ kind: 'build' })}><Icon id="build" size={56} /><span>Build</span></button>
          <button onClick={() => go({ kind: 'store', tab: 'silo' })}><Icon id="barnIcon" size={56} /><span>Storage</span></button>
          <button onClick={() => { play('tap'); ui.edit({ tool: 'move' }); }}><Icon id="spade" size={56} /><span>Edit</span></button>
          <button className="main" onClick={() => go({ kind: 'orders' })}><Icon id="orders" size={64} /><span>Orders</span>{ready > 0 && <em aria-label={`${ready} ready`}>{ready}</em>}</button>
        </nav>}
        {edit && <EditTray s={s} edit={edit} />}
        {!quiet && !edit && isTutorial(goal) && <Guide s={s} panel={panel} hand={hand} />}
        {!quiet && panel?.kind === 'tools' && <Tools key={panel.target} s={s} target={panel.target} held={!!hand} />}
        {!quiet && hovers && hover && !hand && !edit && (!panel || (panel.kind === 'land' && hover !== `land:${panel.parcel}`)) && <Hover s={s} target={hover} />}
        {!quiet && hand && <Held hand={hand} />}
        {front && <Auth key={front} account={account!} screen={front} />}
        {panel && !front && <PanelView key={panel.kind + ('id' in panel ? panel.id : '')} s={s} panel={panel} />}
      </> : <div className="splash"><img src={asset('icons/farmhouse4.webp')} alt="" width={220} /><h1>Farmstead Valley</h1>
        {status === 'error' ? <><p>{game.error}</p><button className="btn green" onClick={() => void game.start()}>Try again</button></> : <p>Opening the gate</p>}</div>}
      {legal && <div className="top"><Sheet full title={LEGAL[legal].title} onClose={() => ui.set({ legal: null })}><div className="legal">{LEGAL[legal].body}</div></Sheet></div>}
      {status === 'offline' && <p className="offline" role="status">No connection. Trying to get back to your farm.</p>}
      {toast && <p key={toast.id} className="toast" role="status">{toast.text}</p>}
    </main>
  );
}
