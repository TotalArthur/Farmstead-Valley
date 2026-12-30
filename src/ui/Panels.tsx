import { AccountSettings } from './Account';
import { TourOffer } from './Tour';
import { useState } from 'react';
import {
  ANIMALS, BALANCE, BUILDINGS, CROPS, FARMHOUSE, ITEMS, MAX_FARMHOUSE, RECIPES, sellPrice, storageCap, storageUpgrade, timeLeft,
} from '@/core/config';
import { animalCap, animalReady, builders, has, jobDone, quote, stored, type GameState } from '@/core/engine';
import { canClaim, findSpot, landCost, onOwnLand, permits, sizeOf, WORLD } from '@/core/land';
import { game } from '@/client/game';
import { isMuted, setMuted } from '@/client/sound';
import { asset, clock, ui, useNow, VERSION, type Panel } from '@/client/ui';
import { act, Bar, Button, Coins, Gems, Icon, Needs, Rush, Sheet } from './Bits';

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
      {done && <Button onClick={() => act({ type: 'collect', building: id })}>Collect</Button>}
      <ul className="list">
        {Object.entries(RECIPES).filter(([, r]) => r.building === id).map(([rid, r]) => {
          const open = s.level >= r.level;
          return (
            <li key={rid} className={open ? '' : 'dim'}>
              <Icon id={rid} size={58} />
              <div className="grow"><h3>{ITEMS[rid].name}{r.makes > 1 && ` x${r.makes}`}</h3>{open ? <Needs s={s} bag={r.needs} size={32} /> : <p className="muted">Unlocks at level {r.level}</p>}</div>
              {open && <div className="end"><span className="muted">{clock(r.seconds * 1000)}</span><Button disabled={!has(s, r.needs) || b.queue.length >= b.slots} label={`Make ${ITEMS[rid].name}`} onClick={() => act({ type: 'craft', recipe: rid })}>Make</Button></div>}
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
  const unlocks = next ? [
    ...Object.values(BUILDINGS).filter(b => b.farmhouse === lv).map(b => b.name), ...Object.values(ANIMALS).filter(a => a.farmhouse === lv).map(a => a.pen),
    next.plots > s.plots.length && `${next.plots - s.plots.length} plots`, next.builders > builders(s) && 'another builder',
    ...Object.values(ANIMALS).filter(a => a.farmhouse < lv && a.caps[lv - 1] > a.caps[lv - 2]).map(a => `room for ${a.caps[lv - 1]} ${a.name.toLowerCase()}s`),
    `silo and barn up to level ${lv * BALANCE.storage.maxPerFarmhouse}`,
  ].filter(Boolean) as string[] : [];
  return (
    <Sheet title="Farmhouse">
      <div className="hero"><FarmhouseArt level={Math.min(MAX_FARMHOUSE, w ? lv : s.farmhouse)} /></div>
      {next ? <>
        <p className="levels">Level {s.farmhouse} <span aria-hidden="true" className="to" /> Level {lv}</p>
        <p className="center"><b>Unlocks:</b> {names(unlocks)}.</p>
        {w ? <div className="row"><Bar left={timeLeft(w.startAt, w.seconds, now)} total={w.seconds * 1000} /><Rush ms={timeLeft(w.startAt, w.seconds, now)} kind="works" id="farmhouse" /></div>
          : <><Button disabled={!!q.blocked || s.coins < q.coins} onClick={() => act({ type: 'build', target: 'farmhouse' })}>Upgrade <Coins n={q.coins} /></Button>
            <p className="center muted">{q.blocked ?? (s.coins < q.coins ? `You need ${(q.coins - s.coins).toLocaleString('en-GB')} more coins.` : `Takes ${clock(q.seconds * 1000)} and one builder.`)}</p></>}
      </> : <p className="center">Level {s.farmhouse}. This is as grand as it gets.</p>}
    </Sheet>
  );
}
const FarmhouseArt = ({ level }: { level: number }) => <img src={asset(`icons/farmhouse${level < 4 ? 1 : level < 8 ? 2 : 3}.webp`)} alt="" height={170} />;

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
  return (
    <Sheet title={WORLD.names[parcel]} icon="land">
      <p className="center">{cells} squares to build on, with {wild} trees and rocks to keep or clear.</p>
      {!next ? <p className="center muted">Claim the land next to your farm first, then work your way out here.</p>
        : left > 0 ? <><Button disabled={s.coins < cost} onClick={() => { if (act({ type: 'land', parcel })) ui.open(null); }}>Claim this land <Coins n={cost} /></Button>
          <p className="center muted">{s.coins < cost ? `You need ${(cost - s.coins).toLocaleString('en-GB')} more coins.` : `Uses 1 of your ${left} permit${left > 1 ? 's' : ''}.`}</p></>
          : <p className="center"><b>You earn a land permit at every level.</b><br />The next one comes at level {s.level + 1}.</p>}
    </Sheet>
  );
}

function Build({ s }: P) {
  const now = useNow();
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
  return (
    <Sheet title="Build" icon="build">
      <p className="muted">{free ? `${free} of ${builders(s)} builder${builders(s) > 1 ? 's' : ''} free` : 'All your builders are busy'}</p>
      <ul className="list">
        {row('farmhouse', `Farmhouse${s.farmhouse < MAX_FARMHOUSE ? ` level ${s.farmhouse + 1}` : ''}`, 'farmhouse1', 'Unlocks plots, buildings and animals')}
        {Object.entries(BUILDINGS).filter(([id]) => !s.buildings[id]).map(([id, b]) => row(id, b.name, id, `Makes ${names(Object.keys(RECIPES).filter(r => RECIPES[r].building === id).map(r => ITEMS[r].name.toLowerCase()))}`))}
        {Object.entries(ANIMALS).filter(([id]) => !s.pens[id]).map(([id, a]) => row(id, a.pen, id, `Comes with a ${a.name.toLowerCase()} that makes ${ITEMS[a.makes].name.toLowerCase()}`))}
        {Object.entries(ANIMALS).filter(([id]) => s.pens[id]).map(([id, a]) => <AnimalRow key={id} s={s} id={id} name={a.name} />)}
        {row('silo', `Silo level ${s.silo + 1}`, 'siloIcon', `Holds ${storageCap(s.silo + 1)} crops`)}
        {row('barn', `Barn level ${s.barn + 1}`, 'barnIcon', `Holds ${storageCap(s.barn + 1)} goods`)}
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
      {ready > 0 && <Button onClick={() => act({ type: 'gather', animal: id })}>Collect {ready} <Icon id={a.makes} size={28} /></Button>}
      <ul className="list">
        <li><Icon id={a.feed} size={58} /><div className="grow"><h3>{hungry ? `${hungry} hungry` : 'Everyone is fed'}</h3><p className="muted">{feed ? `You have ${feed} ${ITEMS[a.feed].name.toLowerCase()}` : `Make ${ITEMS[a.feed].name.toLowerCase()} at the Feed Mill`}</p></div>
          {hungry > 0 && (feed ? <Button onClick={() => act({ type: 'feed', animal: id })}>Feed</Button> : <Button tone="blue" onClick={() => ui.open({ kind: 'building', id: 'feedMill' })}>Feed Mill</Button>)}</li>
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
    <Sheet title="Storage" icon={`${tab}Icon`}>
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
      <Icon id={p.crop} size={60} /><div className="grow"><h3>{ITEMS[p.crop].name}</h3>{left ? <Bar left={left} total={CROPS[p.crop].seconds * 1000} /> : <p>Ripe. Drag across it to harvest.</p>}</div><Rush ms={left} kind="plot" id={String(index)} />
      <button className="close" aria-label="Close" onClick={() => ui.open(null)} /></div></div>
  );
}

function Seeds({ s, seed, index }: P & { seed: string | null; index?: number }) {
  return (
    <div className="tray" role="dialog" aria-label="Seeds">
      <p className="hint">{seed ? `Drag across empty plots to plant ${ITEMS[seed].name.toLowerCase()}.` : 'What shall we plant?'}<button className="close" aria-label="Close" onClick={() => ui.open(null)} /></p>
      <ul className="seeds">{Object.entries(CROPS).map(([id, c]) => {
        const open = s.level >= c.level;
        return <li key={id}><button disabled={!open} aria-pressed={seed === id} onClick={() => {
          ui.set({ seed: id, panel: { kind: 'seeds' } });
          if (index !== undefined && !s.plots[index]) act({ type: 'plant', crop: id, plots: [index] });
        }}><Icon id={id} size={52} /><b>{ITEMS[id].name}</b>{open ? <><small>{clock(c.seconds * 1000)}</small><Coins n={c.seedCost} /></> : <small>Level {c.level}</small>}</button></li>;
      })}</ul>
    </div>
  );
}

function LevelUp({ s, level }: P & { level: number }) {
  const news = [...Object.keys(CROPS).filter(c => CROPS[c].level === level), ...Object.keys(RECIPES).filter(r => RECIPES[r].level === level)];
  return (
    <Sheet title={`Level ${level}`} icon="xp">
      <p className="center">Lovely work. Here are <Gems n={BALANCE.gemsPerLevel} /> gems for the farm.</p>
      {news.length > 0 && <><p className="center"><b>New for you</b></p><ul className="grid">{news.map(i => <li key={i}><div className="cell"><Icon id={i} size={64} /><span>{ITEMS[i].name}</span></div></li>)}</ul></>}
      {permits(s) > 0 && <div className="permit"><Icon id="land" size={72} /><p><b>Land permit earned.</b> Tap a flag on the map to choose where your farm grows{landCost(s) ? '' : '. The first one is free'}.</p></div>}
      <Button onClick={() => { ui.open(null); if (permits(s) > 0) ui.look('land'); }}>{permits(s) > 0 ? 'Choose my land' : 'Back to the farm'}</Button>
      {level >= 3 && game.backend?.account?.info().kind === 'guest' && <Button tone="blue" onClick={() => ui.set({ panel: null, screen: 'register' })}>Save my farm</Button>}
    </Sheet>
  );
}

function Settings() {
  const [muted, set] = useState(isMuted()), [sure, setSure] = useState(false);
  return (
    <Sheet title="Settings">
      <Button tone="blue" onClick={() => { setMuted(!muted); set(!muted); }}>{muted ? 'Turn sound on' : 'Turn sound off'}</Button>
      {game.backend?.account ? <AccountSettings /> : <p className="muted">Your farm is saved in this browser only. Clearing site data will remove it.</p>}
      <Button tone="plain" onClick={() => ui.set({ panel: null, tour: 0 })}>Show me around</Button>
      {game.backend?.reset && (sure ? <div className="row"><p className="grow">This wipes the whole farm for good.</p><Button tone="pink" onClick={() => game.resetLocal()}>Wipe it</Button><Button tone="plain" onClick={() => setSure(false)}>Keep it</Button></div>
        : <Button tone="plain" onClick={() => setSure(true)}>Start a new farm</Button>)}
      <div className="row links"><button className="link" onClick={() => ui.set({ legal: 'terms' })}>Terms of Use</button><button className="link" onClick={() => ui.set({ legal: 'privacy' })}>Privacy Policy</button></div>
      <p className="muted">Farmstead Valley by AWD Labs<br />Version {VERSION} (alpha)</p>
    </Sheet>
  );
}

export function PanelView({ s, panel, seed }: P & { panel: Panel; seed: string | null }) {
  switch (panel.kind) {
    case 'orders': return <Orders s={s} />;
    case 'build': return <Build s={s} />;
    case 'farmhouse': return <Farmhouse s={s} />;
    case 'settings': return <Settings />;
    case 'tour': return <TourOffer />;
    case 'store': return <Store s={s} tab={panel.tab} />;
    case 'building': return <BuildingPanel s={s} id={panel.id} />;
    case 'pen': return <Pen s={s} id={panel.id} />;
    case 'plot': return <Plot s={s} index={panel.index} />;
    case 'seeds': return <Seeds s={s} seed={seed} index={panel.index} />;
    case 'level': return <LevelUp s={s} level={panel.level} />;
    case 'land': return <Land s={s} parcel={panel.parcel} />;
  }
}
