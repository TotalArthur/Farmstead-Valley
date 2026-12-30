import { randomInt } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { newGame, upgrade, type Action } from '../../src/core/engine';
import { nameProblem, type Player } from '../../src/core/player';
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

const readName = (raw: unknown) => {
  const problem = typeof raw === 'string' ? nameProblem(raw) : 'Pick a farmer name.';
  if (problem) throw new HttpsError('invalid-argument', problem);
  return raw as string;
};
const nameDoc = (name: string) => db.doc(`names/${name.toLowerCase()}`);

/** Lets the sign up form say early if a farmer name is taken. Says nothing about who has it. */
export const nameFree = onCall<{ name?: unknown }>({ region: 'europe-west2', maxInstances: 5 }, async ({ auth, data }) => {
  const held = await nameDoc(readName(data?.name)).get();
  return { free: !held.exists || held.get('uid') === auth?.uid };
});

/** Finishes an account: keeps a farmer name for one player only, and records which terms they agreed to. */
export const join = onCall<{ name?: unknown; legal?: unknown }, Promise<Player>>({ region: 'europe-west2', maxInstances: 5 }, async ({ auth, data }) => {
  if (!auth || auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Create an account first.');
  const legal = data?.legal;
  if (typeof legal !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(legal)) throw new HttpsError('invalid-argument', 'You need to agree to the terms.');
  const wanted = data?.name === undefined ? null : readName(data.name), ref = db.doc(`players/${auth.uid}`);
  await stillHere(auth.uid);
  return db.runTransaction(async tx => {
    const old = (await tx.get(ref)).data() as Player | undefined, name = wanted ?? readName(old?.name);
    const held = await tx.get(nameDoc(name));
    if (held.exists && held.get('uid') !== auth.uid) throw new HttpsError('already-exists', 'That farmer name is taken.');
    if (old && old.name.toLowerCase() !== name.toLowerCase()) tx.delete(nameDoc(old.name));
    tx.set(nameDoc(name), { uid: auth.uid });
    tx.set(ref, { name, legal, agreedAt: FieldValue.serverTimestamp() });
    return { name, legal };
  });
});

/** Deletes the player's login, farm and farmer name. The login goes first, so nothing can bring them back. */
export const leave = onCall({ region: 'europe-west2', maxInstances: 5 }, async ({ auth }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  await getAuth().deleteUser(auth.uid).catch(e => { if (e?.code !== 'auth/user-not-found') throw e; });
  const player = db.doc(`players/${auth.uid}`), name = (await player.get()).get('name') as string | undefined, bin = db.batch();
  bin.delete(db.doc(`farms/${auth.uid}`)); bin.delete(player);
  if (name) bin.delete(nameDoc(name));
  await bin.commit();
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
    const now = Date.now(), snap = await tx.get(ref), who = batch ? null : await tx.get(db.doc(`players/${auth.uid}`));
    if (!snap.exists) await stillHere(auth.uid);
    const save: Save = snap.exists ? readSave(snap.data() as Save) : { state: newGame(now, randomInt(2 ** 32)), seq: 0, client: '' };
    const reply: Reply = batch ? applyBatch(save, batch, now) : { state: save.state, seq: save.seq, now, rejected: [] };
    if (!snap.exists || reply.seq !== save.seq) tx.set(ref, { state: reply.state, seq: reply.seq, client: batch?.client ?? '' });
    return who ? { ...reply, player: who.exists ? { name: who.get('name'), legal: who.get('legal') } : null } : reply;
  });
});
