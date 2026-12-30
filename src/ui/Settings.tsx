import { useEffect, useState } from 'react';
import { game } from '@/client/game';
import { prefs, usePrefs, type Prefs } from '@/client/prefs';
import { play } from '@/client/sound';
import { ui, VERSION } from '@/client/ui';
import { AccountSettings } from './Account';
import { Button, Sheet, Tabs } from './Bits';

type Switches = { [K in keyof Prefs]: Prefs[K] extends boolean ? K : never }[keyof Prefs];
const TABS = { sound: 'Sound', view: 'Display', account: 'Account', about: 'About' };
type Tab = keyof typeof TABS;

function Toggle({ name, note, on, set }: { name: string; note?: string; on: boolean; set: (on: boolean) => void }) {
  return <li><span>{name}{note && <small>{note}</small>}</span><button className="switch" role="switch" aria-checked={on} aria-label={name} onClick={() => { set(!on); play('tap'); }}><i /></button></li>;
}

function FullScreen() {
  const [on, set] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = () => set(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  if (!document.fullscreenEnabled) return null; // iPhones don't allow it
  return <Toggle name="Full screen" on={on} set={go => void (go ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => game.notice('Your browser did not allow full screen.'))} />;
}

export function Settings() {
  const [tab, setTab] = useState<Tab>('sound'), [sure, setSure] = useState(false), p = usePrefs();
  const flip = (key: Switches, name: string, note?: string) => <Toggle name={name} note={note} on={p[key]} set={on => prefs.set({ [key]: on })} />;
  return (
    <Sheet title="Settings">
      <Tabs tabs={TABS} at={tab} onPick={setTab} />
      {tab === 'sound' && <ul className="set">
        {flip('sound', 'Sound effects')}
        <li><label htmlFor="volume">Volume</label><input id="volume" type="range" min={0} max={100} step={5} value={p.volume} disabled={!p.sound} onChange={e => prefs.set({ volume: Number(e.target.value) })} onPointerUp={() => play('pop')} onKeyUp={() => play('pop')} /><output htmlFor="volume">{p.volume}%</output></li>
      </ul>}
      {tab === 'view' && <ul className="set">
        <FullScreen />
        {flip('borders', 'Land borders', 'Outline land you can claim')}
        {flip('hover', 'Progress on hover', 'Rest the mouse on something to see how it is getting on')}
        {flip('calm', 'Less movement', 'Stops swaying, bobbing and sliding')}
        {flip('saver', 'Battery saver', 'Softer picture, lighter work for your device')}
      </ul>}
      {tab === 'account' && <>
        {game.backend?.account ? <AccountSettings /> : <p className="muted">Your farm is saved in this browser only. Clearing site data will remove it.</p>}
        {game.backend?.reset && (sure ? <div className="row"><p className="grow">This wipes the whole farm for good.</p><Button tone="pink" onClick={() => game.resetLocal()}>Wipe it</Button><Button tone="plain" onClick={() => setSure(false)}>Keep it</Button></div>
          : <button className="link" onClick={() => setSure(true)}>Start a new farm</button>)}
      </>}
      {tab === 'about' && <ul className="set">
        <li><button onClick={() => ui.set({ legal: 'terms' })}>Terms of Use<i className="more" /></button></li>
        <li><button onClick={() => ui.set({ legal: 'privacy' })}>Privacy Policy<i className="more" /></button></li>
      </ul>}
      <p className="muted center">Farmstead Valley by AWD Labs<br />Version {VERSION} (alpha)</p>
    </Sheet>
  );
}
