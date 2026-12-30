import { useState } from 'react';
import {
  ANIMALS, BALANCE, BUILDINGS, CROPS, FARMHOUSE, ITEMS, MAX_FARMHOUSE, plotCost, RECIPES, sellPrice, storageCap, storageUpgrade, timeLeft, xpToNext,
} from '@/core/config';
import { animalCap, animalReady, builders, has, jobDone, plotsLeft, quote, stored, type GameState } from '@/core/engine';
import { canClaim, findSpot, landCost, onOwnLand, permits, sizeOf, WORLD } from '@/core/land';
import { ongoing, taskDone, taskProgress } from '@/core/tasks';
import { game } from '@/client/game';
import { look } from '@/client/looks';
import { play } from '@/client/sound';
import { asset, clock, ui, useNow, type BuildTab, type Panel } from '@/client/ui';
import { farmhouseUnlocks, levelUnlocks } from '@/client/unlocks';
import { act, Bar, Button, Coins, Gems, Icon, Needs, Reward, Rush, Sheet, Tabs, Unlocks } from './Bits';
import { Settings } from './Settings';

type P = { s: GameState };
const names = (ids: string[]) => ids.join(', ');

function Orders({ s }: P) {
  const now = useNow();
  return (
    <Sheet title="Truck orders" icon="orders" wide>
      <div className="orders">
        {s.orders.map((o, i) => {
          const wait = o.availableAt - now, ready = has(s, o.items);
          return (
            <article key={o.id} className={`order tilt${i % 3}${ready && wait <= 0 ? ' ready' : ''}`}>
              {wait > 0 ? <><p className="muted">Next order in</p><strong className="big">{clock(wait)}</strong><Rush ms={wait} kind="order" id={String(o.id)} /></> : <>
                <Needs s={s} bag={o.items} size={46} />
                <p className="reward"><Coins n={o.coins} /><span className="price"><Icon id="xp" size={24} />{o.xp}</span></p>
                <Button disabled={!ready} onClick={() => { if (act({ type: 'deliver', order: o.id })) ui.open(null); }}>Deliver</Button>
                <button className="link" onClick={() => act({ type: 'bin', order: o.id })}>Bin this order</button>
              </>}
            </article>
          );
        })}
      </div>
      <p className="muted">Bin an order you don&rsquo;t fancy and a new one turns up in {BALANCE.binCooldown / 60} minutes.</p>
    </Sheet>
  );
}

