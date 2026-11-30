import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  onSnapshot,
  setDoc,
  getDocFromServer,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { AppData } from './types/finance';
import { getLedgerFingerprint, validateAndSanitizeAppData } from './utils/storage';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize Firestore with exact Database ID + resilient auto-detected long polling for mobile networks
function createFirestoreInstance(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId || undefined;
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      dbId
    );
  } catch {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();

// Initialize Firebase Auth & persistent local session for Mobile PWA + Desktop
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback handled automatically by Firebase Auth
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const AUTHORIZED_OWNER_EMAIL = 'juwel199431@gmail.com';
const LEDGER_DOC_ID = 'main';
const MAX_PAYLOAD_BYTES = 980000; // Strict boundary matching firebase-blueprint.json

let lastCloudFingerprint: string | null = null;
let saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let isInitialSyncCompleted = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

export function buildFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): Error {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error: ', serialized);
  return new Error(serialized);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  throw buildFirestoreError(error, operationType, path);
}

// Validate connection to Firestore on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function isAuthorizedCloudOwner(user: User | null): boolean {
  if (!user) return false;
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === AUTHORIZED_OWNER_EMAIL.toLowerCase()
  );
}

export async function signInCloudWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  if (!isAuthorizedCloudOwner(result.user)) {
    const email = result.user.email || 'Unknown';
    await signOut(auth);
    throw new Error(
      `অননুমোদিত অ্যাকাউন্ট (${email})! ক্লাউড লেজার শুধুমাত্র ${AUTHORIZED_OWNER_EMAIL}-এর জন্য সংরক্ষিত।`
    );
  }
  return result.user;
}

export async function signOutCloud(): Promise<void> {
  if (saveDebounceTimer) {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = null;
  }
  isInitialSyncCompleted = false;
  lastCloudFingerprint = null;
  await signOut(auth);
}

export function subscribeToAuthChanges(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && !isAuthorizedCloudOwner(user)) {
      // Immediately sign out unauthorized Google accounts before any Firestore access
      signOut(auth).catch(() => {});
      callback(null);
      return;
    }
    callback(user);
  });
}

function parseSnapshotPayload(rawDoc: Record<string, unknown> | undefined): {
  data: AppData | null;
  syncTime: Date;
} {
  let syncTime = new Date();
  const rawUpdatedAt = rawDoc?.updatedAt as { toDate?: () => Date } | undefined;
  if (rawUpdatedAt && typeof rawUpdatedAt.toDate === 'function') {
    syncTime = rawUpdatedAt.toDate();
  }

  if (rawDoc && typeof rawDoc.payload === 'string') {
    const parsedRaw = JSON.parse(rawDoc.payload);
    const validated = validateAndSanitizeAppData(parsedRaw);
    return { data: validated, syncTime };
  }
  return { data: null, syncTime };
}

/**
 * Fetches the authoritative cloud ledger directly from the Firestore server (bypassing local cache).
 */
