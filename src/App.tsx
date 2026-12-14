import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArchiveModeView } from './components/ArchiveModeView';
import { ExamSheet } from './components/ExamSheet';
import { HeaderBar } from './components/HeaderBar';
import { PledgeCard } from './components/PledgeCard';
import { StudentProfileCard } from './components/StudentProfileCard';
import { StudentResultView } from './components/StudentResultView';
import { TeacherPanel } from './components/TeacherPanel';
import { TheoryStudio } from './components/TheoryStudio';
import {
  DEFAULT_TIMER_SECONDS,
  createEmptyAnswers,
  createZeroRubric,
} from './data/examData';
import { LICENSE_INFO, isTeacherAdminEmail } from './data/licenseInfo';
import {
  auth,
  classifyClassroomAuthError,
  connectWorkspaceRole,
  describeFirestoreError,
  signInWithGoogle,
  signOutUser,
  subscribeWorkspaceAuth,
  type ClassroomAuthErrorInfo,
  type WorkspaceAuthState,
} from './services/firebase';
import {
  createStudentSubmission,
  listClassroomAssignments,
  loadOwnSubmission,
  loadStudentProfile,
  saveStudentProfile,
} from './services/firestoreRepo';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  ExamAnswers,
  ExamDraftState,
  IntegrityMetrics,
  SheetFontScale,
  StudentProfileInput,
  StudentStep,
  SubmissionRecord,
  ThemeMode,
  TopTab,
} from './types/exam';
import {
  convertScoreToGrade,
  createJsonBackupPayload,
  evaluateAutoTasks,
  fnv1aHash,
  generateVariantCode,
  getAchievementLevel,
} from './utils/scoring';

const THEME_STORAGE_KEY = 'civic7_theme_v1';
const SCALE_STORAGE_KEY = 'civic7_sheet_scale_v1';
const DRAFT_PREFIX = 'civic7_draft_v1_';

function readInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readInitialScale(): SheetFontScale {
  try {
    const val = localStorage.getItem(SCALE_STORAGE_KEY);
    if (val === 'sm' || val === 'md' || val === 'lg') return val;
  } catch {}
  return 'md';
}

function getArchiveModeFlag(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('mode') === 'archive';
  } catch {
    return false;
  }
}

const CLASSROOM_CTX_STORAGE_KEY = 'civic7_classroom_ctx_v1';

function readInitialClassroomContext(): { courseId: string | null; workId: string | null } {
  try {
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get('courseId');
    const workId = params.get('workId');
    if (courseId || workId) {
      const ctx = { courseId: courseId || null, workId: workId || null };
      sessionStorage.setItem(CLASSROOM_CTX_STORAGE_KEY, JSON.stringify(ctx));
      return ctx;
    }
    const stored = sessionStorage.getItem(CLASSROOM_CTX_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as { courseId?: string | null; workId?: string | null };
      return {
        courseId: parsed.courseId || null,
        workId: parsed.workId || null,
      };
    }
  } catch {}
  return { courseId: null, workId: null };
}

