import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  Info,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  ClassroomApiError,
  listStudentCourses,
  turnInStudentProtocol,
  type ClassroomCourse,
} from '../services/classroomApi';
import {
  clearWorkspaceAccessToken,
  type ClassroomAuthErrorInfo,
} from '../services/firebase';
import { attachStudentClassroomSync } from '../services/firestoreRepo';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  SubmissionRecord,
} from '../types/exam';
import { createJsonBackupPayload } from '../utils/scoring';
import { ConfirmActionModal } from './ConfirmActionModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ClassroomTurnInCardProps {
  submission: SubmissionRecord;
  user: User | null;
  workspaceToken: string | null;
  authBusy: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onConnectWorkspace: () => void;
  onDownloadJson?: () => void;
  classroomContext: { courseId: string | null; workId: string | null };
  publishedAssignments: ClassroomAssignmentRecord[];
  onTurnedIn: (sync: ClassroomSyncInfo) => void;
}

export function ClassroomTurnInCard({
  submission,
  user,
  workspaceToken,
  authBusy,
  classroomConnectError = null,
  onConnectWorkspace,
  onDownloadJson,
  classroomContext,
  publishedAssignments,
  onTurnedIn,
}: ClassroomTurnInCardProps) {
  const [studentCourses, setStudentCourses] = useState<ClassroomCourse[]>([]);
  const [selectedWorkId, setSelectedWorkId] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [turningIn, setTurningIn] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Optionally load student's enrolled Classroom courses to narrow assignment selection
  useEffect(() => {
    if (!workspaceToken) {
      setStudentCourses([]);
      return;
    }
    let cancelled = false;
    void listStudentCourses(workspaceToken)
      .then((list) => {
        if (!cancelled) setStudentCourses(list);
      })
      .catch((err) => {
        if (!cancelled && err instanceof ClassroomApiError && err.isAuthExpired) {
          clearWorkspaceAccessToken();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceToken]);

  const availableAssignments = useMemo(() => {
    const enrolledIds = new Set(studentCourses.map((c) => c.id));
    if (enrolledIds.size > 0) {
      const matched = publishedAssignments.filter((a) => enrolledIds.has(a.courseId));
      if (matched.length > 0) return matched;
    }
    return publishedAssignments;
  }, [publishedAssignments, studentCourses]);

  // Auto-resolve the active assignment from URL context or first available published assignment
  useEffect(() => {
    if (classroomContext.workId) {
      const exact = publishedAssignments.find((a) => a.courseWorkId === classroomContext.workId);
      if (exact) {
        setSelectedWorkId(exact.courseWorkId);
        return;
      }
      setSelectedWorkId(classroomContext.workId);
      return;
    }
    if (classroomContext.courseId) {
      const byCourse = publishedAssignments.find((a) => a.courseId === classroomContext.courseId);
      if (byCourse) {
        setSelectedWorkId(byCourse.courseWorkId);
        return;
      }
    }
    if (availableAssignments[0]) {
      setSelectedWorkId((prev) =>
        prev && availableAssignments.some((a) => a.courseWorkId === prev)
          ? prev
          : availableAssignments[0].courseWorkId,
      );
    }
  }, [classroomContext.courseId, classroomContext.workId, publishedAssignments, availableAssignments]);

  const resolvedTarget = useMemo(() => {
    const fromRegistry = publishedAssignments.find((a) => a.courseWorkId === selectedWorkId);
    if (fromRegistry) {
      return {
        courseId: fromRegistry.courseId,
        courseName: fromRegistry.courseName,
        courseWorkId: fromRegistry.courseWorkId,
        courseWorkTitle: fromRegistry.title,
        alternateLink: fromRegistry.alternateLink || '',
      };
    }
    if (classroomContext.courseId && classroomContext.workId) {
      return {
        courseId: classroomContext.courseId,
        courseName: 'Курс Google Classroom',
        courseWorkId: classroomContext.workId,
        courseWorkTitle: 'Діагностична семестрова робота за І семестр (§ 1–7)',
        alternateLink: '',
      };
    }
    return null;
  }, [publishedAssignments, selectedWorkId, classroomContext.courseId, classroomContext.workId]);

  const safeFilename = useMemo(() => {
    const safeName = (submission.fullName || 'student').replace(/[^a-zA-Zа-яА-ЯіІїЇєЄ0-9_-]+/g, '_');
    return `protokol_GO7_sem1_${safeName}.json`;
  }, [submission.fullName]);

  const handleConfirmTurnIn = async () => {
    if (!workspaceToken || !resolvedTarget) return;
    setTurningIn(true);
    setApiError(null);
    try {
      const { createdAt: _c, updatedAt: _u, ...cleanSub } = submission;
      const payload = createJsonBackupPayload(cleanSub);
      const jsonText = JSON.stringify(payload, null, 2);

      const result = await turnInStudentProtocol(workspaceToken, {
        courseId: resolvedTarget.courseId,
        courseWorkId: resolvedTarget.courseWorkId,
        filename: safeFilename,
        jsonText,
      });

      const syncPayload: ClassroomSyncInfo = {
        courseId: resolvedTarget.courseId,
        courseName: resolvedTarget.courseName,
        courseWorkId: resolvedTarget.courseWorkId,
        courseWorkTitle: resolvedTarget.courseWorkTitle,
        studentSubmissionId: result.studentSubmissionId,
        classroomUserId: result.classroomUserId,
        driveFileId: result.driveFileId,
        driveFileLink: result.driveFileLink,
        turnedInAt: result.turnedInAt,
        draftGradeSynced: null,
        draftGradeSyncedAt: '',
      };

      // Persist sync metadata to Firestore if this submission is a cloud submission owned by current user
      if (user && submission.source === 'cloud' && submission.uid === user.uid) {
        try {
          await attachStudentClassroomSync(user.uid, {
            courseId: syncPayload.courseId,
            courseName: syncPayload.courseName,
            courseWorkId: syncPayload.courseWorkId,
            courseWorkTitle: syncPayload.courseWorkTitle,
            studentSubmissionId: syncPayload.studentSubmissionId,
            classroomUserId: syncPayload.classroomUserId,
            driveFileId: syncPayload.driveFileId,
            driveFileLink: syncPayload.driveFileLink,
            turnedInAt: syncPayload.turnedInAt,
          });
        } catch (fsErr) {
          console.error('Could not save classroomSync to Firestore:', fsErr);
        }
      }

      onTurnedIn(syncPayload);
      setConfirmOpen(false);
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setApiError(
        err instanceof Error
          ? err.message
          : 'Не вдалося здати файл у Google Classroom. Завантажте .json-файл і прикріпіть його вручну.',
      );
      setConfirmOpen(false);
    } finally {
      setTurningIn(false);
    }
  };

  // Already turned in to Google Classroom
  if (submission.classroomSync) {
    return (
      <div className="no-print p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-display font-semibold text-sm sm:text-base text-emerald-900 dark:text-emerald-200">
              Протокол автоматично здано в Google Classroom
            </div>
            <p className="text-xs sm:text-sm text-emerald-800/90 dark:text-emerald-300/90">
              {submission.classroomSync.courseName} · {submission.classroomSync.courseWorkTitle}
              {submission.classroomSync.turnedInAt
                ? ` · ${new Date(submission.classroomSync.turnedInAt).toLocaleString('uk-UA')}`
                : ''}
            </p>
          </div>
        </div>

        {submission.classroomSync.driveFileLink && (
          <a
            href={submission.classroomSync.driveFileLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#161B22] text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 shrink-0 self-start sm:self-center"
          >
            Переглянути файл на Google Диску
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="no-print p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D]/60 border border-slate-200 dark:border-[#2B3440] space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#4338CA]/10 dark:bg-[#E0A83B]/15 text-[#4338CA] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#0F172A] dark:text-[#F3F4F6]">
            Автоматична здача протоколу в Google Classroom
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
            Застосунок збереже файл <code className="font-mono">{safeFilename}</code> на ваш Google Диск, прикріпить його до завдання вчителя та натисне «Здати» в Google Classroom.
          </p>
        </div>
      </div>

      {classroomConnectError && !workspaceToken && (
        <div
          className={`p-4 rounded-xl border space-y-3 text-xs sm:text-sm ${
            classroomConnectError.isPolicyEnforced || classroomConnectError.isCancelled
              ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {classroomConnectError.isPolicyEnforced || classroomConnectError.isCancelled ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-[#E0A83B]" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              {submission.source === 'cloud' && (
                <p className="font-semibold">
                  Не хвилюйтеся — вашу роботу вже надійно збережено в хмарному журналі вчителя.
                </p>
              )}
              <p className="leading-relaxed">{classroomConnectError.message}</p>
            </div>
          </div>

          {(onDownloadJson || resolvedTarget?.alternateLink) && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1 pl-6">
              {onDownloadJson && (
                <button
                  type="button"
                  onClick={onDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1E3A8A] hover:bg-[#172D6B] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E121A] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Завантажити протокол (.json)
                </button>
              )}
              {resolvedTarget?.alternateLink && (
                <a
                  href={resolvedTarget.alternateLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#161B22] text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                >
                  Відкрити завдання у Classroom
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {apiError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs sm:text-sm text-red-700 dark:text-red-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{apiError}</span>
        </div>
      )}

      {!user || !workspaceToken ? (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-600 dark:text-[#9CA3AF]">
              Підключіть Google Classroom (запитуються лише 3 учнівські права: курси, власна здача та файл протоколу), щоб здати роботу в один клік.
            </span>
            <div className="shrink-0">
              <GoogleSignInButton
                label="Підключити Google Classroom"
                busy={authBusy}
                busyLabel="Підключення…"
                onClick={onConnectWorkspace}
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#9CA3AF]">
            Для дитячих акаунтів Family Link Google може обмежувати пряме підключення — у такому разі достатньо зберегти протокол (.json) кнопкою нижче.
          </p>
        </div>
      ) : !resolvedTarget ? (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
          Поки що немає опублікованого завдання Google Classroom для автоматичної прив’язки. Завантажте файл протоколу (.json) кнопкою нижче та прикріпіть його у Classroom вручну або відкрийте застосунок за посиланням із завдання вчителя.
        </p>
      ) : (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pt-1">
          {availableAssignments.length > 1 && !classroomContext.workId ? (
            <div className="flex-1 space-y-1">
              <label htmlFor="studentClassroomSelect" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Оберіть завдання в Google Classroom
              </label>
              <select
                id="studentClassroomSelect"
                value={selectedWorkId}
                onChange={(e) => setSelectedWorkId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              >
                {availableAssignments.map((a) => (
                  <option key={a.courseWorkId} value={a.courseWorkId}>
                    {a.courseName} — {a.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <span className="text-slate-500 dark:text-[#9CA3AF]">Завдання: </span>
              <strong className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                {resolvedTarget.courseName} · {resolvedTarget.courseWorkTitle}
              </strong>
            </div>
          )}

          <button
            type="button"
            disabled={turningIn}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] shrink-0"
          >
            <Send className="w-4 h-4" />
            Здати протокол у Google Classroom
          </button>
        </div>
      )}

      {/* Mandatory Confirmation Dialog before uploading to Drive & turning in */}
      <ConfirmActionModal
        open={confirmOpen}
        title="Здати протокол у Google Classroom?"
        description="Файл із вашими відповідями буде завантажено на ваш Google Диск, прикріплено до цього завдання в Google Classroom і автоматично здано вчителеві."
        details={
          resolvedTarget
            ? [
                { label: 'Курс', value: resolvedTarget.courseName },
                { label: 'Завдання', value: resolvedTarget.courseWorkTitle },
                { label: 'Файл протоколу', value: safeFilename },
                { label: 'Дія', value: 'Зберегти на Google Диск + прикріпити + «Здати»' },
              ]
            : undefined
        }
        confirmLabel="Підтвердити та здати"
        busy={turningIn}
        busyLabel="Надсилання в Drive і Classroom…"
        onConfirm={() => void handleConfirmTurnIn()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
