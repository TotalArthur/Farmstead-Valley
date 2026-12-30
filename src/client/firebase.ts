import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import type { Batch, Reply } from '@/core/protocol';
import type { Backend } from './backend';

/** Cloud saves. The browser never writes to Firestore, it only asks the `play` function to act. */
export async function openFirebase(options: FirebaseOptions): Promise<Backend> {
  const app = initializeApp(options);
  const auth = getAuth(app), functions = getFunctions(app, 'europe-west2');
  if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  }
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth); // no name, email or other personal data
  const play = httpsCallable<{ batch?: Batch }, Reply>(functions, 'play', { timeout: 15_000 });
  return {
    online: true,
    load: async () => (await play({})).data,
    send: async batch => (await play({ batch })).data,
  };
}
