import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, EmailAuthProvider, getAuth, GoogleAuthProvider, linkWithCredential, linkWithPopup, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInAnonymously, signInWithCredential, signInWithEmailAndPassword, signInWithPopup, signOut, type AuthError, type OAuthCredential,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { LEGAL_VERSION, type Player } from '@/core/player';
import type { Batch, Reply } from '@/core/protocol';
import { AccountError, FarmTaken, type Backend } from './backend';

const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'That email already has an account. Log in instead.',
  'auth/invalid-email': 'That email doesn\u2019t look right.',
  'auth/missing-password': 'Type your password.',
  'auth/weak-password': 'Pick a stronger password.',
  'auth/password-does-not-meet-requirements': 'Pick a stronger password.',
  'auth/invalid-credential': 'That email and password don\u2019t match.',
  'auth/wrong-password': 'That email and password don\u2019t match.',
  'auth/user-not-found': 'That email and password don\u2019t match.',
  'auth/user-disabled': 'That account has been turned off.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, or use your email instead.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/operation-not-allowed': 'This way of signing in isn\u2019t switched on yet.',
  'functions/already-exists': 'Someone else has that farmer name. Try another.',
};
const code = (e: unknown) => (e as Partial<AuthError>)?.code ?? '';
/** Turns a Firebase error into something a player can act on. */
async function plainly<T>(work: Promise<T>): Promise<T> {
  try { return await work; } catch (e) {
    if (e instanceof AccountError || e instanceof FarmTaken) throw e;
    if (code(e) === 'auth/popup-closed-by-user' || code(e) === 'auth/cancelled-popup-request') throw new AccountError('');
    console.warn('sign in failed', code(e) || e);
    throw new AccountError(MESSAGES[code(e)] ?? 'That didn\u2019t work. Please try again.');
  }
}

/** Cloud saves. The browser never writes to Firestore, it only asks the `play` function to act. */
export async function openFirebase(options: FirebaseOptions): Promise<Backend> {
  const app = initializeApp(options);
  const auth = getAuth(app), functions = getFunctions(app, 'europe-west2');
  auth.languageCode = 'en-GB';
  if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  }
  await auth.authStateReady();
  /** Whose farm this page is showing. Null on the welcome screen. */
  let owner = auth.currentUser?.uid ?? null, working = 0;
  // Signing in or out in another tab means a different farm, so start again from a clean page.
  onAuthStateChanged(auth, u => { if (!working && (u?.uid ?? null) !== owner) location.reload(); });
  /** Signing in from the welcome screen carries on in this page, so hold off the reload above while it happens. */
  const change = async <T>(work: () => Promise<T>): Promise<T> => {
    working++;
    try { return await plainly(work()); } finally { working--; owner ??= auth.currentUser?.uid ?? null; }
  };

  const play = httpsCallable<{ owner: string | null; batch?: Batch }, Reply>(functions, 'play', { timeout: 15_000 });
  const leave = httpsCallable<object, unknown>(functions, 'leave', { timeout: 20_000 });
  const join = httpsCallable<{ name?: string; legal: string }, Player>(functions, 'join', { timeout: 20_000 });
  const nameFree = httpsCallable<{ name: string }, { free: boolean }>(functions, 'nameFree', { timeout: 10_000 });
  const ask = async (batch?: Batch) => {
    try { return (await play({ owner, ...(batch && { batch }) })).data; } catch (e) {
      if (code(e) === 'functions/failed-precondition') location.reload(); // signed in as someone else since
      throw e;
    }
  };
  const finish = async (name?: string) => {
    await auth.currentUser!.getIdToken(true); // a guest's old pass still says guest
    return (await join({ ...(name && { name }), legal: LEGAL_VERSION })).data;
  };
  return {
    online: true,
    load: () => ask(),
    send: batch => ask(batch),
    account: {
      info: () => {
        const u = auth.currentUser, email = u?.email ?? u?.providerData.find(p => p.email)?.email ?? null;
        return { kind: !u ? 'none' : u.isAnonymous ? 'guest' : 'member', email, unconfirmed: !!u && !u.isAnonymous && !u.emailVerified && u.providerData.some(p => p.providerId === 'password') };
      },
      playAsGuest: () => change(async () => { await signInAnonymously(auth); }),
      google: () => change(async () => {
        const u = auth.currentUser, provider = new GoogleAuthProvider();
        if (!u) { await signInWithPopup(auth, provider); return; }
        try { await linkWithPopup(u, provider); } catch (e) {
          const found: OAuthCredential | null = GoogleAuthProvider.credentialFromError(e as AuthError);
          if (found && (code(e) === 'auth/credential-already-in-use' || code(e) === 'auth/email-already-in-use')) throw new FarmTaken(() => change(async () => { await signInWithCredential(auth, found); }));
          throw e;
        }
      }),
      register: (email, password, name) => change(async () => {
        const u = auth.currentUser;
        // Already a member here means only the name failed last time, so don't make the login twice.
        if (!u) await createUserWithEmailAndPassword(auth, email, password);
        else if (u.isAnonymous) await linkWithCredential(u, EmailAuthProvider.credential(email, password));
        const player = await finish(name);
        await sendEmailVerification(auth.currentUser!).catch(e => console.warn('confirmation email not sent', code(e)));
        return player;
      }),
      logIn: (email, password) => change(async () => { await signInWithEmailAndPassword(auth, email, password); }),
      nameFree: async name => (await nameFree({ name })).data.free,
      finish: name => plainly(finish(name)),
      resendEmail: () => plainly(sendEmailVerification(auth.currentUser!)),
      emailConfirmed: () => plainly(auth.currentUser!.reload().then(() => auth.currentUser!.emailVerified)),
      resetPassword: email => plainly(sendPasswordResetEmail(auth, email).catch(e => { if (code(e) !== 'auth/user-not-found') throw e; })),
      signOut: () => change(() => signOut(auth)),
      remove: () => change(async () => { await leave({}); await signOut(auth); }),
    },
  };
}
