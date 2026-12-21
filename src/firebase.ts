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
  memoryLocalCache,
  doc,
  onSnapshot,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { AppData } from './types/finance';
import { getLedgerFingerprint, validateAndSanitizeAppData } from './utils/storage';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Use memoryLocalCache (local persistence is already managed reliably via localStorage + snapshots)
// to prevent IndexedDB multi-tab lease deadlocks inside iframes and suspended mobile PWA tabs.
function createFirestoreInstance(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId || undefined;
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: memoryLocalCache(),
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
const PULL_TIMEOUT_MS = 12000;
const PUSH_TIMEOUT_MS = 12000;
const TEST_TIMEOUT_MS = 8000;
export const FIRESTORE_QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

const FIRESTORE_REST_DB_ROOT = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(
  firebaseConfig.firestoreDatabaseId || '(default)'
)}/documents`;
const FIRESTORE_DOC_RESOURCE_NAME = `projects/${firebaseConfig.projectId}/databases/${
  firebaseConfig.firestoreDatabaseId || '(default)'
}/documents/financialLedgers/${LEDGER_DOC_ID}`;

let lastCloudFingerprint: string | null = null;
let saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let isInitialSyncCompleted = false;

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 3;
}

export function getCloudErrorDetail(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      const op = parsed.operationType ? String(parsed.operationType).toUpperCase() : 'OP';
      const path = parsed.path ? ` (${parsed.path})` : '';
      const email = parsed.authInfo?.email ? ` · ${parsed.authInfo.email}` : '';
      const verified =
        parsed.authInfo?.emailVerified === false ? ' · emailUnverified' : '';
      return `${op}${path}: ${parsed.error}${email}${verified}`;
    }
  } catch {
    // plain error string
  }
  return raw || 'Unknown sync error';
}

export function getReadableCloudErrorMessage(err: unknown, lang: 'bn' | 'en' = 'bn'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // plain error string
  }

  const lower = inner.toLowerCase();
  if (lower.includes('read timeout')) {
    return lang === 'bn'
      ? 'সার্ভার থেকে ডাটা পড়তে সময় বেশি লাগছে (Read Timeout)। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      : 'Cloud read timed out. Please check your connection and retry.';
  }
  if (lower.includes('write timeout')) {
    return lang === 'bn'
      ? 'সার্ভারে ডাটা পাঠাতে সময় বেশি লাগছে (Write Timeout)। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      : 'Cloud write timed out. Please check your connection and retry.';
  }
  if (lower.includes('timeout') || lower.includes('সময়') || lower.includes('সময়')) {
    return lang === 'bn'
      ? 'সার্ভারে সংযোগ করতে সময় বেশি লাগছে। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      : 'Cloud sync timed out. Please check your internet connection and retry.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return lang === 'bn'
      ? 'ইন্টারনেট বা সার্ভার সংযোগ পাওয়া যাচ্ছে না। লোকাল সেভ চালু আছে—পরে আবার সিঙ্ক করুন।'
      : 'Network/server unavailable. Local changes are saved—retry when online.';
  }
  if (
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('resource-exhausted') ||
    lower.includes('429')
  ) {
    return lang === 'bn'
      ? 'আজকের ফ্রি ক্লাউড রাইট লিমিট (Daily Free Write Quota) শেষ হয়ে গেছে। আপনার সব নতুন হিসাব এই ডিভাইসে (লোকালে) নিরাপদভাবে সেভ আছে। লিমিটটি আগামীকাল (Midnight Pacific) স্বয়ংক্রিয়ভাবে রিসেট হবে।'
      : 'Daily free Firestore write quota exceeded. All new changes are safely saved locally on this device and the quota resets automatically tomorrow (midnight Pacific).';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return lang === 'bn'
      ? 'ক্লাউড অ্যাক্সেস অনুমতি (Permission Denied) পাওয়া যায়নি। অনুগ্রহ করে সাইন-আউট করে আবার Google অ্যাকাউন্টে সাইন-ইন করুন।'
      : 'Permission denied. Please sign out and sign in again with the authorized Google account.';
  }
  if (lower.includes('1mb') || lower.includes('exceeds')) {
    return lang === 'bn'
      ? 'হিসাবের ডাটা আকার ক্লাউড সীমার (1MB) বেশি হয়ে গেছে। পুরোনো ব্যাকআপ সংরক্ষণ করুন।'
      : 'Ledger payload exceeds the 1MB Firestore document limit.';
  }
  return inner || (lang === 'bn' ? 'ক্লাউড সিঙ্ক ব্যর্থ হয়েছে। আবার চেষ্টা করুন।' : 'Cloud sync failed.');
}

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
  const errCode =
    error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? `[${(error as { code: string }).code}] `
      : '';
  const errMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: `${errCode}${errMsg}`,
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
    await withTimeout(
      getDocFromServer(doc(db, 'test', 'connection')),
      TEST_TIMEOUT_MS,
      'Connection check timed out'
    );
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

async function fetchWithAbortTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  timeoutMessage: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(timeoutMessage);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseFirestoreRestError(res: Response): Promise<Error> {
  let code = `http-${res.status}`;
  let message = `Firestore REST error (${res.status})`;
  try {
    const body = await res.json();
    if (body?.error) {
      if (typeof body.error.status === 'string') {
        code = body.error.status.toLowerCase();
      }
      if (typeof body.error.message === 'string') {
        message = body.error.message;
      }
    }
  } catch {
    // ignore JSON parse errors
  }
  const err = new Error(message) as Error & { code?: string; status?: number };
  err.code = code;
  err.status = res.status;
  return err;
}

function parseRestDocumentPayload(rawJson: any): {
  data: AppData | null;
  syncTime: Date;
} {
  let syncTime = new Date();
  const ts = rawJson?.fields?.updatedAt?.timestampValue || rawJson?.updateTime;
  if (typeof ts === 'string') {
    const parsedDate = new Date(ts);
    if (!Number.isNaN(parsedDate.getTime())) {
      syncTime = parsedDate;
    }
  }

  const payloadStr = rawJson?.fields?.payload?.stringValue;
  if (typeof payloadStr === 'string') {
    const parsedRaw = JSON.parse(payloadStr);
    const validated = validateAndSanitizeAppData(parsedRaw);
    return { data: validated, syncTime };
  }
  return { data: null, syncTime };
}

/**
 * Fetches the authoritative cloud ledger directly from the Firestore server via REST
 * (so quota/permission/network errors surface immediately instead of stalling on SDK backoff).
 */
export async function pullCloudLedgerFromServer(): Promise<{
  exists: boolean;
  data: AppData | null;
  syncTime: Date | null;
}> {
  const currentUser = auth.currentUser;
  if (!isAuthorizedCloudOwner(currentUser) || !currentUser) {
    throw new Error('ক্লাউড সিঙ্ক করতে আপনার অনুমোদিত Google অ্যাকাউন্টে সাইন-ইন করুন।');
  }

  const path = `financialLedgers/${LEDGER_DOC_ID}`;
  const url = `${FIRESTORE_REST_DB_ROOT}/${path}`;

  try {
    let token = await withTimeout(
      currentUser.getIdToken(),
      TEST_TIMEOUT_MS,
      'Cloud sync auth token timeout'
    );

    let res = await fetchWithAbortTimeout(
      url,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      },
      PULL_TIMEOUT_MS,
      'Cloud sync read timeout'
    );

    if (res.status === 401) {
      token = await withTimeout(
        currentUser.getIdToken(true),
        TEST_TIMEOUT_MS,
        'Cloud sync auth token timeout'
      );
      res = await fetchWithAbortTimeout(
        url,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        },
        PULL_TIMEOUT_MS,
        'Cloud sync read timeout'
      );
    }

    if (res.status === 404) {
      isInitialSyncCompleted = true;
      return { exists: false, data: null, syncTime: null };
    }

    if (!res.ok) {
      throw await parseFirestoreRestError(res);
    }

    const docJson = await res.json();
    const { data: validated, syncTime } = parseRestDocumentPayload(docJson);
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
              const serverState = await pullCloudLedgerFromServer();
              if (isDisposed) return;
              if (serverState.exists) {
                isInitialSyncCompleted = true;
                if (serverState.data) {
                  const fp = getLedgerFingerprint(serverState.data);
                  if (fp !== lastCloudFingerprint) {
                    lastCloudFingerprint = fp;
                    onDataReceived(serverState.data, serverState.syncTime || new Date());
                  }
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
    const rawJson = JSON.stringify(data);
    const sanitized = validateAndSanitizeAppData(JSON.parse(rawJson)) || data;
    const fingerprint = getLedgerFingerprint(sanitized);
    if (fingerprint === lastCloudFingerprint && !force) {
      return null;
    }

    const payloadString = JSON.stringify(sanitized);
    const byteLength = getUtf8ByteLength(payloadString);
    if (byteLength > MAX_PAYLOAD_BYTES) {
      const kb = Math.round(byteLength / 1024);
      console.warn(`Cloud ledger payload exceeds limit: ${byteLength} bytes`);
      throw new Error(`Cloud ledger payload exceeds 1MB Firestore document limit (${kb} KB).`);
    }

    lastCloudFingerprint = fingerprint;

    const commitUrl = `${FIRESTORE_REST_DB_ROOT}:commit`;
    const commitBody = JSON.stringify({
      writes: [
        {
          update: {
            name: FIRESTORE_DOC_RESOURCE_NAME,
            fields: {
              ledgerId: { stringValue: LEDGER_DOC_ID },
              ownerUid: { stringValue: user.uid },
              ownerEmail: { stringValue: user.email },
              payload: { stringValue: payloadString },
            },
          },
          updateTransforms: [
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    });

    let token = await withTimeout(
      user.getIdToken(),
      TEST_TIMEOUT_MS,
      'Cloud sync auth token timeout'
    );

    let res = await fetchWithAbortTimeout(
      commitUrl,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: commitBody,
      },
      PUSH_TIMEOUT_MS,
      'Cloud sync write timeout'
    );

    if (res.status === 401) {
      token = await withTimeout(
        user.getIdToken(true),
        TEST_TIMEOUT_MS,
        'Cloud sync auth token timeout'
      );
      res = await fetchWithAbortTimeout(
        commitUrl,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: commitBody,
        },
        PUSH_TIMEOUT_MS,
        'Cloud sync write timeout'
      );
    }

    if (!res.ok) {
      throw await parseFirestoreRestError(res);
    }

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
  }, force ? 50 : 1200);
}
