import { useState } from 'react';
import { AccountError } from '@/client/backend';
import { game } from '@/client/game';
import { ui } from '@/client/ui';
import { Button, Icon } from './Bits';

/** Runs one thing at a time and shows why it failed. */
export function useWork() {
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true); setProblem('');
    try { await work(); } catch (e) {
      if (!(e instanceof AccountError)) console.error(e);
      setProblem(e instanceof AccountError ? e.message : 'That didn\u2019t work. Please try again.');
    } finally { setBusy(false); }
  };
  return { busy, problem, setProblem, run };
}

/** The account part of Settings. */
export function AccountSettings() {
  const account = game.backend!.account!, me = account.info(), { busy, problem, run } = useWork(), [asking, setAsking] = useState(false);
  return <>
    <ul className="set">
      <li className="who"><Icon id="farmhouse1" size={52} /><div><b>{game.player?.name}</b><span className="muted">{me.email}</span></div></li>
      {me.unconfirmed && <li><button onClick={() => ui.set({ panel: null, screen: 'verify' })}>Confirm my email<i className="more" /></button></li>}
      <li><button disabled={busy} onClick={() => void run(() => game.leave(account.signOut))}>Sign out<i className="more" /></button></li>
      <li><button className="risky" aria-expanded={asking} onClick={() => setAsking(!asking)}>Delete my account<i className="more" /></button></li>
    </ul>
    {problem && <p className="problem" role="alert">{problem}</p>}
    {asking && <div className="row"><p className="grow">This deletes your farm and account for good.</p><Button tone="pink" disabled={busy} onClick={() => void run(() => game.leave(account.remove))}>Delete</Button><Button tone="plain" disabled={busy} onClick={() => setAsking(false)}>Keep it</Button></div>}
  </>;
}
