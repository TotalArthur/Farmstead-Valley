import { useState, type FormEvent } from 'react';
import { AccountError, FarmTaken } from '@/client/backend';
import { game } from '@/client/game';
import { play } from '@/client/sound';
import { BASE, ui } from '@/client/ui';
import { Button, Sheet } from './Bits';

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" />
    <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z" />
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
  </svg>
);
const Privacy = () => <a className="link" href={`${BASE}privacy`} target="_blank" rel="noreferrer">Privacy</a>;

/** Runs one thing at a time and shows why it failed. */
function useWork() {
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

/** Save a guest farm to a login, or open a farm that already has one. */
export function AccountPanel() {
  const account = game.backend!.account!, { busy, problem, setProblem, run } = useWork();
  const [tab, setTab] = useState<'save' | 'open'>('save'), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [taken, setTaken] = useState<FarmTaken | null>(null), [sent, setSent] = useState(false);
  const saved = () => { game.changed(); game.notice('Your farm is safe. You can open it on any device.'); ui.open({ kind: 'settings' }); };

  const google = () => run(async () => {
    try { await account.saveWithGoogle(); } catch (e) { if (e instanceof FarmTaken) { setTaken(e); return; } throw e; }
    saved();
  });
  const submit = (e: FormEvent) => {
    e.preventDefault(); play('tap');
    if (tab === 'save' && password.length < 8) { setProblem('Pick a password with at least 8 characters.'); return; }
    void run(async () => { if (tab === 'save') { await account.saveWithEmail(email.trim(), password); saved(); } else await game.leave(() => account.openWithEmail(email.trim(), password)); });
  };

  if (taken) return (
    <Sheet title="Farm found" icon="farmhouse1">
      <p className="center">That Google account already has a farm. Open it?</p>
      <p className="center muted">The guest farm on this device will be left behind for good.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <Button disabled={busy} onClick={() => void run(() => game.leave(taken.open))}>{busy ? 'Opening' : 'Open my farm'}</Button>
      <Button tone="plain" disabled={busy} onClick={() => setTaken(null)}>Stay here</Button>
    </Sheet>
  );
  const pick = (t: typeof tab) => { play('tap'); setTab(t); setProblem(''); setSent(false); };
  return (
    <Sheet title={tab === 'save' ? 'Save my farm' : 'Open my farm'} icon="barnIcon">
      <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'save'} onClick={() => pick('save')}>Save this farm</button><button role="tab" aria-selected={tab === 'open'} onClick={() => pick('open')}>Open my farm</button></div>
      <p className="center">{tab === 'save' ? 'Add a login and your farm is safe, on any device.' : 'Already saved a farm? Sign in to go to it. The guest farm on this device will be left behind.'}</p>
      <button className="btn google" disabled={busy} onClick={() => { play('tap'); void google(); }}><GoogleMark />Continue with Google</button>
      <form className="login" onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" inputMode="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" name="password" autoComplete={tab === 'save' ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} />{tab === 'save' && <small>At least 8 characters</small>}</label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {sent && <p className="center" role="status">If that email has a farm, a reset link is on its way.</p>}
        <button className="btn green" disabled={busy}>{busy ? 'One moment' : tab === 'save' ? 'Save with email' : 'Open with email'}</button>
        {tab === 'open' && <button type="button" className="link" disabled={busy} onClick={() => { if (!email.trim()) { setProblem('Type your email first.'); return; } void run(async () => { await account.resetPassword(email.trim()); setSent(true); }); }}>I forgot my password</button>}
      </form>
      <p className="center muted">Under 13? Ask a grown-up to do this with you. <Privacy /></p>
    </Sheet>
  );
}

/** The account part of Settings. */
export function AccountSettings() {
  const account = game.backend!.account!, me = account.info(), { busy, problem, run } = useWork(), [asking, setAsking] = useState(false);
  return <>
    {me.guest ? <>
      <p>You are playing as a guest. If this browser is cleared, your farm goes with it.</p>
      <Button onClick={() => ui.open({ kind: 'account' })}>Save my farm</Button>
    </> : <>
      <p className="email">Your farm is saved online to <b>{me.email}</b>.</p>
      {me.unconfirmed && <p className="muted">We sent you an email. Tap the link in it so you can get back in if you forget your password.</p>}
      <Button tone="plain" disabled={busy} onClick={() => void run(() => game.leave(account.signOut))}>Sign out</Button>
    </>}
    {problem && <p className="problem" role="alert">{problem}</p>}
    {asking ? <div className="row"><p className="grow">This deletes your farm{me.guest ? '' : ' and login'} for good.</p><Button tone="pink" disabled={busy} onClick={() => void run(() => game.leave(account.remove))}>Delete</Button><Button tone="plain" disabled={busy} onClick={() => setAsking(false)}>Keep it</Button></div>
      : <div className="row links"><Privacy /><button className="link" onClick={() => setAsking(true)}>{me.guest ? 'Delete my farm' : 'Delete my account'}</button></div>}
  </>;
}
