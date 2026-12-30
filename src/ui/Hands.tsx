import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ANIMALS, CROPS, ITEMS } from '@/core/config';
import { animalReady, isRipe, type GameState } from '@/core/engine';
import { game } from '@/client/game';
import { hint } from '@/client/guide';
import { finger, pickUp } from '@/client/hand';
import { prefs } from '@/client/prefs';
import { play } from '@/client/sound';
import { CLEARS } from '@/client/looks';
import { SCENERY, WORLD } from '@/core/land';
import { asset, clock, ui, useNow, type Box, type Hand, type Panel } from '@/client/ui';
import { act, Coins, Icon } from './Bits';

const still = () => prefs.get().calm;
/** Runs every frame, for things that follow the farm as it moves. */
function useFrame(work: () => void) {
  const latest = useRef(work);
  latest.current = work;
  useLayoutEffect(() => {
    let id = 0;
    const loop = () => { latest.current(); id = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(id);
  }, []);
}

const iconOf = (h: Omit<Hand, 'stuck'>) => (h.tool === 'seed' ? h.id : h.tool === 'feed' ? ANIMALS[h.id].feed : h.tool);

function Tool({ hand, name, note, off, onOff }: { hand: Omit<Hand, 'stuck'>; name: string; note?: ReactNode; off?: boolean; onOff?: () => void }) {
  return (
    <button className={`tool tool-${hand.tool === 'seed' ? hand.id : hand.tool}${off ? ' off' : ''}`} aria-label={name} onContextMenu={e => e.preventDefault()}
      onPointerDown={e => { if (!off) pickUp(e, hand); }} onClick={e => { if (off) { play('tap'); onOff?.(); } else if (!e.detail) ui.set({ hand: { ...hand, stuck: true }, panel: null }); }}>
      <Icon id={iconOf(hand)} size={58} /><b>{name}</b>{note}
    </button>
  );
}

/** Keeps a small menu beside something on the farm, and closes it with Escape. */
function useBeside(target: string) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const el = box.current, b = ui.find(target);
    if (!el || !b) return;
    const w = el.offsetWidth, h = el.offsetHeight, above = b.y - h - 18, y = above > 74 ? above : Math.min(b.y + b.h + 18, innerHeight - h - 8);
    el.style.transform = `translate(${Math.round(Math.min(Math.max(b.x + b.w / 2 - w / 2, 8), innerWidth - w - 8))}px, ${Math.round(y)}px)`;
    el.classList.toggle('under', y !== above);
  });
  useEffect(() => {
    const el = box.current!, key = (e: KeyboardEvent) => { if (e.key === 'Escape') ui.open(null); };
    // The menu can go away mid-touch, so the farm would never hear that finger lift and would take the next tap for a pinch. Keep it from hearing it land.
    const mine = (e: TouchEvent) => e.stopPropagation();
    addEventListener('keydown', key); el.addEventListener('touchstart', mine, { passive: true });
    return () => { removeEventListener('keydown', key); el.removeEventListener('touchstart', mine); };
  }, []);
  return box;
}

/** What can be done with a wild tree, bush or rock. */
export function Wild({ s, target }: { s: GameState; target: string }) {
  const box = useBeside(target), n = Number(target.slice(8)), d = SCENERY[WORLD.scenery[n].s], short = s.coins < d.coins;
  return (
    <div className="tools wild" ref={box} role="dialog" aria-label={d.name}>
      <p><b>{d.name}</b><span className="price"><Icon id="xp" size={22} />+{d.xp}</span></p>
      <button className={`tool${short ? ' off' : ''}`} onClick={() => { play('tap'); if (short) game.notice(`You need ${d.coins - s.coins} more coins.`); else if (act({ type: 'clear', scenery: n })) ui.open(null); }}>
        <Icon id={d.tool} size={58} /><b>{CLEARS[d.tool]}</b><Coins n={d.coins} short={short} />
      </button>
    </div>
  );
}

/** The tray that pops up beside whatever was tapped. What it offers is settled when it opens, so it holds still during a drag. */
export function Tools({ s, target, held }: { s: GameState; target: string; held: boolean }) {
  const box = useBeside(target);
  const [offer] = useState(() => {
    const now = game.now(), pen = s.pens[target];
    if (pen) return { basket: pen.some(f => animalReady(target, f, now)), feed: pen.includes(null) };
    return isRipe(s.plots[Number(target.slice(5))], now) ? { scythe: true } : { seeds: true };
  });
  const a = ANIMALS[target], feed = a ? s.inv[a.feed] ?? 0 : 0;
  return (
    <div className={held ? 'tools held' : 'tools'} ref={box} role="dialog" aria-label="Tools">
      {'scythe' in offer && <Tool hand={{ tool: 'scythe', id: '' }} name="Scythe" />}
      {'seeds' in offer && Object.entries(CROPS).map(([id, c]) => {
        const open = s.level >= c.level;
        return <Tool key={id} hand={{ tool: 'seed', id }} name={ITEMS[id].name} off={!open || s.coins < c.seedCost} note={open ? <><small>{clock(c.seconds * 1000)}</small><Coins n={c.seedCost} short={s.coins < c.seedCost} /></> : <small>Level {c.level}</small>}
          onOff={() => game.notice(open ? 'You need more coins.' : `${ITEMS[id].name} unlocks at level ${c.level}.`)} />;
      })}
      {'basket' in offer && offer.basket && <Tool hand={{ tool: 'basket', id: target }} name="Basket" />}
      {'feed' in offer && offer.feed && <Tool hand={{ tool: 'feed', id: target }} name={feed ? `${feed} feed` : 'Make feed'} off={!feed} onOff={() => ui.open({ kind: 'building', id: 'feedMill' })} />}
      {a && <button className="tool" onClick={() => { play('tap'); ui.open({ kind: 'pen', id: target }); }}><Icon id={target} size={58} /><b>{a.pen}</b></button>}
    </div>
  );
}

