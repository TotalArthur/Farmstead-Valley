import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { nameProblem, passwordChecks } from '@/core/player';
import { FarmTaken, type Account } from '@/client/backend';
import { game } from '@/client/game';
import { play } from '@/client/sound';
import { ui, type Screen } from '@/client/ui';
import { useWork } from './Account';
import { Button, Icon } from './Bits';

const PERKS = [
  { icon: 'wheat', title: 'Grow and harvest', text: 'Plant six crops, from wheat to pineapples. They keep growing while you are away.' },
  { icon: 'egg', title: 'Raise animals and bake', text: 'Look after hens, cows and pigs, then turn what they make into bread, butter and cakes.' },
  { icon: 'orders', title: 'Fill the truck', text: 'Pack orders for coins, and level up your Farmhouse.' },
  { icon: 'land', title: 'Shape your island', text: 'Unlock new land, lay paths, and put every building where you like it.' },
];
const SAVED = [
  { icon: 'barnIcon', title: 'Your farm, always safe' }, { icon: 'move', title: 'Play on any device' }, { icon: 'gem', title: 'Free, with no adverts' },
];
const go = (screen: Screen | null) => { play('tap'); ui.set({ screen }); };
const Terms = () => <button type="button" className="inline" onClick={() => ui.set({ legal: 'terms' })}>Terms of Use</button>;
const Privacy = () => <button type="button" className="inline" onClick={() => ui.set({ legal: 'privacy' })}>Privacy Policy</button>;
const Problem = ({ text }: { text: string }) => (text ? <p className="problem" role="alert">{text}</p> : null);
const GoogleButton = ({ busy, onClick }: { busy: boolean; onClick: () => void }) => (
  <button type="button" className="btn google" disabled={busy} onClick={() => { play('tap'); onClick(); }}>
    <svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>Continue with Google
  </button>
);

/** One full screen card, with a way back at the top left. */
function Card({ title, text, back, children }: { title: string; text?: ReactNode; back?: () => void; children: ReactNode }) {
  return (
    <section className="card" aria-label={title}>
      <header>{back && <button className="back" aria-label="Back" onClick={back} />}<div><h1>{title}</h1>{text && <p>{text}</p>}</div></header>
      {children}
    </section>
  );
}
type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { label: string; aside?: ReactNode; note?: ReactNode; wrong?: string; onChange: (v: string) => void };
function Field({ label, aside, note, wrong, onChange, type, ...input }: FieldProps) {
  const [shown, show] = useState(false), secret = type === 'password';
  return (
    <div className="field">
      <label><span>{label}</span><input {...input} type={secret && shown ? 'text' : type} aria-invalid={!!wrong} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => onChange(e.target.value)} /></label>
      {secret ? <button type="button" className="show" aria-label={`${shown ? 'Hide' : 'Show'} ${label.toLowerCase()}`} onClick={() => show(!shown)}>{shown ? 'Hide' : 'Show'}</button> : aside && <span className="aside" role="status">{aside}</span>}
      {wrong ? <small className="wrong">{wrong}</small> : note}
    </div>
  );
}

/** Asks the server if a farmer name is free, once typing stops. The server checks again when the account is made. */
function useName(account: Account) {
  const [name, set] = useState(''), [free, setFree] = useState<boolean | null>(null), issue = name ? nameProblem(name) : null;
  useEffect(() => {
    setFree(null);
    if (!name || nameProblem(name)) return;
    let on = true;
    const t = setTimeout(() => void account.nameFree(name).then(f => { if (on) setFree(f); }, () => { /* the server will say later */ }), 450);
    return () => { on = false; clearTimeout(t); };
  }, [name, account]);
  const wrong = name.length > 2 && issue ? issue : free === false ? 'Someone else has that name.' : '';
  return { name, ready: !!name && !issue && free !== false, field: <Field label="Farmer name" name="username" autoComplete="username" maxLength={16} required placeholder="sunny_acres" value={name} onChange={set} wrong={wrong} aside={free && 'Free'} note={<small>Not your real full name</small>} /> };
}
const Agree = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <div className="agree"><input id="agree" type="checkbox" checked={on} onChange={e => set(e.target.checked)} /><p><label htmlFor="agree">I agree to the</label> <Terms /> and <Privacy />. <label htmlFor="agree">If I am under 13, a grown-up has said yes.</label></p></div>
);

function Welcome({ account }: { account: Account }) {
  const { busy, problem, run } = useWork();
  return (
    <section className="card welcome" aria-label="Welcome">
      <header><div><h1>Farmstead Valley</h1><p>Your own little island farm</p></div></header>
      <ul className="perks">{PERKS.map(p => <li key={p.icon}><details name="perk"><summary><Icon id={p.icon} size={38} />{p.title}</summary><p>{p.text}</p></details></li>)}</ul>
      <Problem text={problem} />
      <Button disabled={busy} onClick={() => go('register')}>Create account</Button>
      <Button tone="blue" disabled={busy} onClick={() => go('login')}>Log in</Button>
      <button className="link" disabled={busy} onClick={() => { play('tap'); void run(async () => { await account.playAsGuest(); await game.enter(); ui.set({ screen: null }); }); }}>{busy ? 'Opening the gate' : 'Continue as guest'}</button>
      <p className="small">By playing you agree to our <Terms /> and <Privacy />.</p>
    </section>
  );
}

