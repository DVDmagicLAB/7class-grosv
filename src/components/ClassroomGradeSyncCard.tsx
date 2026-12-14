import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Info,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  ClassroomApiError,
  listCourseRosterAndSubmissions,
  pushDraftGradeToClassroom,
  type ClassroomStudentSubmissionSummary,
} from '../services/classroomApi';
import {
  clearWorkspaceAccessToken,
  type ClassroomAuthErrorInfo,
} from '../services/firebase';
import { saveTeacherClassroomSync } from '../services/firestoreRepo';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  SubmissionRecord,
} from '../types/exam';
import { ConfirmActionModal } from './ConfirmActionModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ClassroomGradeSyncCardProps {
  submission: SubmissionRecord;
  finalGrade: number;
  hasUnsavedChanges?: boolean;
  onBeforeSyncSave?: () => Promise<boolean>;
  workspaceToken: string | null;
  authBusy: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onConnectWorkspace: () => void;
  assignments: ClassroomAssignmentRecord[];
  onSyncUpdated: (nextSync: ClassroomSyncInfo) => void;
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function ClassroomGradeSyncCard({
  submission,
  finalGrade,
  hasUnsavedChanges = false,
  onBeforeSyncSave,
  workspaceToken,
  authBusy,
  classroomConnectError = null,
  onConnectWorkspace,
  assignments,
  onSyncUpdated,
}: ClassroomGradeSyncCardProps) {
  const existingSync = submission.classroomSync;

  const [selectedWorkId, setSelectedWorkId] = useState<string>(
    existingSync?.courseWorkId || assignments[0]?.courseWorkId || '',
  );
  const [roster, setRoster] = useState<ClassroomStudentSubmissionSummary[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [selectedClassroomSubId, setSelectedClassroomSubId] = useState<string>(
    existingSync?.studentSubmissionId || '',
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelectedWorkId(existingSync?.courseWorkId || assignments[0]?.courseWorkId || '');
    setSelectedClassroomSubId(existingSync?.studentSubmissionId || '');
    setSyncError(null);
    setSyncFeedback(null);
  }, [submission.uid, existingSync?.courseWorkId, existingSync?.studentSubmissionId, assignments]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.courseWorkId === selectedWorkId) || null,
    [assignments, selectedWorkId],
  );

  const loadRoster = useCallback(async () => {
    if (!workspaceToken || !selectedAssignment || existingSync) return;
    setLoadingRoster(true);
    setSyncError(null);
    try {
      const list = await listCourseRosterAndSubmissions(
        workspaceToken,
        selectedAssignment.courseId,
        selectedAssignment.courseWorkId,
      );
      setRoster(list);

      // Auto-match by normalized student name tokens when possible
      const targetTokens = normalizeName(submission.fullName).split(' ').filter(Boolean);
      const matched = list.find((candidate) => {
        const candNorm = normalizeName(candidate.fullName);
        return targetTokens.length > 0 && targetTokens.every((t) => candNorm.includes(t));
      });
      if (matched) {
        setSelectedClassroomSubId(matched.submissionId);
      } else if (list[0]) {
        setSelectedClassroomSubId(list[0].submissionId);
      } else {
        setSelectedClassroomSubId('');
      }
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setSyncError(
        err instanceof Error ? err.message : 'Не вдалося завантажити список учнів із Google Classroom.',
      );
    } finally {
      setLoadingRoster(false);
    }
  }, [workspaceToken, selectedAssignment, existingSync, submission.fullName]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const activeTarget = useMemo(() => {
    if (existingSync) {
      return {
        courseId: existingSync.courseId,
        courseName: existingSync.courseName || 'Google Classroom',
        courseWorkId: existingSync.courseWorkId,
        courseWorkTitle: existingSync.courseWorkTitle || 'Діагностична робота',
        studentSubmissionId: existingSync.studentSubmissionId,
        classroomUserId: existingSync.classroomUserId,
        driveFileId: existingSync.driveFileId,
        driveFileLink: existingSync.driveFileLink,
        turnedInAt: existingSync.turnedInAt,
        studentLabel: submission.fullName,
      };
    }

    const picked = roster.find((r) => r.submissionId === selectedClassroomSubId);
    if (!selectedAssignment || !picked) return null;
    return {
      courseId: selectedAssignment.courseId,
      courseName: selectedAssignment.courseName,
      courseWorkId: selectedAssignment.courseWorkId,
      courseWorkTitle: selectedAssignment.title,
      studentSubmissionId: picked.submissionId,
      classroomUserId: picked.classroomUserId,
      driveFileId: '',
      driveFileLink: '',
      turnedInAt: '',
      studentLabel: picked.email ? `${picked.fullName} (${picked.email})` : picked.fullName,
    };
  }, [existingSync, roster, selectedClassroomSubId, selectedAssignment, submission.fullName]);

  const handleConfirmPush = async () => {
    if (!workspaceToken || !activeTarget) return;
    setPushing(true);
    setSyncError(null);
    setSyncFeedback(null);
    try {
      // Auto-save unsaved rubric & comment to Firestore first so journal & Classroom stay strictly in sync
      if ((hasUnsavedChanges || submission.status !== 'graded') && onBeforeSyncSave) {
        const savedOk = await onBeforeSyncSave();
        if (!savedOk) {
          setSyncError('Не вдалося зберегти рубрику у хмарній базі перед передачею в Classroom.');
          setConfirmOpen(false);
          return;
        }
      }

      const res = await pushDraftGradeToClassroom(workspaceToken, {
        courseId: activeTarget.courseId,
        courseWorkId: activeTarget.courseWorkId,
        submissionId: activeTarget.studentSubmissionId,
        draftGrade: finalGrade,
      });

      const updatedSync = await saveTeacherClassroomSync(submission.uid, {
        courseId: activeTarget.courseId,
        courseName: activeTarget.courseName,
        courseWorkId: activeTarget.courseWorkId,
        courseWorkTitle: activeTarget.courseWorkTitle,
        studentSubmissionId: activeTarget.studentSubmissionId,
        classroomUserId: activeTarget.classroomUserId,
        driveFileId: activeTarget.driveFileId,
        driveFileLink: activeTarget.driveFileLink,
        turnedInAt: activeTarget.turnedInAt,
        draftGradeSynced: res.draftGrade,
        draftGradeSyncedAt: res.syncedAt,
      });

      onSyncUpdated(updatedSync);
      setConfirmOpen(false);
      setSyncFeedback(
        `Оцінку збережено та передано чернеткою ${res.draftGrade} / 12 у Google Classroom. Ви можете перевірити й повернути роботу учневі в інтерфейсі Classroom.`,
      );
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setSyncError(
        err instanceof Error ? err.message : 'Не вдалося передати чернетку оцінки в Google Classroom.',
      );
      setConfirmOpen(false);
    } finally {
      setPushing(false);
    }
  };

  return (
    <section className="no-print bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#4338CA]/10 dark:bg-[#E0A83B]/15 text-[#4338CA] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-[#0F172A] dark:text-[#F3F4F6]">
              Синхронізація чернетки оцінки з Google Classroom
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#9CA3AF]">
              Оцінка ({finalGrade} / 12) передається як чернетка — остаточне повернення роботи учневі виконуєте ви в Google Classroom.
            </p>
          </div>
        </div>

        {existingSync?.draftGradeSynced !== null && existingSync?.draftGradeSynced !== undefined && (
          <div className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
            У Classroom: чернетка {existingSync.draftGradeSynced} / 12
          </div>
        )}
      </div>

      {syncFeedback && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {classroomConnectError && !workspaceToken && (
        <div
          className={`p-3.5 rounded-lg border flex items-start gap-2 text-xs sm:text-sm ${
            classroomConnectError.isPolicyEnforced || classroomConnectError.isCancelled
              ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
          }`}
        >
          {classroomConnectError.isPolicyEnforced || classroomConnectError.isCancelled ? (
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-[#E0A83B]" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{classroomConnectError.message}</span>
        </div>
      )}

      {syncError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs sm:text-sm text-red-700 dark:text-red-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{syncError}</span>
        </div>
      )}

      {!workspaceToken ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440]">
          <span className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
            Підключіть доступ учителя до Google Classroom, щоб надіслати чернетку оцінки ({finalGrade} / 12) цьому учневі.
          </span>
          <GoogleSignInButton
            label="Підключити Google Classroom"
            busy={authBusy}
            busyLabel="Підключення…"
            onClick={onConnectWorkspace}
          />
        </div>
      ) : existingSync ? (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440]">
          <div className="space-y-1 text-xs sm:text-sm">
            <div className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              {existingSync.courseName} · {existingSync.courseWorkTitle}
            </div>
            <div className="text-xs text-slate-500 dark:text-[#9CA3AF] flex flex-wrap items-center gap-x-3 gap-y-1">
              {existingSync.turnedInAt && (
                <span>
                  Здано в Classroom: {new Date(existingSync.turnedInAt).toLocaleString('uk-UA')}
                </span>
              )}
              {existingSync.driveFileLink && (
                <a
                  href={existingSync.driveFileLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#4338CA] dark:text-[#E0A83B] hover:underline font-medium"
                >
                  JSON у Google Drive
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={pushing}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] shrink-0"
          >
            <Send className="w-4 h-4" />
            {hasUnsavedChanges || submission.status !== 'graded'
              ? `Зберегти і передати (${finalGrade} / 12)`
              : `Надіслати чернетку (${finalGrade} / 12)`}
          </button>
        </div>
      ) : assignments.length === 0 ? (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
          Спершу опублікуйте завдання у Google Classroom у верхньому блоці Панелі вчителя, щоб пов’язати цю роботу з учнем курсу.
        </p>
      ) : (
        <div className="space-y-3 p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440]">
          <p className="text-xs text-slate-600 dark:text-[#9CA3AF]">
            Цю роботу здано без прямої прив’язки до Classroom (наприклад, через автономний JSON або прямий вхід). Оберіть опубліковане завдання та відповідного учня зі списку курсу:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5 space-y-1">
              <label htmlFor="syncAssignmentSelect" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Завдання в Classroom
              </label>
              <select
                id="syncAssignmentSelect"
                value={selectedWorkId}
                onChange={(e) => setSelectedWorkId(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#161B22]"
              >
                {assignments.map((a) => (
                  <option key={a.courseWorkId} value={a.courseWorkId}>
                    {a.courseName} — {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4 space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="syncRosterSelect" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Учень у курсі
                </label>
                <button
                  type="button"
                  disabled={loadingRoster}
                  onClick={() => void loadRoster()}
                  className="inline-flex items-center gap-1 text-[11px] text-[#4338CA] dark:text-[#E0A83B] hover:underline"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingRoster ? 'animate-spin' : ''}`} />
                  Оновити
                </button>
              </div>
              <select
                id="syncRosterSelect"
                disabled={loadingRoster || roster.length === 0}
                value={selectedClassroomSubId}
                onChange={(e) => setSelectedClassroomSubId(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#161B22]"
              >
                {loadingRoster ? (
                  <option value="">Завантаження списку учнів…</option>
                ) : roster.length === 0 ? (
                  <option value="">Учнів у завданні не знайдено</option>
                ) : (
                  roster.map((student) => (
                    <option key={student.submissionId} value={student.submissionId}>
                      {student.fullName}
                      {student.email ? ` (${student.email})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                disabled={!activeTarget || pushing}
                onClick={() => setConfirmOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] disabled:opacity-45"
              >
                <Send className="w-4 h-4" />
                Чернетка ({finalGrade} / 12)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog before patching draftGrade in Classroom */}
      <ConfirmActionModal
        open={confirmOpen}
        title="Зберегти та надіслати чернетку оцінки в Classroom?"
        description={
          hasUnsavedChanges || submission.status !== 'graded'
            ? 'Поточні бали рубрики й коментар учителя спершу будуть збережені в журналі, після чого оцінку буде передано як чернетку (draftGrade) у Google Classroom. Остаточне повернення роботи учневі виконуєте ви в Classroom.'
            : 'Оцінку буде збережено як чернетку (draftGrade) у журналі Google Classroom. Робота залишиться неповернутою, доки ви особисто не натиснете «Повернути» в Classroom.'
        }
        details={
          activeTarget
            ? [
                { label: 'Учень / учениця', value: activeTarget.studentLabel },
                { label: 'Курс', value: activeTarget.courseName },
                { label: 'Завдання', value: activeTarget.courseWorkTitle },
                { label: 'Чернетка оцінки', value: `${finalGrade} із 12 балів` },
              ]
            : undefined
        }
        confirmLabel={
          hasUnsavedChanges || submission.status !== 'graded'
            ? 'Зберегти й передати чернетку'
            : 'Надіслати чернетку оцінки'
        }
        busy={pushing}
        busyLabel="Збереження та передача в Classroom…"
        onConfirm={() => void handleConfirmPush()}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
