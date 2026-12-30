import { useState } from 'react';
import { AccountError } from '@/client/backend';
import { game } from '@/client/game';
import { ui } from '@/client/ui';
import { Button } from './Bits';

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
  const account = game.backend!.account!, me = account.info(), guest = me.kind === 'guest', { busy, problem, run } = useWork(), [asking, setAsking] = useState(false);
  return <>
    {guest ? <>
      <p>You are playing as a guest. If this browser is cleared, your farm goes with it.</p>
      <Button onClick={() => ui.set({ panel: null, screen: 'register' })}>Save my farm</Button>
    </> : <>
      <p className="email"><b>{game.player?.name}</b><br /><span className="muted">{me.email}</span></p>
      {me.unconfirmed && <Button tone="blue" onClick={() => ui.set({ panel: null, screen: 'verify' })}>Confirm my email</Button>}
      <Button tone="plain" disabled={busy} onClick={() => void run(() => game.leave(account.signOut))}>Sign out</Button>
    </>}
    {problem && <p className="problem" role="alert">{problem}</p>}
    {asking ? <div className="row"><p className="grow">This deletes your farm{guest ? '' : ' and account'} for good.</p><Button tone="pink" disabled={busy} onClick={() => void run(() => game.leave(account.remove))}>Delete</Button><Button tone="plain" disabled={busy} onClick={() => setAsking(false)}>Keep it</Button></div>
      : <button className="link" onClick={() => setAsking(true)}>{guest ? 'Delete my farm' : 'Delete my account'}</button>}
  </>;
}
