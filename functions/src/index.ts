import { randomInt } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { newGame, upgrade, type Action } from '../../src/core/engine';
import { applyBatch, MAX_BATCH, type Batch, type Reply, type Save } from '../../src/core/protocol';

initializeApp();
const db = getFirestore();

function readBatch(raw: unknown): Batch | null {
  if (raw === undefined || raw === null) return null;
  const b = raw as Partial<Batch>;
  const ok = typeof b === 'object' && typeof b.client === 'string' && b.client.length <= 32 && Number.isSafeInteger(b.firstSeq) && b.firstSeq! > 0
    && Array.isArray(b.actions) && b.actions.length <= MAX_BATCH && b.actions.every(a => a && typeof a === 'object' && typeof (a as Action).type === 'string');
  if (!ok) throw new HttpsError('invalid-argument', 'That request was not understood.');
  return b as Batch;
}

const readSave = (raw: Save): Save => ({ ...raw, state: upgrade(raw.state) });

/** A deleted player's old pass works for up to an hour. This stops it from starting a new farm nobody owns. */
async function stillHere(uid: string) {
  try { await getAuth().getUser(uid); } catch (e) {
    if ((e as { code?: string }).code === 'auth/user-not-found') throw new HttpsError('unauthenticated', 'This account has been deleted.');
    console.warn('could not check the player', e); // never keep a new player out because of this
  }
}

/** Deletes the player's login and farm. The login goes first, so nothing can bring the farm back. */
export const leave = onCall({ region: 'europe-west2', maxInstances: 5 }, async ({ auth }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  await getAuth().deleteUser(auth.uid).catch(e => { if (e?.code !== 'auth/user-not-found') throw e; });
  await db.doc(`farms/${auth.uid}`).delete();
  return { done: true };
});

/**
 * The only way to change a farm. The client says what it wants to do, never what it has.
 * Time comes from this server, and the transaction stops two tabs spending the same coins.
 */
export const play = onCall<{ owner?: unknown; batch?: unknown }, Promise<Reply>>({ region: 'europe-west2', maxInstances: 20 }, async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  // A tab that hasn't noticed a change of login must not touch the new farm.
  if (data?.owner !== undefined && data.owner !== auth.uid) throw new HttpsError('failed-precondition', 'You are signed in to a different farm.');
  const batch = readBatch(data?.batch), ref = db.doc(`farms/${auth.uid}`);
  return db.runTransaction(async tx => {
    const now = Date.now(), snap = await tx.get(ref);
    if (!snap.exists) await stillHere(auth.uid);
    const save: Save = snap.exists ? readSave(snap.data() as Save) : { state: newGame(now, randomInt(2 ** 32)), seq: 0, client: '' };
    const reply: Reply = batch ? applyBatch(save, batch, now) : { state: save.state, seq: save.seq, now, rejected: [] };
    if (!snap.exists || reply.seq !== save.seq) tx.set(ref, { state: reply.state, seq: reply.seq, client: batch?.client ?? '' });
    return reply;
  });
});
