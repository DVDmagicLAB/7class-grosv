import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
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

/**
 * Clean basic Google Sign-In provider (ZERO Classroom/Drive Workspace scopes).
 * Works reliably with Google Advanced Protection and Family Link accounts.
 */
const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({ prompt: 'select_account' });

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

function extractRawErrorText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    return `${typeof code === 'string' ? `${code} ` : ''}${error.message}`;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function describeFirestoreError(error: unknown): string {
  const lower = extractRawErrorText(error).toLowerCase();

  if (
    lower.includes('policy_enforced') ||
    lower.includes('admin_policy_enforced') ||
    lower.includes('access_denied')
  ) {
    return 'Політика безпеки Google обмежила вхід для цього облікового запису. Ви можете продовжити в автономному режимі та зберегти протокол (.json).';
  }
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

/** Basic Google Sign-In (ONLY openid/email/profile — zero Classroom or Drive scopes) */
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, basicGoogleProvider);
  return {
    user: result.user,
  };
}

export async function signOutUser() {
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
