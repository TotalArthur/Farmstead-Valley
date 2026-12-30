import { useEffect, useRef, type ReactNode } from 'react';
import { ITEMS, gemCost, type Bag } from '@/core/config';
import type { Action, GameState } from '@/core/engine';
import { game } from '@/client/game';
import { play } from '@/client/sound';
import { asset, clock, ui } from '@/client/ui';
import type { Unlock } from '@/client/unlocks';

export const Icon = ({ id, size = 40 }: { id: string; size?: number }) =>
  <img src={asset(`icons/${id}.webp`)} width={size} height={size} alt="" draggable={false} />;
export const Coins = ({ n, short }: { n: number; short?: boolean }) =>
  <span className={short ? 'price short' : 'price'}><Icon id="coin" size={24} />{n === 0 ? 'Free' : n.toLocaleString('en-GB')}</span>;
export const Gems = ({ n }: { n: number }) => <span className="price"><Icon id="gem" size={22} />{n}</span>;

export function Button({ children, onClick, tone = 'green', disabled, label, name }: { /** Lets the guide find it. */ name?: string; children: ReactNode; onClick: () => void; tone?: 'green' | 'blue' | 'pink' | 'plain'; disabled?: boolean; label?: string }) {
  return <button className={`btn ${tone}${name ? ` ${name}` : ''}`} disabled={disabled} aria-label={label} onClick={() => { play('tap'); onClick(); }}>{children}</button>;
}
export const act = (a: Action) => game.dispatch(a);

export function Rush({ ms, kind, id }: { ms: number; kind: 'plot' | 'building' | 'works' | 'pen' | 'order'; id: string }) {
  return ms > 0 ? <Button tone="pink" label={`Finish now for ${gemCost(ms)} gems`} onClick={() => act({ type: 'rush', kind, id })}>Finish now <Gems n={gemCost(ms)} /></Button> : null;
}
export const Bar = ({ left, total, label }: { left: number; total: number; label?: string }) =>
  <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - left / total) * 100)}>
    <i style={{ width: `${(1 - left / total) * 100}%` }} /><b>{label ?? clock(left)}</b>
  </div>;

/** What something needs against what the player has. */
export const Needs = ({ s, bag, size = 40 }: { s: GameState; bag: Bag; size?: number }) => (
  <ul className="needs">{Object.entries(bag).map(([id, n]) => {
    const have = s.inv[id] ?? 0;
    return <li key={id} className={have >= n ? 'ok' : 'short'} title={ITEMS[id].name}><Icon id={id} size={size} /><b>{have}/{n}</b><span className="sr">{ITEMS[id].name}</span></li>;
  })}</ul>
);

/** New things as pictures with a name under each. */
export const Unlocks = ({ list }: { list: Unlock[] }) => <ul className="grid">{list.map(u => <li key={u.name}><div className="cell"><Icon id={u.icon} size={60} /><span>{u.name}</span></div></li>)}</ul>;
/** What you get for something. Leaves out whatever is nothing. */
export const Reward = ({ coins = 0, xp = 0, gems = 0 }: { coins?: number; xp?: number; gems?: number }) => (
  <span className="gets">{coins > 0 && <Coins n={coins} />}{xp > 0 && <span className="price"><Icon id="xp" size={24} />{xp}<span className="sr"> XP</span></span>}{gems > 0 && <Gems n={gems} />}</span>
);

/** Tabs across the top of a panel. */
export function Tabs<T extends string>({ tabs, at, onPick }: { tabs: Record<T, string>; at: T; onPick: (tab: T) => void }) {
  return <div className="tabs" role="tablist">{(Object.entries(tabs) as [T, string][]).map(([id, name]) => <button key={id} role="tab" aria-selected={id === at} onClick={() => { play('tap'); onPick(id); }}>{name}</button>)}</div>;
}

export function Sheet({ title, icon, children, wide, full, onClose = () => ui.open(null) }: { title: string; icon?: string; children: ReactNode; wide?: boolean; /** Fills the screen, for long reads. */ full?: boolean; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const last = document.activeElement as HTMLElement | null;
    (ref.current?.querySelector<HTMLElement>('.full .body') ?? ref.current)?.focus(); // so the arrow keys scroll a long read
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current === [...document.querySelectorAll('[role=dialog]')].at(-1)) close.current(); }; // only the one on top
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); last?.focus?.(); };
  }, []);
  return (
    <div className={full ? 'veil full' : 'veil'} onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={wide ? 'sheet wide' : 'sheet'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header>{icon && <Icon id={icon} size={52} />}<h2>{title}</h2><button className="close" aria-label="Close" onClick={() => { play('tap'); onClose(); }} /></header>
        <div className="body" tabIndex={full ? -1 : undefined}>{children}</div>
      </div>
    </div>
  );
}