export async function pullCloudLedgerFromServer(): Promise<{
  exists: boolean;
  data: AppData | null;
  syncTime: Date | null;
}> {
  const currentUser = auth.currentUser;
  if (!isAuthorizedCloudOwner(currentUser)) {
    throw new Error('ক্লাউড সিঙ্ক করতে আপনার অনুমোদিত Google অ্যাকাউন্টে সাইন-ইন করুন।');
  }

  const path = `financialLedgers/${LEDGER_DOC_ID}`;
  try {
    const ledgerRef = doc(db, 'financialLedgers', LEDGER_DOC_ID);
    const serverSnap = await getDocFromServer(ledgerRef);

    if (!serverSnap.exists()) {
      isInitialSyncCompleted = true;
      return { exists: false, data: null, syncTime: null };
    }

    const { data: validated, syncTime } = parseSnapshotPayload(serverSnap.data());
    isInitialSyncCompleted = true;

    if (validated) {
      lastCloudFingerprint = getLedgerFingerprint(validated);
      return { exists: true, data: validated, syncTime };
    }

    return { exists: true, data: null, syncTime };
  } catch (err) {
    throw buildFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * Subscribe to real-time changes from the owner-locked cloud ledger.
 * Strictly requires verified owner authentication.
 */
export function subscribeToCloudLedger(
  onDataReceived: (cloudData: AppData, syncTime: Date) => void,
  onInitialEmpty?: () => void,
  onError?: (err: Error) => void
): () => void {
  const currentUser = auth.currentUser;
  if (!isAuthorizedCloudOwner(currentUser)) {
    isInitialSyncCompleted = false;
    return () => {};
  }

  let isDisposed = false;
  const path = `financialLedgers/${LEDGER_DOC_ID}`;

  try {
    const ledgerRef = doc(db, 'financialLedgers', LEDGER_DOC_ID);

    const unsubscribe = onSnapshot(
      ledgerRef,
      async (docSnap) => {
        if (isDisposed) return;

        if (!docSnap.exists()) {
          // CRITICAL: Never trust an offline cache miss before checking the live server,
          // otherwise a mobile device starting offline/stale could overwrite the cloud ledger!
          if (docSnap.metadata.fromCache) {
            try {
              const serverSnap = await getDocFromServer(ledgerRef);
              if (isDisposed) return;
              if (serverSnap.exists()) {
                isInitialSyncCompleted = true;
                try {
                  const { data: validated, syncTime } = parseSnapshotPayload(serverSnap.data());
                  if (validated) {
                    const fp = getLedgerFingerprint(validated);
                    if (fp !== lastCloudFingerprint) {
                      lastCloudFingerprint = fp;
                      onDataReceived(validated, syncTime);
                    }
                  }
                } catch (parseErr) {
                  console.error('Failed to parse server ledger payload:', parseErr);
                }
                return;
              }
            } catch {
              // Server unreachable right now; keep waiting for live snapshot
              return;
            }
          }

          isInitialSyncCompleted = true;
          if (onInitialEmpty) {
            onInitialEmpty();
          }
          return;
        }

        isInitialSyncCompleted = true;

        try {
          const { data: validated, syncTime } = parseSnapshotPayload(docSnap.data());
          if (validated) {
            const incomingFingerprint = getLedgerFingerprint(validated);
            if (incomingFingerprint === lastCloudFingerprint) {
              return;
            }
            lastCloudFingerprint = incomingFingerprint;
            onDataReceived(validated, syncTime);
          }
        } catch (parseErr) {
          console.error('Failed to parse cloud ledger payload:', parseErr);
        }
      },
      (error) => {
        if (isDisposed) return;
        const structuredErr = buildFirestoreError(error, OperationType.GET, path);
        isInitialSyncCompleted = true;
        if (onError) onError(structuredErr);
      }
    );

    return () => {
      isDisposed = true;
      unsubscribe();
    };
  } catch (err) {
    const structuredErr = buildFirestoreError(err, OperationType.GET, path);
    isInitialSyncCompleted = true;
    if (onError) onError(structuredErr);
    return () => {};
  }
}

export function cancelPendingCloudPush(): void {
  if (saveDebounceTimer) {
    clearTimeout(saveDebounceTimer);
    saveDebounceTimer = null;
  }
}

/**
 * Immediately uploads the given ledger snapshot to Firestore and resolves when persisted.
 */
export async function pushToCloudLedgerNow(
  data: AppData,
  force: boolean = false
): Promise<Date | null> {
  const user = auth.currentUser;
  if (!isAuthorizedCloudOwner(user) || !user?.email) {
    return null;
  }

  cancelPendingCloudPush();

  const path = `financialLedgers/${LEDGER_DOC_ID}`;
  const prevFingerprint = lastCloudFingerprint;

  try {
    const fingerprint = getLedgerFingerprint(data);
    if (fingerprint === lastCloudFingerprint && !force) {
      return null;
    }

    const payloadString = JSON.stringify(data);
    if (payloadString.length > MAX_PAYLOAD_BYTES) {
      throw new Error('Cloud ledger payload exceeds 1MB Firestore document limit.');
    }

    lastCloudFingerprint = fingerprint;
    const ledgerRef = doc(db, 'financialLedgers', LEDGER_DOC_ID);

    await setDoc(
      ledgerRef,
      {
        ledgerId: LEDGER_DOC_ID,
        ownerUid: user.uid,
        ownerEmail: user.email,
        payload: payloadString,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return new Date();
  } catch (err) {
    // Roll back fingerprint on failure so future retries aren't skipped
    lastCloudFingerprint = prevFingerprint;
    throw buildFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Save validated data to the owner-locked cloud ledger document with debounce.
 */
export function pushToCloudLedger(
  data: AppData,
  force: boolean = false,
  onError?: (err: Error) => void,
  onSuccess?: (syncTime: Date) => void
): void {
  const currentUser = auth.currentUser;
  if (!isAuthorizedCloudOwner(currentUser) || !currentUser?.email) {
    return;
  }

  if (saveDebounceTimer) {
    clearTimeout(saveDebounceTimer);
  }

  if (!isInitialSyncCompleted && !force) {
    return;
  }

  saveDebounceTimer = setTimeout(async () => {
    saveDebounceTimer = null;
    try {
      const syncTime = await pushToCloudLedgerNow(data, force);
      if (syncTime && onSuccess) {
        onSuccess(syncTime);
      }
    } catch (err) {
      if (onError) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  }, force ? 50 : 450);
}
