import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator, EmailAuthProvider, getAuth, GoogleAuthProvider, linkWithCredential, linkWithPopup, onAuthStateChanged, sendEmailVerification,
  sendPasswordResetEmail, signInAnonymously, signInWithCredential, signInWithEmailAndPassword, signOut, type AuthError, type OAuthCredential,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import type { Batch, Reply } from '@/core/protocol';
import { AccountError, FarmTaken, type Backend } from './backend';

const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'That email already has a farm. Choose "Open my farm" to go to it.',
  'auth/invalid-email': 'That email doesn\u2019t look right.',
  'auth/missing-password': 'Type your password.',
  'auth/weak-password': 'Pick a longer password, at least 8 characters.',
  'auth/password-does-not-meet-requirements': 'Pick a stronger password, at least 8 characters.',
  'auth/invalid-credential': 'That email and password don\u2019t match.',
  'auth/wrong-password': 'That email and password don\u2019t match.',
  'auth/user-not-found': 'That email and password don\u2019t match.',
  'auth/user-disabled': 'That account has been turned off.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, or use your email instead.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/operation-not-allowed': 'This way of signing in isn\u2019t switched on yet.',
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
  if (!auth.currentUser) await signInAnonymously(auth); // a guest, with no name or email
  const owner = auth.currentUser!.uid;
  // Signing in or out here or in another tab means a different farm, so start again from a clean page.
  onAuthStateChanged(auth, u => { if (u?.uid !== owner) location.reload(); });

  const play = httpsCallable<{ owner: string; batch?: Batch }, Reply>(functions, 'play', { timeout: 15_000 });
  const leave = httpsCallable<object, unknown>(functions, 'leave', { timeout: 20_000 });
  const ask = async (batch?: Batch) => {
    try { return (await play({ owner, ...(batch && { batch }) })).data; } catch (e) {
      if (code(e) === 'functions/failed-precondition') location.reload(); // signed in as someone else since
      throw e;
    }
  };
  const user = () => auth.currentUser!;
  return {
    online: true,
    load: () => ask(),
    send: batch => ask(batch),
    account: {
      info: () => {
        const u = auth.currentUser, email = u?.email ?? u?.providerData.find(p => p.email)?.email ?? null;
        return { guest: !u || u.isAnonymous, email, unconfirmed: !!u && !u.isAnonymous && !u.emailVerified && u.providerData.some(p => p.providerId === 'password') };
      },
      saveWithGoogle: () => plainly(linkWithPopup(user(), new GoogleAuthProvider()).then(() => undefined, (e: AuthError) => {
        const found: OAuthCredential | null = GoogleAuthProvider.credentialFromError(e);
        if (found && (code(e) === 'auth/credential-already-in-use' || code(e) === 'auth/email-already-in-use')) throw new FarmTaken(() => plainly(signInWithCredential(auth, found).then(() => undefined)));
        throw e;
      })),
      saveWithEmail: (email, password) => plainly((async () => {
        await linkWithCredential(user(), EmailAuthProvider.credential(email, password));
        await sendEmailVerification(user()).catch(e => console.warn('confirmation email not sent', code(e)));
      })()),
      openWithEmail: (email, password) => plainly(signInWithEmailAndPassword(auth, email, password).then(() => undefined)),
      resetPassword: email => plainly(sendPasswordResetEmail(auth, email).catch(e => { if (code(e) !== 'auth/user-not-found') throw e; })),
      signOut: () => plainly(signOut(auth)),
      remove: () => plainly(leave({}).then(() => signOut(auth))),
    },
  };
}