export default function App() {
  const isArchiveMode = getArchiveModeFlag();
  const [classroomContext] = useState(readInitialClassroomContext);

  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [fontScale, setFontScale] = useState<SheetFontScale>(readInitialScale);
  const [activeTab, setActiveTab] = useState<TopTab>('student');

  // Auth & in-memory role-scoped Workspace token state
  const [user, setUser] = useState<User | null>(null);
  const [workspaceAuth, setWorkspaceAuth] = useState<WorkspaceAuthState>({
    token: null,
    role: null,
  });
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [studentClassroomError, setStudentClassroomError] = useState<ClassroomAuthErrorInfo | null>(
    null,
  );
  const [teacherClassroomError, setTeacherClassroomError] = useState<ClassroomAuthErrorInfo | null>(
    null,
  );
  const [publishedAssignments, setPublishedAssignments] = useState<ClassroomAssignmentRecord[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Student workflow state
  const [studentStep, setStudentStep] = useState<StudentStep>('profile');
  const [autonomousMode, setAutonomousMode] = useState(false);
  const [profile, setProfile] = useState<StudentProfileInput>({
    fullName: '',
    className: '7-А',
    adaptedMode: false,
  });
  const [variantCode, setVariantCode] = useState<string>(() =>
    generateVariantCode(`guest_${Date.now()}`),
  );
  const [pledgeAcceptedAt, setPledgeAcceptedAt] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(DEFAULT_TIMER_SECONDS);
  const [answers, setAnswers] = useState<ExamAnswers>(createEmptyAnswers);
  const [integrity, setIntegrity] = useState<IntegrityMetrics>({
    tabSwitches: 0,
    awaySeconds: 0,
    pasteAttempts: 0,
  });

  const [savedDraft, setSavedDraft] = useState<ExamDraftState | null>(null);
  const [submission, setSubmission] = useState<SubmissionRecord | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const awayStartRef = useRef<number | null>(null);

  // Role-based hiding of Teacher Panel when a non-admin student signs in
  const isAdmin = Boolean(user && user.emailVerified && isTeacherAdminEmail(user.email));
  const canAccessTeacherTab = !user || isAdmin;

  useEffect(() => {
    if (user && !isAdmin && activeTab === 'teacher') {
      setActiveTab('student');
    }
  }, [user, isAdmin, activeTab]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  // Persist font scale
  useEffect(() => {
    try {
      localStorage.setItem(SCALE_STORAGE_KEY, fontScale);
    } catch {}
  }, [fontScale]);

  const ownerDraftKey = `${DRAFT_PREFIX}${user?.uid || 'autonomous'}`;

  // Subscribe to in-memory role-scoped Google Workspace OAuth token
  useEffect(() => {
    return subscribeWorkspaceAuth(setWorkspaceAuth);
  }, []);

  // Subscribe to Firebase Auth & hydrate student profile / existing submission
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setProfileError(null);

      if (nextUser) {
        setAutonomousMode(false);
        setVariantCode(generateVariantCode(nextUser.uid));

        // Load saved profile, existing submission, and published Classroom assignments from Firestore
        try {
          const [loadedProfile, loadedSub, loadedAssignments] = await Promise.all([
            loadStudentProfile(nextUser.uid),
            loadOwnSubmission(nextUser.uid),
            listClassroomAssignments().catch(() => [] as ClassroomAssignmentRecord[]),
          ]);

          setPublishedAssignments(loadedAssignments);

          if (loadedProfile) {
            setProfile(loadedProfile);
          } else if (nextUser.displayName) {
            setProfile((prev) => ({
              ...prev,
              fullName: prev.fullName || nextUser.displayName || '',
            }));
          }

          if (loadedSub) {
            setSubmission(loadedSub);
            setStudentStep('result');
          } else {
            setSubmission(null);
          }
        } catch (err) {
          console.error('Hydration warning:', err);
        }
      } else {
        setSubmission(null);
        setPublishedAssignments([]);
      }
    });
    return unsubscribe;
  }, []);

  // Load saved localStorage draft when owner key changes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(ownerDraftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ExamDraftState;
        if (parsed && parsed.answers && parsed.startedAt) {
          setSavedDraft(parsed);
          return;
        }
      }
    } catch {}
    setSavedDraft(null);
  }, [ownerDraftKey]);

  const persistDraft = useCallback(
    (override?: Partial<ExamDraftState>) => {
      const payload: ExamDraftState = {
        schemaVersion: '1.1',
        ownerKey: ownerDraftKey,
        profile,
        autonomousMode,
        variantCode,
        pledgeAcceptedAt,
        startedAt,
        remainingSec,
        answers,
        integrity,
        step: studentStep,
        ...override,
      };
      try {
        localStorage.setItem(ownerDraftKey, JSON.stringify(payload));
      } catch {}
    },
    [
      ownerDraftKey,
      profile,
      autonomousMode,
      variantCode,
      pledgeAcceptedAt,
      startedAt,
      remainingSec,
      answers,
      integrity,
      studentStep,
    ],
  );

  // Persist draft whenever exam answers/state change during active exam
  useEffect(() => {
    if (studentStep === 'exam' && startedAt) {
      persistDraft();
    }
  }, [studentStep, startedAt, answers, integrity, remainingSec, persistDraft]);

  // Calm 1-second timer tick during standard (non-adapted) exam
  useEffect(() => {
    if (studentStep !== 'exam' || profile.adaptedMode) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [studentStep, profile.adaptedMode]);

  // Silent focus/visibility logger (>= 2 seconds away threshold) during active exam
  useEffect(() => {
    if (studentStep !== 'exam') return;

    const markAwayStart = () => {
      if (awayStartRef.current === null) {
        awayStartRef.current = Date.now();
      }
    };

    const markAwayEnd = () => {
      if (awayStartRef.current !== null) {
        const elapsedSec = Math.round((Date.now() - awayStartRef.current) / 1000);
        awayStartRef.current = null;
        if (elapsedSec >= 2) {
          setIntegrity((prev) => ({
            ...prev,
            tabSwitches: prev.tabSwitches + 1,
            awaySeconds: prev.awaySeconds + elapsedSec,
          }));
        }
      }
    };

    const onVis = () => {
      if (document.hidden) markAwayStart();
      else markAwayEnd();
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', markAwayStart);
    window.addEventListener('focus', markAwayEnd);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', markAwayStart);
      window.removeEventListener('focus', markAwayEnd);
    };
  }, [studentStep]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setProfileError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setProfileError(describeFirestoreError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConnectStudentClassroom = async () => {
    setWorkspaceBusy(true);
    setStudentClassroomError(null);
    try {
      await connectWorkspaceRole('student');
    } catch (err) {
      setStudentClassroomError(classifyClassroomAuthError(err, 'student'));
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleConnectTeacherClassroom = async () => {
    setWorkspaceBusy(true);
    setTeacherClassroomError(null);
    try {
      await connectWorkspaceRole('teacher');
    } catch (err) {
      setTeacherClassroomError(classifyClassroomAuthError(err, 'teacher'));
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      setStudentClassroomError(null);
      setTeacherClassroomError(null);
      setStudentStep('profile');
      setSubmission(null);
      setActiveTab('student');
    } finally {
      setAuthBusy(false);
    }
  };

  const validateProfile = (): boolean => {
    const cleanName = profile.fullName.trim();
    if (cleanName.length < 2) {
      setProfileError('Введіть прізвище та ім’я учня / учениці (щонайменше 2 символи).');
      return false;
    }
    if (!user && !autonomousMode) {
      setProfileError('Увійдіть через Google або позначте «Автономний режим (без Google)».');
      return false;
    }
    setProfileError(null);
    return true;
  };

  const handleProceedToPledge = async () => {
    if (!validateProfile()) return;

    if (user) {
      try {
        await saveStudentProfile(user.uid, profile);
      } catch (err) {
        setProfileError(describeFirestoreError(err));
        return;
      }
      setVariantCode(generateVariantCode(user.uid));
    } else {
      const seed = `${profile.fullName.trim()}:${profile.className}:${Date.now()}`;
      setVariantCode(generateVariantCode(seed));
    }

    setStudentStep('pledge');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAcceptPledgeAndStart = () => {
    const nowIso = new Date().toISOString();
    const freshAnswers = createEmptyAnswers();
    const freshIntegrity: IntegrityMetrics = { tabSwitches: 0, awaySeconds: 0, pasteAttempts: 0 };

    setPledgeAcceptedAt(nowIso);
    setStartedAt(nowIso);
    setRemainingSec(DEFAULT_TIMER_SECONDS);
    setAnswers(freshAnswers);
    setIntegrity(freshIntegrity);
    setSubmitError(null);
    setStudentStep('exam');

    persistDraft({
      pledgeAcceptedAt: nowIso,
      startedAt: nowIso,
      remainingSec: DEFAULT_TIMER_SECONDS,
      answers: freshAnswers,
      integrity: freshIntegrity,
      step: 'exam',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeDraft = () => {
    if (!savedDraft) return;
    setProfile(savedDraft.profile);
    setAutonomousMode(savedDraft.autonomousMode);
    setVariantCode(savedDraft.variantCode);
    setPledgeAcceptedAt(savedDraft.pledgeAcceptedAt);
    setStartedAt(savedDraft.startedAt);
    setRemainingSec(savedDraft.remainingSec);
    setAnswers(savedDraft.answers);
    setIntegrity(savedDraft.integrity);
    setStudentStep('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildCurrentSubmissionObject = (): Omit<SubmissionRecord, 'createdAt' | 'updatedAt'> => {
    const finIso = new Date().toISOString();
    const startIso = startedAt || finIso;
    const durationMin = Math.max(
      1,
      Math.round((new Date(finIso).getTime() - new Date(startIso).getTime()) / 60000),
    );
    const evalRes = evaluateAutoTasks(answers);
    const grade = convertScoreToGrade(evalRes.autoScore, evalRes.isCompletelyEmpty);

    const uid =
      user?.uid ||
      `offline_${fnv1aHash(`${profile.fullName.trim()}:${profile.className}:${startIso}`).toString(16)}`;

    return {
      uid,
      fullName: profile.fullName.trim().slice(0, 140),
      className: profile.className,
      adaptedMode: profile.adaptedMode,
      timerMinutes: 45,
      status: 'submitted',
      schemaVersion: '1.1',
      variantCode,
      source: user ? 'cloud' : 'json-import',
      pledgeAcceptedAt: pledgeAcceptedAt || startIso,
      startedAt: startIso,
      finishedAt: finIso,
      durationMin,
      answers,
      autoScore: evalRes.autoScore,
      manualScore: 0,
      totalScore: evalRes.autoScore,
      finalGrade: grade,
      achievementLevel: getAchievementLevel(grade),
      rubric: createZeroRubric(),
      teacherComment: '',
      integrity,
    };
  };

  const triggerJsonDownload = (sub: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>) => {
    const payload = createJsonBackupPayload(sub);
    const safeName = (sub.fullName || 'student').replace(/[^a-zA-Zа-яА-ЯіІїЇєЄ0-9_-]+/g, '_');
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `protokol_GO7_sem1_${safeName}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleSubmitExam = async () => {
    setSubmitting(true);
    setSubmitError(null);
    const candidate = buildCurrentSubmissionObject();

    if (user && !autonomousMode) {
      try {
        const saved = await createStudentSubmission(candidate);
        setSubmission(saved);
        try {
          localStorage.removeItem(ownerDraftKey);
        } catch {}
        setSavedDraft(null);
        setStudentStep('result');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        setSubmitError(describeFirestoreError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Autonomous mode submission (local result + JSON export)
    setSubmission(candidate);
    try {
      localStorage.removeItem(ownerDraftKey);
    } catch {}
    setSavedDraft(null);
    setStudentStep('result');
    setSubmitting(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const examLocked = studentStep === 'exam' || studentStep === 'pledge';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F1] text-[#141B29] dark:bg-[#0E121A] dark:text-[#F3F0E8]">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab === 'teacher' && !canAccessTeacherTab) return;
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        canAccessTeacherTab={canAccessTeacherTab}
        user={user}
        authBusy={authBusy}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        theme={theme}
        onThemeChange={setTheme}
        studentStep={studentStep}
        examLocked={examLocked}
        onSelectStep={(step) => {
          if (examLocked) return;
          setStudentStep(step);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        hasSubmission={Boolean(submission)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {isArchiveMode ? (
          <ArchiveModeView />
        ) : activeTab === 'teacher' && canAccessTeacherTab ? (
          <TeacherPanel
            user={user}
            workspaceToken={workspaceAuth.role === 'teacher' ? workspaceAuth.token : null}
            authBusy={authBusy}
            workspaceBusy={workspaceBusy}
            classroomConnectError={teacherClassroomError}
            onSignIn={handleSignIn}
            onConnectClassroom={handleConnectTeacherClassroom}
          />
        ) : !authReady ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
            Ініціалізація освітнього середовища…
          </div>
        ) : studentStep === 'profile' ? (
          <StudentProfileCard
            user={user}
            authBusy={authBusy}
            onSignIn={handleSignIn}
            classroomContext={classroomContext}
            classroomAssignmentTitle={
              publishedAssignments.find(
                (a) =>
                  (classroomContext.workId && a.courseWorkId === classroomContext.workId) ||
                  (classroomContext.courseId && a.courseId === classroomContext.courseId),
              )?.title || null
            }
            profile={profile}
            onProfileChange={setProfile}
            autonomousMode={autonomousMode}
            onAutonomousChange={setAutonomousMode}
            hasSavedDraft={Boolean(savedDraft)}
            hasSubmittedWork={Boolean(submission)}
            validationError={profileError}
            onProceedToPledge={handleProceedToPledge}
            onResumeDraft={handleResumeDraft}
            onOpenTheory={() => {
              setStudentStep('theory');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenResult={() => {
              if (submission) setStudentStep('result');
            }}
          />
        ) : studentStep === 'theory' ? (
          <TheoryStudio
            onBackToProfile={() => {
              setStudentStep('profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartExamFromTheory={() => {
              if (validateProfile()) {
                void handleProceedToPledge();
              } else {
                setStudentStep('profile');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            hasSubmission={Boolean(submission)}
          />
        ) : studentStep === 'pledge' ? (
          <PledgeCard
            profile={profile}
            variantCode={variantCode}
            autonomousMode={!user || autonomousMode}
            onBack={() => setStudentStep('profile')}
            onAcceptAndStart={handleAcceptPledgeAndStart}
          />
        ) : studentStep === 'exam' ? (
          <ExamSheet
            profile={profile}
            variantCode={variantCode}
            answers={answers}
            remainingSec={remainingSec}
            fontScale={fontScale}
            onFontScaleChange={setFontScale}
            onAnswersChange={setAnswers}
            onPasteBlocked={() =>
              setIntegrity((prev) => ({ ...prev, pasteAttempts: prev.pasteAttempts + 1 }))
            }
            onDownloadDraftBackup={() => triggerJsonDownload(buildCurrentSubmissionObject())}
            onSubmitWork={handleSubmitExam}
            submitting={submitting}
            submitError={submitError}
          />
        ) : submission ? (
          <StudentResultView
            submission={submission}
            isAutonomous={!user || autonomousMode}
            user={user}
            workspaceToken={workspaceAuth.role === 'student' ? workspaceAuth.token : null}
            authBusy={workspaceBusy}
            classroomConnectError={studentClassroomError}
            onConnectWorkspace={handleConnectStudentClassroom}
            classroomContext={classroomContext}
            publishedAssignments={publishedAssignments}
            onTurnedInClassroom={(sync: ClassroomSyncInfo) =>
              setSubmission((prev) => (prev ? { ...prev, classroomSync: sync } : prev))
            }
            onDownloadJson={() => triggerJsonDownload(submission)}
            onOpenTheory={() => {
              setStudentStep('theory');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : null}
      </main>

      {/* Quiet copyright footer without exposed admin email */}
      <footer className="no-print border-t border-[#E5DFD3] dark:border-[#263145] bg-[#F3EFE6]/70 dark:bg-[#131823]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5A6475] dark:text-[#9CA3AF]">
          <span>{LICENSE_INFO.shortFooterNotice}</span>
          <span>Громадянська освіта · 7 клас · І семестр (§ 1–7)</span>
        </div>
      </footer>
    </div>
  );
}
