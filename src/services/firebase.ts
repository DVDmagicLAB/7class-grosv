import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

/**
 * Use experimentalAutoDetectLongPolling for reliable connectivity inside school proxies & iframes,
 * explicitly targeting the provisioned named Firestore database.
 */
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId || undefined,
);

export const auth = getAuth(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/drive.file',
] as const;

const googleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}
googleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory ONLY cache for Google Workspace OAuth access token (never stored in localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

function setCachedWorkspaceToken(nextToken: string | null) {
  cachedWorkspaceToken = nextToken;
  for (const listener of tokenListeners) {
    listener(cachedWorkspaceToken);
  }
}

onAuthStateChanged(auth, (user: User | null) => {
  if (!user) {
    setCachedWorkspaceToken(null);
  }
});

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken(): void {
  setCachedWorkspaceToken(null);
}

export function subscribeWorkspaceToken(listener: (token: string | null) => void): () => void {
  tokenListeners.add(listener);
  listener(cachedWorkspaceToken);
  return () => {
    tokenListeners.delete(listener);
  };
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
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function describeFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('quota exceeded')) {
    return 'Перевищено добову квоту хмарної бази даних. Збережіть резервну копію (.json) та передайте її вчителю.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Недостатньо прав доступу або робота вже була здана раніше. Збережіть резервну копію (.json) для вчителя.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Немає стабільного з’єднання з хмарним сервером. Збережіть резервну копію (.json) і спробуйте ще раз пізніше.';
  }
  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Вікно входу через Google було закрито до завершення авторизації.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Браузер заблокував спливаюче вікно входу Google. Дозвольте спливаючі вікна та спробуйте ще раз.';
  }
  if (lower.includes('unauthorized-domain')) {
    return 'Цей домен ще не додано до списку дозволених у налаштуваннях Firebase Authentication.';
  }
  return 'Не вдалося виконати операцію з хмарним сервером. Вашу чернетку збережено локально — скористайтеся резервною копією (.json).';
}

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    setCachedWorkspaceToken(credential.accessToken);
  }
  return {
    user: result.user,
    accessToken: credential?.accessToken ?? null,
  };
}

export async function signOutUser() {
  setCachedWorkspaceToken(null);
  return signOut(auth);
}

/** Startup connection verification to catch offline/config issues early */
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
    }
  }
}

void testConnection();
