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

export type WorkspaceTokenRole = 'student' | 'teacher';

export interface WorkspaceAuthState {
  token: string | null;
  role: WorkspaceTokenRole | null;
}

export interface ClassroomAuthErrorInfo {
  isPolicyEnforced: boolean;
  isCancelled: boolean;
  message: string;
}

/** Least-privilege Classroom + Drive scopes for 7th-grade students (3 scopes) */
export const STUDENT_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/drive.file',
] as const;

/** Teacher-only Classroom + Drive scopes for publishing assignments & syncing draft grades (5 scopes) */
export const TEACHER_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/drive.file',
] as const;

/**
 * Clean basic Google Sign-In provider (ZERO Classroom/Drive scopes).
 * Prevents 400: policy_enforced on Family Link / Advanced Protection accounts during sign-in.
 */
const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory ONLY cache for Google Workspace OAuth access token & granted role (never stored in localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
let cachedWorkspaceRole: WorkspaceTokenRole | null = null;
let cachedWorkspaceUid: string | null = null;

const authStateListeners = new Set<(state: WorkspaceAuthState) => void>();
const tokenListeners = new Set<(token: string | null) => void>();

function setCachedWorkspaceAuth(
  nextToken: string | null,
  nextRole: WorkspaceTokenRole | null,
  nextUid: string | null = null,
) {
  cachedWorkspaceToken = nextToken;
  cachedWorkspaceRole = nextToken ? nextRole : null;
  cachedWorkspaceUid = nextToken ? nextUid : null;
  const snapshot: WorkspaceAuthState = {
    token: cachedWorkspaceToken,
    role: cachedWorkspaceRole,
  };
  for (const listener of authStateListeners) {
    listener(snapshot);
  }
  for (const listener of tokenListeners) {
    listener(cachedWorkspaceToken);
  }
}

onAuthStateChanged(auth, (user: User | null) => {
  if (!user || (cachedWorkspaceUid && user.uid !== cachedWorkspaceUid)) {
    setCachedWorkspaceAuth(null, null, null);
  }
});

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function getWorkspaceTokenRole(): WorkspaceTokenRole | null {
  return cachedWorkspaceRole;
}

export function clearWorkspaceAccessToken(): void {
  setCachedWorkspaceAuth(null, null, null);
}

export function subscribeWorkspaceAuth(
  listener: (state: WorkspaceAuthState) => void,
): () => void {
  authStateListeners.add(listener);
  listener({ token: cachedWorkspaceToken, role: cachedWorkspaceRole });
  return () => {
    authStateListeners.delete(listener);
  };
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
    return 'Політика безпеки Google (Family Link, Додатковий захист або шкільний домен) обмежила цей запит. Ви можете продовжити в автономному режимі та зберегти протокол (.json).';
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

export function classifyClassroomAuthError(
  error: unknown,
  role: WorkspaceTokenRole,
): ClassroomAuthErrorInfo {
  const lower = extractRawErrorText(error).toLowerCase();

  if (
    lower.includes('policy_enforced') ||
    lower.includes('admin_policy_enforced') ||
    lower.includes('access_denied') ||
    lower.includes('org_internal')
  ) {
    return {
      isPolicyEnforced: true,
      isCancelled: false,
      message:
        role === 'student'
          ? 'Google заблокував пряме підключення Google Classroom (помилка 400: policy_enforced) через політику дитячого акаунта Family Link або налаштування безпеки. Вашу роботу вже збережено — завантажте протокол (.json) і прикріпіть його у Classroom вручну.'
          : 'Google заблокував доступ до Classroom API (400: policy_enforced) через Додатковий захист Google або політику шкільного домену. Усі функції журналу, перевірки рубрики, CSV-відомості та друку A4 працюють без обмежень.',
    };
  }

  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return {
      isPolicyEnforced: false,
      isCancelled: true,
      message:
        role === 'student'
          ? 'Вікно підключення Google Classroom було закрито. Якщо Google показав «Помилка 400: policy_enforced» (акаунт Family Link або Додатковий захист), це стандартне обмеження Google — скористайтеся кнопкою «Завантажити протокол (.json)» нижче.'
          : 'Вікно підключення Google Classroom було закрито. Якщо Google показав «Помилка 400: policy_enforced» (Додатковий захист або шкільний домен), перегляньте варіанти обходу нижче — хмарний журнал і експорт CSV працюють без Classroom API.',
    };
  }

  if (lower.includes('popup-blocked')) {
    return {
      isPolicyEnforced: false,
      isCancelled: false,
      message:
        'Браузер заблокував спливаюче вікно авторизації Google Classroom. Дозвольте спливаючі вікна для цього сайту та спробуйте ще раз.',
    };
  }

  if (lower.includes('unauthorized-domain')) {
    return {
      isPolicyEnforced: false,
      isCancelled: false,
      message:
        'Цей домен ще не додано до списку дозволених у налаштуваннях Firebase Authentication.',
    };
  }

  return {
    isPolicyEnforced: false,
    isCancelled: false,
    message:
      role === 'student'
        ? 'Не вдалося підключити Google Classroom. Вашу роботу вже збережено — скористайтеся завантаженням протоколу (.json) нижче.'
        : 'Не вдалося отримати доступ до Google Classroom. Перевірте налаштування облікового запису Google або працюйте через хмарний журнал і CSV.',
  };
}

/**
 * Step 1: Basic Google Sign-In (ONLY openid/email/profile — no Classroom or Drive scopes).
 */
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, basicGoogleProvider);
  return {
    user: result.user,
  };
}

/**
 * Step 2: Explicit role-scoped incremental authorization for Google Classroom & Drive.
 */
export async function connectWorkspaceRole(role: WorkspaceTokenRole) {
  const scopedProvider = new GoogleAuthProvider();
  const scopes = role === 'teacher' ? TEACHER_WORKSPACE_SCOPES : STUDENT_WORKSPACE_SCOPES;
  for (const scope of scopes) {
    scopedProvider.addScope(scope);
  }

  const currentEmail = auth.currentUser?.email;
  scopedProvider.setCustomParameters(
    currentEmail
      ? { prompt: 'consent', login_hint: currentEmail }
      : { prompt: 'select_account consent' },
  );

  const result = await signInWithPopup(auth, scopedProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken ?? null;

  if (!accessToken) {
    throw new Error('Google не повернув токен доступу до Google Classroom. Спробуйте ще раз.');
  }

  setCachedWorkspaceAuth(accessToken, role, result.user.uid);
  return {
    user: result.user,
    accessToken,
    role,
  };
}

export async function signOutUser() {
  setCachedWorkspaceAuth(null, null, null);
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