const USE = { scythe: 'Drag the scythe over ripe crops', seed: 'Drag over empty plots to plant', feed: 'Drag the feed over hungry animals', basket: 'Drag the basket over what is ready' };

/** The thing being carried, right under the finger. */
export function Held({ hand }: { hand: Hand }) {
  const box = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null);
  useFrame(() => { if (box.current) box.current.style.transform = `translate(${finger.x}px, ${finger.y}px)`; });
  useEffect(() => game.onAction(a => { // a little swing each time it does something
    if (!['harvest', 'plant', 'feed', 'gather'].includes(a.type) || still()) return;
    img.current?.animate([{ rotate: '0deg' }, { rotate: hand.tool === 'scythe' ? '-38deg' : '14deg', scale: 1.12 }, { rotate: '0deg' }], { duration: 170, easing: 'ease-out' });
  }), [hand.tool]);
  useEffect(() => {
    if (!hand.stuck) return;
    const move = (e: PointerEvent) => { finger.x = e.clientX; finger.y = e.clientY; }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') ui.drop(); };
    addEventListener('pointermove', move); addEventListener('pointerdown', move); addEventListener('keydown', key);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerdown', move); removeEventListener('keydown', key); };
  }, [hand.stuck]);
  return <>
    <div className="held-item" ref={box}><img ref={img} src={asset(`icons/${iconOf(hand)}.webp`)} width={84} height={84} alt="" /></div>
    {hand.stuck && <div className="using" role="status"><Icon id={iconOf(hand)} size={40} /><span>{USE[hand.tool]}</span><button className="close" aria-label="Put it away" onClick={() => { play('tap'); ui.drop(); }} /></div>}
  </>;
}

const find = (at: string): Box | null => {
  if (at[0] !== '.') return ui.find(at);
  const r = document.querySelector(at)?.getBoundingClientRect();
  return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
};
const mid = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Dottie the hen, who points at the next thing to do. Nothing is dimmed or blocked, so players can always wander off. */
export function Guide({ s, panel, hand }: { s: GameState; panel: Panel | null; hand: Hand | null }) {
  const now = useNow(), h = hint(s, now, panel, hand), arrow = useRef<HTMLDivElement>(null), ghost = useRef<HTMLDivElement>(null), shown = useRef('');
  useFrame(() => {
    const t = performance.now(), put = (el: HTMLElement | null, x: number, y: number, opacity: number, turn = 0) => { if (el) { el.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg)`; el.style.opacity = String(opacity); } };
    const from = h?.drag && find(h.drag.from), to = h?.drag && find(h.drag.to), at = h?.at ? find(h.at) : null;
    if (from && to) { // the hand picks the tool up, carries it over, and lets go
      const k = still() ? 0 : (t % 2000) / 2000, go = Math.min(1, Math.max(0, (k - 0.15) / 0.6)), ease = go * go * (3 - 2 * go), a = mid(from), b = mid(to);
      put(ghost.current, a.x + (b.x - a.x) * ease, a.y + (b.y - a.y) * ease, k < 0.08 ? k / 0.08 : k > 0.88 ? (1 - k) / 0.12 : 1);
    } else put(ghost.current, 0, 0, 0);
    if (at) {
      const c = mid(at), up = at.y < 120, bob = still() ? 0 : Math.abs(Math.sin(t / 230)) * 14;
      put(arrow.current, c.x, up ? at.y + at.h + 8 + bob : at.y - 4 - bob, 1, up ? 180 : 0);
      const key = h!.at!;
      if (key !== shown.current && key[0] !== '.' && !hand) { // bring each new step into view
        shown.current = key;
        if (c.x < 50 || c.x > innerWidth - 50 || c.y < 190 || c.y > innerHeight - 130) ui.look(key);
      }
    } else put(arrow.current, 0, 0, 0);
  });
  if (!h) return null;
  const tool = h.drag?.from.slice(6);
  return <>
    {(!panel || panel.kind === 'tools') && <div className="guide" role="status"><Icon id="hen" size={62} /><p>{h.text}</p></div>}
    <div className="pointer" ref={arrow} aria-hidden="true"><svg width="54" height="62" viewBox="0 0 54 62"><path d="M17 4h20a4 4 0 0 1 4 4v22h7a4 4 0 0 1 3 7L30 58a4 4 0 0 1-6 0L3 37a4 4 0 0 1 3-7h7V8a4 4 0 0 1 4-4z" /></svg></div>
    <div className="ghost" ref={ghost} aria-hidden="true">{tool && <Icon id={tool === 'feed' ? ANIMALS.hen.feed : tool} size={70} />}
      <svg width="46" height="54" viewBox="0 0 46 54"><path d="M16 5a4.500 4.500 0 0 1 9 0v16l12 3c4 1 6 4 5 8l-2 12c-1 5-4 8-9 8H20c-4 0-6-1-8-4L3 34c-3-4 2-8 6-5l7 6z" /></svg></div>
  </>;
}
