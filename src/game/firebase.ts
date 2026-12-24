import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestoreCompat();
export const auth = getAuth(app);

import { getFirestore } from 'firebase/firestore';
function getFirestoreCompat() {
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export interface CloudUserProfile {
  userId: string;
  displayName: string;
  email?: string;
  provider: 'email' | 'google';
  teamName: string;
  friendCode: string;
}

export interface FriendEntry {
  ownerId: string;
  friendId: string;
  displayName: string;
  teamName: string;
  ovr: number;
}

export interface CloudChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  clubCode?: string;
  createdAtMs: number;
}

export function generateFriendCode(seed: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    h = Math.imul(h ^ (i + 17), 16777619);
    code += chars[Math.abs(h) % chars.length];
  }
  return code;
}

export function makeConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGooglePopup() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signUpWithEmail(displayName: string, email: string, password: string) {
  const cleanName = displayName.trim().slice(0, 40) || 'Player';
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: cleanName });
  return cred.user;
}

export async function signInWithEmail(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendResetPasswordEmail(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase() {
  await signOut(auth);
}

export async function ensureUserProfileAndCode(
  user: User,
  provider: 'email' | 'google',
  teamName: string,
  ovr: number,
  displayNameOverride?: string,
): Promise<CloudUserProfile> {
  const userPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const data = snap.data() as CloudUserProfile;
      // Keep friendCode lookup fresh
      await setDoc(
        doc(db, 'friendCodes', data.friendCode),
        {
          userId: user.uid,
          code: data.friendCode,
          displayName: (data.displayName || 'Player').slice(0, 40),
          teamName: ((teamName || data.teamName).trim() || 'MY TEAM').slice(0, 30),
          ovr: Math.max(40, Math.min(125, Math.round(ovr))),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      return data;
    }

    const displayName = (
      displayNameOverride?.trim() ||
      user.displayName?.trim() ||
      user.email?.split('@')[0]?.trim() ||
      'Player'
    ).slice(0, 40);
    const friendCode = generateFriendCode(user.uid);
    const cleanTeam = (teamName.trim() || 'MY TEAM').slice(0, 30);

    const profilePayload: Record<string, unknown> = {
      userId: user.uid,
      displayName,
      provider,
      teamName: cleanTeam,
      friendCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.email) {
      profilePayload.email = user.email.slice(0, 120);
    }

    await setDoc(doc(db, 'users', user.uid), profilePayload);
    await setDoc(doc(db, 'friendCodes', friendCode), {
      userId: user.uid,
      code: friendCode,
      displayName,
      teamName: cleanTeam,
      ovr: Math.max(40, Math.min(125, Math.round(ovr))),
      updatedAt: serverTimestamp(),
    });

    return {
      userId: user.uid,
      displayName,
      email: user.email ?? undefined,
      provider,
      teamName: cleanTeam,
      friendCode,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function saveProgressToCloud(userId: string, payload: Record<string, unknown>): Promise<void> {
  const path = `users/${userId}/save/fc27`;
  try {
    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) cleanPayload[k] = v;
    }
    await setDoc(doc(db, 'users', userId, 'save', 'fc27'), {
      ...cleanPayload,
      ownerId: userId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadProgressFromCloud(userId: string): Promise<Record<string, unknown> | null> {
  const path = `users/${userId}/save/fc27`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'save', 'fc27'));
    if (!snap.exists()) return null;
    return snap.data() as Record<string, unknown>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function addFriendByCode(
  userId: string,
  rawCode: string,
): Promise<{ ok: boolean; message: string; friend?: FriendEntry }> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,10}$/.test(code)) {
    return { ok: false, message: 'Enter a valid 6-character Friend Code (letters & numbers).' };
  }
  const codePath = `friendCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'friendCodes', code));
    if (!snap.exists()) {
      return { ok: false, message: `No player found with code "${code}".` };
    }
    const target = snap.data() as { userId: string; displayName: string; teamName: string; ovr: number };
    if (target.userId === userId) {
      return { ok: false, message: "That's your own Friend Code!" };
    }
    const entry: FriendEntry = {
      ownerId: userId,
      friendId: target.userId,
      displayName: target.displayName.slice(0, 40),
      teamName: target.teamName.slice(0, 30),
      ovr: Math.max(40, Math.min(125, Math.round(target.ovr || 80))),
    };
    await setDoc(doc(db, 'users', userId, 'friends', target.userId), {
      ...entry,
      createdAt: serverTimestamp(),
    });
    return { ok: true, message: `Added ${entry.displayName} as a friend!`, friend: entry };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, codePath);
  }
}

export async function listFriends(userId: string): Promise<FriendEntry[]> {
  const path = `users/${userId}/friends`;
  try {
    const q = query(collection(db, 'users', userId, 'friends'), where('ownerId', '==', userId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as FriendEntry;
      return {
        ownerId: data.ownerId,
        friendId: data.friendId,
        displayName: data.displayName,
        teamName: data.teamName,
        ovr: data.ovr,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function removeFriend(userId: string, friendId: string): Promise<void> {
  const path = `users/${userId}/friends/${friendId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'friends', friendId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeFriendMessages(
  userId: string,
  friendId: string,
  onMessages: (msgs: CloudChatMessage[]) => void,
) {
  const convId = makeConversationId(userId, friendId);
  const path = `conversations/${convId}/messages`;
  const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAt', 'asc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudChatMessage[] = snap.docs.map((d) => {
        const data = d.data() as {
          senderId: string;
          senderName: string;
          text: string;
          clubCode?: string;
          createdAt?: { toMillis?: () => number };
        };
        return {
          id: d.id,
          senderId: data.senderId,
          senderName: data.senderName,
          text: data.text,
          clubCode: data.clubCode,
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
        };
      });
      onMessages(list);
    },
    (error) => {
      // Conversation may not exist yet before first message — silently treat as empty thread
      if (error.message.includes('Missing or insufficient permissions')) {
        onMessages([]);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendFriendMessage(
  userId: string,
  senderName: string,
  friendId: string,
  rawText: string,
  clubCode?: string,
): Promise<void> {
  const text = rawText.trim().slice(0, 400);
  if (!text) return;
  const convId = makeConversationId(userId, friendId);
  const [participantA, participantB] = [userId, friendId].sort();
  const convRef = doc(db, 'conversations', convId);
  const msgRef = doc(collection(db, 'conversations', convId, 'messages'));
  const path = `conversations/${convId}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      convRef,
      {
        participantA,
        participantB,
        lastMessage: text.slice(0, 300),
        lastSenderId: userId,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    batch.set(msgRef, {
      senderId: userId,
      senderName: senderName.trim().slice(0, 40) || 'Manager',
      text,
      ...(clubCode ? { clubCode: clubCode.slice(0, 8) } : {}),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeGlobalChat(onMessages: (msgs: CloudChatMessage[]) => void) {
  const path = 'globalChat';
  const q = query(collection(db, 'globalChat'), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onMessages(
        snap.docs.map((d) => {
          const data = d.data() as {
            senderId: string;
            senderName: string;
            text: string;
            clubCode?: string;
            createdAt?: { toMillis?: () => number };
          };
          return {
            id: d.id,
            senderId: data.senderId,
            senderName: data.senderName,
            text: data.text,
            clubCode: data.clubCode,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        }),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function sendGlobalMessage(
  userId: string,
  senderName: string,
  rawText: string,
  clubCode?: string,
): Promise<void> {
  const text = rawText.trim().slice(0, 300);
  if (!text) return;
  const path = 'globalChat';
  try {
    const msgRef = doc(collection(db, 'globalChat'));
    await setDoc(msgRef, {
      senderId: userId,
      senderName: senderName.trim().slice(0, 40) || 'Manager',
      text,
      ...(clubCode ? { clubCode: clubCode.slice(0, 8) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