/** Google works the same from every screen: it saves a guest's farm, makes an account, or opens the one they have. */
function useGoogle(account: Account) {
  const work = useWork(), [taken, setTaken] = useState<FarmTaken | null>(null);
  const start = () => void work.run(async () => {
    try { await account.google(); } catch (e) { if (e instanceof FarmTaken) { setTaken(e); return; } throw e; }
    await game.enter();
    ui.set({ screen: null }); // a new account goes on to pick a farmer name
  });
  const ask = taken && (
    <Card title="Farm found" text="That Google account already has a farm. Open it?" back={() => setTaken(null)}>
      <p className="warn">The guest farm on this device will be left behind for good.</p>
      <Problem text={work.problem} />
      <Button disabled={work.busy} onClick={() => void work.run(() => game.leave(taken.open))}>{work.busy ? 'Opening' : 'Open my farm'}</Button>
      <Button tone="plain" disabled={work.busy} onClick={() => setTaken(null)}>Stay here</Button>
    </Card>
  );
  return { ...work, start, ask };
}

function Register({ account, guest }: { account: Account; guest: boolean }) {
  const { busy, problem, start, ask } = useGoogle(account);
  return ask || (
    <Card title={guest ? 'Save my farm' : 'Create account'} text={guest ? 'Keep the farm you have and open it anywhere.' : 'It takes about a minute.'} back={() => go(guest ? null : 'welcome')}>
      <ul className="perks">{SAVED.map(p => <li key={p.icon}><Icon id={p.icon} size={38} />{p.title}</li>)}</ul>
      <Problem text={problem} />
      <Button disabled={busy} onClick={() => go('email')}>Continue with email</Button>
      <GoogleButton busy={busy} onClick={start} />
      <p className="small">Already have an account? <button className="inline" onClick={() => go('login')}>Log in</button></p>
    </Card>
  );
}

function Email({ account }: { account: Account }) {
  const { busy, problem, setProblem, run } = useWork(), who = useName(account);
  const [email, setEmail] = useState(''), [left, setLeft] = useState(false), [password, setPassword] = useState(''), [again, setAgain] = useState(''), [agreed, setAgreed] = useState(false);
  const checks = passwordChecks(password), score = checks.filter(c => c.ok).length, badEmail = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const submit = (e: FormEvent) => {
    e.preventDefault(); play('tap');
    const stop = !who.ready ? 'Pick a farmer name first.' : badEmail ? 'Check your email address.' : score < 3 ? 'Your password needs all three ticks.' : password !== again ? 'Those passwords don\u2019t match.' : !agreed ? 'Tick the box to agree to the terms.' : '';
    if (stop) { setProblem(stop); return; }
    void run(async () => {
      const player = await account.register(email.trim(), password, who.name);
      if (!game.live) await game.enter();
      game.setPlayer(player);
      ui.set({ screen: 'verify' });
    });
  };
  return (
    <Card title="Your details" text="Nobody else sees your email." back={() => go('register')}>
      <form onSubmit={submit} noValidate>
        {who.field}
        <Field label="Email" type="email" name="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={setEmail} onBlur={() => setLeft(true)} wrong={left && email && badEmail ? 'That email doesn\u2019t look right.' : ''} />
        <Field label="Password" type="password" name="new-password" autoComplete="new-password" value={password} onChange={setPassword} note={<>
          <div className={`strength s${score}`} role="status" aria-label={`Password strength: ${['weak', 'weak', 'fair', 'strong'][score]}`}><i /><i /><i /><b>{password && ['Weak', 'Weak', 'Fair', 'Strong'][score]}</b></div>
          <ul className="checks">{checks.map(c => <li key={c.text} className={c.ok ? 'ok' : ''}>{c.text}</li>)}</ul></>} />
        <Field label="Confirm password" type="password" name="confirm-password" autoComplete="new-password" value={again} onChange={setAgain} wrong={again && again !== password && !password.startsWith(again) ? 'Those passwords don\u2019t match.' : ''} />
        <Agree on={agreed} set={setAgreed} />
        <Problem text={problem} />
        <button className="btn green" disabled={busy}>{busy ? 'Setting up your farm' : 'Create account'}</button>
      </form>
      <p className="small">Already have an account? <button className="inline" onClick={() => go('login')}>Log in</button></p>
    </Card>
  );
}