function BuildingPanel({ s, id }: P & { id: string }) {
  const now = useNow(), b = s.buildings[id];
  if (!b) return null;
  const current = b.queue.find(j => !jobDone(j, now)), done = b.queue.some(j => jobDone(j, now));
  const left = current ? timeLeft(current.startAt, RECIPES[current.recipe].seconds, now) : 0;
  return (
    <Sheet title={BUILDINGS[id].name}>
      <ol className="queue">
        {Array.from({ length: BALANCE.queue.max }, (_, i) => {
          const j = b.queue[i];
          if (j) return <li key={i} className={jobDone(j, now) ? 'done' : j === current ? 'now' : ''}><Icon id={j.recipe} size={48} /><span>{jobDone(j, now) ? 'Ready' : j === current ? 'Making' : 'Next'}</span></li>;
          if (i < b.slots) return <li key={i} className="free"><span>Free</span></li>;
          return <li key={i} className="locked">{i === b.slots ? <button onClick={() => act({ type: 'buySlot', building: id })}><span>Open slot</span><Gems n={BALANCE.queue.gems[i - BALANCE.queue.start]} /></button> : <span>Locked</span>}</li>;
        })}
      </ol>
      {current && <div className="row"><Bar left={left} total={RECIPES[current.recipe].seconds * 1000} /><Rush ms={left} kind="building" id={id} /></div>}
      {done && <Button name="collect" onClick={() => act({ type: 'collect', building: id })}>Collect</Button>}
      <ul className="list">
        {Object.entries(RECIPES).filter(([, r]) => r.building === id).map(([rid, r]) => {
          const open = s.level >= r.level;
          return (
            <li key={rid} className={open ? '' : 'dim'}>
              <Icon id={rid} size={58} />
              <div className="grow"><h3>{ITEMS[rid].name}{r.makes > 1 && ` x${r.makes}`}</h3>{open ? <Needs s={s} bag={r.needs} size={32} /> : <p className="muted">Unlocks at level {r.level}</p>}</div>
              {open && <div className="end"><span className="muted">{clock(r.seconds * 1000)}</span><Button disabled={!has(s, r.needs) || b.queue.length >= b.slots} name={`make-${rid}`} label={`Make ${ITEMS[rid].name}`} onClick={() => act({ type: 'craft', recipe: rid })}>Make</Button></div>}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

function Farmhouse({ s }: P) {
  const now = useNow(), q = quote(s, 'farmhouse'), w = s.works.find(x => x.target === 'farmhouse');
  const next = FARMHOUSE[s.farmhouse], lv = s.farmhouse + 1;
  return (
    <Sheet title="Farmhouse">
      <div className="hero"><FarmhouseArt level={s.farmhouse} />{next && <><span aria-hidden="true" className="to" /><FarmhouseArt level={lv} /></>}</div>
      {next ? <>
        <p className="levels">Level {s.farmhouse} <span aria-hidden="true" className="to" /> Level {lv}</p>
        {w ? <div className="row"><Bar left={timeLeft(w.startAt, w.seconds, now)} total={w.seconds * 1000} /><Rush ms={timeLeft(w.startAt, w.seconds, now)} kind="works" id="farmhouse" /></div>
          : <><Button name="upgrade" disabled={!!q.blocked || s.coins < q.coins} onClick={() => act({ type: 'build', target: 'farmhouse' })}>Upgrade <Coins n={q.coins} /></Button>
            <p className="center muted">{q.blocked ?? (s.coins < q.coins ? `You need ${(q.coins - s.coins).toLocaleString('en-GB')} more coins.` : `Takes ${clock(q.seconds * 1000)} and one builder.`)}</p></>}
        <h3>What level {lv} brings</h3><Unlocks list={farmhouseUnlocks(lv)} />
      </> : <p className="center">Level {s.farmhouse}. This is as grand as it gets.</p>}
    </Sheet>
  );
}
const FarmhouseArt = ({ level }: { level: number }) => <img src={asset(`icons/${look('farmhouse', level)}.webp`)} alt="" />;

/** Upgrades start at once. Something new needs a place to stand first. */
function startBuild(s: GameState, id: string) {
  if (id === 'farmhouse' || s.spots[id]) { act({ type: 'build', target: id }); return; }
  const spot = findSpot(s, sizeOf(id), { x: 16, z: 12 });
  if (spot) ui.edit({ tool: 'place', target: id, ...spot });
  else game.notice('No room. Clear some trees or claim more land.');
}

function Land({ s, parcel }: P & { parcel: number }) {
  const cost = landCost(s), left = permits(s), next = canClaim(s, parcel);
  const { parcel: size, columns } = WORLD, x0 = (parcel % columns) * size, z0 = Math.floor(parcel / columns) * size;
  const inside = (x: number, z: number) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
  const cells = Array.from({ length: size * size }, (_, i) => [x0 + (i % size), z0 + Math.floor(i / size)]).filter(([x, z]) => onOwnLand({ ...s, land: [parcel] }, x, z)).length;
  const wild = WORLD.scenery.filter(t => inside(t.x, t.z)).length;
  return ( // sits at the bottom, so the land it is about can still be seen
    <div className="tray" role="dialog" aria-label={WORLD.names[parcel]}>
      <div className="row"><Icon id="land" size={60} /><div className="grow"><h3>{WORLD.names[parcel]}</h3><p className="muted">{cells} squares to build on, {wild} trees and rocks</p></div><button className="close" aria-label="Close" onClick={() => { play('tap'); ui.open(null); }} /></div>
      {!next ? <p className="center muted">Claim the land next to your farm first, then work your way out here.</p>
        : left > 0 ? <div className="row"><p className="grow muted">{s.coins < cost ? `You need ${(cost - s.coins).toLocaleString('en-GB')} more coins.` : `Uses 1 of your ${left} permit${left > 1 ? 's' : ''}.`}</p><Button disabled={s.coins < cost} onClick={() => { if (act({ type: 'land', parcel })) ui.open(null); }}>Claim this land <Coins n={cost} /></Button></div>
          : <p className="center"><b>You earn a land permit at every level.</b> The next one comes at level {s.level + 1}.</p>}
    </div>
  );
}

const BUILD_TABS: Record<BuildTab, string> = { farm: 'Farm', land: 'Land', goods: 'Goods', animals: 'Animals', decor: 'Decor' };
function Build({ s, start = 'farm' }: P & { start?: BuildTab }) {
  const now = useNow(), [tab, setTab] = useState(start);
  const free = builders(s) - s.works.length;
  const row = (id: string, name: string, icon: string, note: string) => {
    const q = quote(s, id), w = s.works.find(x => x.target === id);
    const left = w ? timeLeft(w.startAt, w.seconds, now) : 0;
    return (
      <li key={id} className={q.blocked && !w ? 'dim' : ''}>
        <Icon id={icon} size={62} /><div className="grow"><h3>{name}</h3><p className="muted">{w ? 'Being built' : q.blocked ?? note}</p>{w && <Bar left={left} total={w.seconds * 1000} />}</div>
        <div className="end">{w ? <Rush ms={left} kind="works" id={id} /> : !q.blocked && <><span className="muted">{clock(q.seconds * 1000)}</span><Button label={`Build ${name}`} disabled={s.coins < q.coins || !free} onClick={() => startBuild(s, id)}><Coins n={q.coins} /></Button></>}</div>
      </li>
    );
  };
  /** Something with a button that leads off to another screen. */
  const link = (id: string, name: string, note: string, label: string, go: () => void, off = false) => (
    <li key={name} className={off ? 'dim' : ''}><Icon id={id} size={62} /><div className="grow"><h3>{name}</h3><p className="muted">{note}</p></div>{!off && <Button tone="blue" label={`${label} ${name.toLowerCase()}`} onClick={go}>{label}</Button>}</li>
  );
  const dig = plotsLeft(s), flags = permits(s);
  return (
    <Sheet title="Build" icon="build">
      <Tabs tabs={BUILD_TABS} at={tab} onPick={setTab} />
      {(tab === 'farm' || tab === 'goods' || tab === 'animals') && <p className="muted">{free ? `${free} of ${builders(s)} builder${builders(s) > 1 ? 's' : ''} free` : 'All your builders are busy'}</p>}
      <ul className="list" key={tab}>
        {tab === 'farm' && <>
          {row('farmhouse', `Farmhouse${s.farmhouse < MAX_FARMHOUSE ? ` level ${s.farmhouse + 1}` : ''}`, look('farmhouse', Math.min(MAX_FARMHOUSE, s.farmhouse + 1)), 'Unlocks plots, buildings and animals')}
          {row('silo', `Silo level ${s.silo + 1}`, look('silo', s.silo + 1), `Holds ${storageCap(s.silo + 1)} crops`)}
          {row('barn', `Barn level ${s.barn + 1}`, look('barn', s.barn + 1), `Holds ${storageCap(s.barn + 1)} goods`)}
        </>}
        {tab === 'land' && <>
          <li className={dig ? '' : 'dim'}><Icon id="plot" size={62} /><div className="grow"><h3>Farmland</h3><p className="muted">You have {s.plots.length} plots. {dig ? `Room for ${dig} more` : s.farmhouse < MAX_FARMHOUSE ? 'Upgrade the Farmhouse for more' : 'That is all of them'}</p></div>
            {dig > 0 && <Button label="Dig a plot" disabled={s.coins < plotCost(s.plots.length)} onClick={() => { ui.edit({ tool: 'plot' }); ui.look('field'); }}>Dig <Coins n={plotCost(s.plots.length)} /></Button>}</li>
          {link('land', 'More land', flags ? `${flags} permit${flags > 1 ? 's' : ''} to spend. Next one ${landCost(s) ? `costs ${landCost(s).toLocaleString('en-GB')} coins` : 'is free'}` : s.land.length === WORLD.names.length ? 'The whole island is yours' : `Next permit at level ${s.level + 1}`, 'Choose', () => { ui.open(null); ui.look('land'); }, !flags)}
        </>}
        {tab === 'goods' && Object.entries(BUILDINGS).map(([id, b]) => { const makes = `Makes ${names(Object.keys(RECIPES).filter(r => RECIPES[r].building === id).map(r => ITEMS[r].name.toLowerCase()))}`; return s.buildings[id] ? link(id, b.name, makes, 'Open', () => ui.open({ kind: 'building', id })) : row(id, b.name, id, makes); })}
        {tab === 'animals' && <>
          {Object.entries(ANIMALS).filter(([id]) => s.pens[id]).map(([id, a]) => <AnimalRow key={id} s={s} id={id} name={a.name} />)}
          {Object.entries(ANIMALS).filter(([id]) => !s.pens[id]).map(([id, a]) => row(id, a.pen, id, `Comes with a ${a.name.toLowerCase()} that makes ${ITEMS[a.makes].name.toLowerCase()}`))}
        </>}
        {tab === 'decor' && <>
          {link('flowers', 'Decorations', 'Flowers, trees, lanterns and more', 'Place', () => ui.edit({ tool: 'decor', item: 'flowers' }))}
          {link('plank', 'Paths', 'Boardwalk or stone, by the square', 'Lay', () => ui.edit({ tool: 'path', style: 'plank' }))}
        </>}
      </ul>
    </Sheet>
  );
}
function AnimalRow({ s, id, name }: P & { id: string; name: string }) {
  const n = s.pens[id].length, cap = animalCap(s, id), price = ANIMALS[id].price * n, top = n >= Math.max(...ANIMALS[id].caps);
  return (
    <li className={n >= cap ? 'dim' : ''}><Icon id={id} size={62} /><div className="grow"><h3>{name}</h3><p className="muted">{top ? 'The pen is full' : n >= cap ? 'Upgrade the Farmhouse for more room' : `You have ${n}, room for ${cap}`}</p></div>
      {n < cap && <Button label={`Buy a ${name.toLowerCase()}`} disabled={s.coins < price} onClick={() => act({ type: 'buyAnimal', animal: id })}><Coins n={price} /></Button>}</li>
  );
}

function Pen({ s, id }: P & { id: string }) {
  const now = useNow(), a = ANIMALS[id], pen = s.pens[id];
  if (!pen) return null;
  const hungry = pen.filter(f => f === null).length, ready = pen.filter(f => animalReady(id, f, now)).length;
  const left = Math.max(0, ...pen.map(f => (f === null ? 0 : timeLeft(f, a.seconds, now)))), feed = s.inv[a.feed] ?? 0;
  return (
    <Sheet title={a.pen} icon={id}>
      {left > 0 && <div className="row"><Bar left={left} total={a.seconds * 1000} label={`${ITEMS[a.makes].name} in ${clock(left)}`} /><Rush ms={left} kind="pen" id={id} /></div>}
      <ul className="list">
        <li><Icon id={a.feed} size={58} /><div className="grow"><h3>{ready ? `${ready} ready to collect` : hungry ? `${hungry} hungry` : 'Everyone is fed'}</h3><p className="muted">{feed ? `You have ${feed} ${ITEMS[a.feed].name.toLowerCase()}` : `Make ${ITEMS[a.feed].name.toLowerCase()} at the Feed Mill`}</p></div>
          {(ready > 0 || (hungry > 0 && feed > 0)) ? <Button onClick={() => { ui.look(id); ui.open({ kind: 'tools', target: id }); }}>{ready ? 'Collect' : 'Feed'}</Button> : hungry > 0 && <Button tone="blue" onClick={() => ui.open({ kind: 'building', id: 'feedMill' })}>Feed Mill</Button>}</li>
        <AnimalRow s={s} id={id} name={`Another ${a.name.toLowerCase()}`} />
      </ul>
    </Sheet>
  );
}

function Store({ s, tab }: P & { tab: 'silo' | 'barn' }) {
  const now = useNow(), [pick, setPick] = useState<string | null>(null), [n, setN] = useState(1);
  const items = Object.keys(ITEMS).filter(i => ITEMS[i].store === tab && s.inv[i]);
  const used = stored(s, tab), cap = storageCap(s[tab]), q = quote(s, tab), w = s.works.find(x => x.target === tab);
  const sel = pick && s.inv[pick] && ITEMS[pick].store === tab ? pick : null, count = sel ? Math.min(n, s.inv[sel]) : 0;
  return (
    <Sheet title="Storage" icon={look(tab, s[tab])}>
      <div className="tabs" role="tablist">{(['silo', 'barn'] as const).map(t => <button key={t} role="tab" aria-selected={t === tab} onClick={() => { setPick(null); ui.open({ kind: 'store', tab: t }); }}>{t === 'silo' ? 'Silo, crops' : 'Barn, goods'}</button>)}</div>
      <div className="bar"><i style={{ width: `${Math.min(100, (used / cap) * 100)}%` }} /><b>{used} / {cap}</b></div>
      {items.length ? <ul className="grid">{items.map(i => <li key={i}><button aria-pressed={sel === i} onClick={() => { setPick(i); setN(1); }}><Icon id={i} size={56} /><b>{s.inv[i]}</b><span>{ITEMS[i].name}</span></button></li>)}</ul>
        : <p className="center empty">{tab === 'silo' ? 'No crops yet. Harvest something and it lands here.' : 'No goods yet. Eggs, feed and baking are kept here.'}</p>}
      {sel && <div className="sell"><div className="step"><button aria-label="Fewer" onClick={() => setN(Math.max(1, count - 1))}>&minus;</button><output>{count}</output><button aria-label="More" onClick={() => setN(Math.min(s.inv[sel], count + 1))}>+</button><button className="all" onClick={() => setN(s.inv[sel])}>All</button></div>
        <Button onClick={() => { if (act({ type: 'sell', item: sel, count })) setN(1); }}>Sell <Coins n={sellPrice(sel) * count} /></Button></div>}
      {sel && <p className="muted">Truck orders pay about twice as much.</p>}
      <hr />
      {w ? <div className="row"><Bar left={timeLeft(w.startAt, w.seconds, now)} total={w.seconds * 1000} /><Rush ms={timeLeft(w.startAt, w.seconds, now)} kind="works" id={tab} /></div>
        : <div className="row"><p className="grow">{q.blocked ?? `Make room for ${BALANCE.storage.step} more (${clock(storageUpgrade(s[tab]).seconds * 1000)})`}</p>{!q.blocked && <Button tone="blue" disabled={s.coins < q.coins} onClick={() => act({ type: 'build', target: tab })}>Upgrade <Coins n={q.coins} /></Button>}</div>}
    </Sheet>
  );
}

function Plot({ s, index }: P & { index: number }) {
  const now = useNow(), p = s.plots[index];
  if (!p) return null;
  const left = timeLeft(p.startAt, CROPS[p.crop].seconds, now);
  return (
    <div className="tray" role="dialog" aria-label={ITEMS[p.crop].name}><div className="row">
      <Icon id={p.crop} size={60} /><div className="grow"><h3>{ITEMS[p.crop].name}</h3>{left ? <Bar left={left} total={CROPS[p.crop].seconds * 1000} /> : <p>Ripe and ready.</p>}</div><Rush ms={left} kind="plot" id={String(index)} />
      <button className="close" aria-label="Close" onClick={() => ui.open(null)} /></div></div>
  );
}

function LevelUp({ s, level }: P & { level: number }) {
  const news = levelUnlocks(level).filter(u => u.icon !== 'gem' && u.icon !== 'land'); // those two have a line of their own
  return (
    <Sheet title={`Level ${level}`} icon="xp">
      <p className="center">Lovely work. Here are <Gems n={BALANCE.gemsPerLevel} /> gems for the farm.</p>
      {news.length > 0 && <><p className="center"><b>New for you</b></p><Unlocks list={news} /></>}
      {permits(s) > 0 && <div className="permit"><Icon id="land" size={72} /><p><b>Land permit earned.</b> Tap a flag on the map to choose where your farm grows{landCost(s) ? '' : '. The first one is free'}.</p></div>}
      <Button onClick={() => { ui.open(null); if (permits(s) > 0) ui.look('land'); }}>{permits(s) > 0 ? 'Choose my land' : 'Back to the farm'}</Button>
    </Sheet>
  );
}

/** Opens from the star in the corner: how far along this level is, and what the next ones bring. */
function Progress({ s }: P) {
  const need = xpToNext(s.level), left = need - s.xp, later = [2, 3, 4].map(n => s.level + n);
  return (
    <Sheet title={`Level ${s.level}`} icon="xp">
      <div className="bar big"><i style={{ width: `${(s.xp / need) * 100}%` }} /><b>{s.xp.toLocaleString('en-GB')} / {need.toLocaleString('en-GB')} XP</b></div>
      <p className="center muted">{left.toLocaleString('en-GB')} more to go. You earn XP from crops, animals, buildings, truck orders and tasks.</p>
      <h3>Next, at level {s.level + 1}</h3>
      <Unlocks list={levelUnlocks(s.level + 1)} />
      <h3>After that</h3>
      <ul className="list">{later.map(n => <li key={n}><b className="lv">Level {n}<br /><span className="muted">{xpToNext(n - 1).toLocaleString('en-GB')} XP</span></b><span className="peek">{levelUnlocks(n).filter(u => u.icon !== 'gem').map(u => <img key={u.name} src={asset(`icons/${u.icon}.webp`)} width={40} height={40} alt={u.name} title={u.name} />)}</span></li>)}</ul>
    </Sheet>
  );
}

/** Where a task's Go button leads. */
function goTo(s: GameState, to: string) {
  if (to === 'field' || to === 'land') { ui.open(null); ui.look(to); return; }
  ui.open(to === 'orders' || to === 'farmhouse' ? { kind: to } : s.buildings[to] ? { kind: 'building', id: to } : s.pens[to] ? { kind: 'pen', id: to } : { kind: 'build', tab: to === 'plots' ? 'land' : ANIMALS[to] ? 'animals' : 'goods' });
}
function Tasks({ s }: P) {
  const list = ongoing(s);
  return (
    <Sheet title="Tasks" icon="tasks">
      {list.length ? <ul className="list tasks">{list.map(t => {
        const { have, need } = taskProgress(s, t), done = taskDone(s, t);
        return (
          <li key={t.id} className={done ? 'finished' : ''}><Icon id={t.icon} size={58} />
            <div className="grow"><h3>{t.text}</h3><div className="bar"><i style={{ width: `${(have / need) * 100}%` }} /><b>{done ? 'Done' : `${have} / ${need}`}</b></div><p>Reward <Reward {...t} /></p></div>
            {done ? <Button name="reward" label={`Collect the reward: ${t.text}`} onClick={() => { if (act({ type: 'reward', task: t.id })) play('coins'); }}>Collect</Button> : <Button tone="blue" label={`Go: ${t.text}`} onClick={() => goTo(s, t.go)}>Go</Button>}</li>
        );
      })}</ul> : <p className="center empty">All done for now. More tasks turn up as you level up.</p>}
    </Sheet>
  );
}

export function PanelView({ s, panel }: P & { panel: Panel }) {
  switch (panel.kind) {
    case 'orders': return <Orders s={s} />;
    case 'build': return <Build s={s} start={panel.tab} />;
    case 'farmhouse': return <Farmhouse s={s} />;
    case 'settings': return <Settings />;
    case 'tools': case 'wild': return null; // these pop up beside what was tapped
    case 'xp': return <Progress s={s} />;
    case 'tasks': return <Tasks s={s} />;
    case 'store': return <Store s={s} tab={panel.tab} />;
    case 'building': return <BuildingPanel s={s} id={panel.id} />;
    case 'pen': return <Pen s={s} id={panel.id} />;
    case 'plot': return <Plot s={s} index={panel.index} />;
    case 'level': return <LevelUp s={s} level={panel.level} />;
    case 'land': return <Land s={s} parcel={panel.parcel} />;
  }
}
