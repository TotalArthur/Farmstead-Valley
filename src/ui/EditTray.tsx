import { ANIMALS, BALANCE, BUILDINGS, plotCost } from '@/core/config';
import { canPlace, plotsLeft, quote, type GameState } from '@/core/engine';
import { DECOR, SCENERY, sizeOf, WORLD } from '@/core/land';
import { canTurn, CLEARS } from '@/client/looks';
import { play } from '@/client/sound';
import { ui, type Edit } from '@/client/ui';
import { act, Button, Coins, Icon } from './Bits';

const TOOLS: [Edit['tool'], string, string, Edit][] = [
  ['move', 'Move', 'move', { tool: 'move' }],
  ['path', 'Paths', 'plank', { tool: 'path', style: 'plank' }],
  ['decor', 'Decorate', 'flowers', { tool: 'decor', item: 'flowers' }],
  ['remove', 'Remove', 'axe', { tool: 'remove' }],
];
const PATHS = { plank: 'Boardwalk', stone: 'Stone' };

function Choices({ list, chosen, onPick }: { list: { id: string; name: string; coins: number }[]; chosen: string; onPick: (id: string) => void }) {
  return <div className="options">{list.map(o => <button key={o.id} aria-pressed={o.id === chosen} onClick={() => { play('tap'); onPick(o.id); }}><Icon id={o.id} size={48} />{o.name}<Coins n={o.coins} /></button>)}</div>;
}

function Placing({ s, edit }: { s: GameState; edit: Extract<Edit, { tool: 'place' }> }) {
  const { target, x, z } = edit, name = BUILDINGS[target]?.name ?? ANIMALS[target].pen, fits = canPlace(s, sizeOf(target), x, z);
  return (
    <div className="tray" role="dialog" aria-label={`Place the ${name}`}>
      <p className="hint">{fits ? `Drag the ${name} where you want it.` : 'It does not fit there. Try somewhere clear and level.'}</p>
      <div className="row"><Button tone="plain" onClick={() => ui.edit(null)}>Cancel</Button><span className="grow" />
        <Button disabled={!fits} onClick={() => { if (act({ type: 'build', target, x, z })) ui.edit(null); }}>Build here <Coins n={quote(s, target).coins} /></Button></div>
    </div>
  );
}

function Removing({ s, id }: { s: GameState; id: string }) {
  const [kind, no] = id.split(':'), n = Number(no);
  const wild = kind === 'scenery' && !s.cleared.includes(n) ? WORLD.scenery[n].s : null, item = kind === 'decor' ? s.decor.find(d => d.id === n)?.item : null;
  const done = () => ui.set({ edit: { tool: 'remove' } });
  if (wild) return <div className="row removing"><Icon id={wild} size={48} /><b className="grow">{SCENERY[wild].name}</b><Button tone="pink" onClick={() => { if (act({ type: 'clear', scenery: n })) done(); }}>{CLEARS[SCENERY[wild].tool]} <Coins n={SCENERY[wild].coins} /></Button></div>;
  if (item) return <div className="row removing"><Icon id={item} size={48} /><b className="grow">{DECOR[item].name}</b><Button tone="pink" onClick={() => { if (act({ type: 'store', id: n })) done(); }}>Sell for <Coins n={Math.floor(DECOR[item].coins * BALANCE.decorRefund)} /></Button></div>;
  return null;
}

const NAMES: Record<string, string> = { farmhouse: 'Farmhouse', silo: 'Silo', barn: 'Barn', orders: 'Order board' };
/** Whatever was last picked up, with a button to turn it. */
function Moving({ s, id }: { s: GameState; id: string }) {
  const item = s.decor.find(d => `decor:${d.id}` === id)?.item, plot = id.startsWith('plot:');
  if (!item && !plot && !s.spots[id]) return null;
  const icon = item ?? (plot ? 'plot' : id === 'silo' || id === 'barn' ? `${id}Icon` : id === 'farmhouse' ? `farmhouse${s.farmhouse}` : id);
  return <div className="row removing"><Icon id={icon} size={48} /><p className="grow"><b>{item ? DECOR[item].name : plot ? 'Plot' : NAMES[id] ?? BUILDINGS[id]?.name ?? ANIMALS[id].pen}</b><br />Drag it to move it.</p>
    {canTurn(id, item) && <Button tone="blue" name="turn" onClick={() => act({ type: 'turn', key: id })}>Rotate</Button>}</div>;
}

export function EditTray({ s, edit }: { s: GameState; edit: Edit }) {
  if (edit.tool === 'place') return <Placing s={s} edit={edit} />;
  if (edit.tool === 'plot') {
    const left = plotsLeft(s), cost = plotCost(s.plots.length);
    return (
      <div className="tray" role="dialog" aria-label="Dig new plots">
        <p className="hint">Tap a square to dig a plot there. Lit squares join your field.</p>
        <div className="row"><Icon id="plot" size={48} /><p className="grow"><b>{left} more to dig</b><br /><span className={s.coins < cost ? 'short' : ''}>Next one <Coins n={cost} /></span></p><Button onClick={() => ui.edit(null)}>Done</Button></div>
      </div>
    );
  }
  const hint = {
    move: 'Drag any building, plot or decoration to move it. Tap one to rotate it.', path: 'Drag to lay a path. It costs coins per square.',
    decor: 'Tap an empty square to place it.', remove: 'Tap a tree, rock or decoration, or drag along a path.',
  }[edit.tool];
  return (
    <div className="tray" role="dialog" aria-label="Edit your farm">
      {edit.tool === 'remove' && edit.key ? <Removing s={s} id={edit.key} /> : edit.tool === 'move' && edit.key ? <Moving s={s} id={edit.key} /> : <p className="hint">{hint}</p>}
      {edit.tool === 'path' && <Choices list={Object.entries(PATHS).map(([id, name]) => ({ id, name, coins: BALANCE.paths[id as keyof typeof PATHS] }))} chosen={edit.style} onPick={style => ui.set({ edit: { tool: 'path', style } })} />}
      {edit.tool === 'decor' && <Choices list={Object.entries(DECOR).map(([id, d]) => ({ id, ...d }))} chosen={edit.item} onPick={item => ui.set({ edit: { tool: 'decor', item } })} />}
      <div className="kit">
        {TOOLS.map(([tool, name, icon, start]) => <button key={tool} aria-pressed={edit.tool === tool} onClick={() => { play('tap'); ui.set({ edit: start }); }}><Icon id={icon} size={34} />{name}</button>)}
        <Button onClick={() => ui.edit(null)}>Done</Button>
      </div>
    </div>
  );
}