function LogIn({ account, guest }: { account: Account; guest: boolean }) {
  const own = useWork(), google = useGoogle(account), busy = own.busy || google.busy;
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault(); play('tap');
    if (!email.trim() || !password) { own.setProblem('Type your email and password.'); return; }
    void own.run(async () => {
      const open = () => account.logIn(email.trim(), password);
      if (guest) { await game.leave(open); return; }
      await open(); await game.enter(); ui.set({ screen: null });
    });
  };
  return google.ask || (
    <Card title="Welcome back" text="Log in to open your farm." back={() => go(guest ? 'register' : 'welcome')}>
      {guest && <p className="warn">Logging in opens your saved farm. The guest farm on this device will be left behind.</p>}
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" name="email" autoComplete="username" inputMode="email" placeholder="you@example.com" value={email} onChange={setEmail} />
        <Field label="Password" type="password" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <button type="button" className="inline forgot" onClick={() => go('forgot')}>Forgot password?</button>
        <Problem text={own.problem || google.problem} />
        <button className="btn green" disabled={busy}>{own.busy ? 'Opening your farm' : 'Log in'}</button>
      </form>
      <p className="or">or</p>
      <GoogleButton busy={busy} onClick={google.start} />
      <p className="small">New here? <button className="inline" onClick={() => go('register')}>Create an account</button></p>
    </Card>
  );
}

function Forgot({ account }: { account: Account }) {
  const { busy, problem, setProblem, run } = useWork(), [email, setEmail] = useState(''), [sent, setSent] = useState(false);
  const submit = (e: FormEvent) => { e.preventDefault(); play('tap'); if (!email.trim()) { setProblem('Type your email first.'); return; } void run(async () => { await account.resetPassword(email.trim()); setSent(true); }); };
  return (
    <Card title={sent ? 'Check your email' : 'Reset password'} text={sent ? 'If that email has an account, a reset link is on its way. Look in your junk folder too.' : 'We will email you a link to pick a new one.'} back={() => go('login')}>
      {sent ? <Button onClick={() => go('login')}>Back to log in</Button> : <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" name="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={setEmail} />
        <Problem text={problem} />
        <button className="btn green" disabled={busy}>{busy ? 'Sending' : 'Send reset link'}</button>
      </form>}
    </Card>
  );
}

function Verify({ account }: { account: Account }) {
  const { busy, problem, setProblem, run } = useWork(), [wait, setWait] = useState(30);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  return (
    <Card title="Confirm your email" text={<>We sent a link to <b>{account.info().email}</b>. Tap it so you can always get back in. Look in your junk folder too.</>}>
      <Problem text={problem} />
      <Button disabled={busy} onClick={() => void run(async () => {
        if (!await account.emailConfirmed()) { setProblem('Not confirmed yet. Tap the link in the email, then try again.'); return; }
        game.notice('Thanks, your email is confirmed.'); ui.set({ screen: null });
      })}>I have confirmed it</Button>
      <Button tone="blue" disabled={busy || wait > 0} onClick={() => void run(async () => { await account.resendEmail(); setWait(60); })}>{wait > 0 ? `Send again in ${wait}s` : 'Send it again'}</Button>
      <button className="link" onClick={() => go(null)}>Do this later</button>
    </Card>
  );
}

/** Google players, and anyone who hasn't agreed to the latest terms, finish here before playing. */
function Finish({ account }: { account: Account }) {
  const { busy, problem, setProblem, run } = useWork(), who = useName(account), [agreed, setAgreed] = useState(false), named = game.player;
  const submit = (e: FormEvent) => {
    e.preventDefault(); play('tap');
    const stop = !named && !who.ready ? 'Pick a farmer name first.' : !agreed ? 'Tick the box to agree to the terms.' : '';
    if (stop) { setProblem(stop); return; }
    void run(async () => game.setPlayer(await account.finish(named ? undefined : who.name)));
  };
  return (
    <Card title={named ? 'Our terms have changed' : 'Nearly there'} text={named ? 'Have a look, then carry on farming.' : 'Pick the name you will farm under.'}>
      <form onSubmit={submit} noValidate>
        {!named && who.field}
        <Agree on={agreed} set={setAgreed} />
        <Problem text={problem} />
        <button className="btn green" disabled={busy}>{busy ? 'One moment' : 'Go to my farm'}</button>
      </form>
      <button className="link" disabled={busy} onClick={() => void run(() => game.leave(account.signOut))}>Sign out</button>
    </Card>
  );
}

export function Auth({ account, screen }: { account: Account; screen: Screen | 'finish' }) {
  const guest = account.info().kind === 'guest';
  return (
    <div className={`auth ${screen}`}>
      {screen === 'welcome' ? <Welcome account={account} /> : screen === 'register' ? <Register account={account} guest={guest} /> : screen === 'email' ? <Email account={account} />
        : screen === 'login' ? <LogIn account={account} guest={guest} /> : screen === 'forgot' ? <Forgot account={account} /> : screen === 'verify' ? <Verify account={account} /> : <Finish account={account} />}
    </div>
  );
}
