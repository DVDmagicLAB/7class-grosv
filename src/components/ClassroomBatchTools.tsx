import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  ExternalLink,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  ClassroomApiError,
  downloadDriveFileText,
  listCourseRosterAndSubmissions,
  pushDraftGradeToClassroom,
} from '../services/classroomApi';
import { clearWorkspaceAccessToken } from '../services/firebase';
import {
  importSubmissionAsTeacher,
  saveTeacherClassroomSync,
} from '../services/firestoreRepo';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  SubmissionRecord,
} from '../types/exam';
import { parseImportedJsonReport } from '../utils/scoring';
import { ConfirmActionModal } from './ConfirmActionModal';

interface ClassroomBatchToolsProps {
  workspaceToken: string | null;
  assignments: ClassroomAssignmentRecord[];
  submissions: SubmissionRecord[];
  onRefreshJournal: () => Promise<void>;
  onSubmissionSynced: (uid: string, sync: ClassroomSyncInfo) => void;
}

interface ManualFallbackFile {
  studentName: string;
  fileTitle: string;
  driveLink: string;
}

export function ClassroomBatchTools({
  workspaceToken,
  assignments,
  submissions,
  onRefreshJournal,
  onSubmissionSynced,
}: ClassroomBatchToolsProps) {
  const [selectedWorkId, setSelectedWorkId] = useState<string>(assignments[0]?.courseWorkId || '');
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [manualFiles, setManualFiles] = useState<ManualFallbackFile[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [syncingBatch, setSyncingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [batchDoneNotice, setBatchDoneNotice] = useState<string | null>(null);

  const activeWorkId =
    selectedWorkId && assignments.some((a) => a.courseWorkId === selectedWorkId)
      ? selectedWorkId
      : assignments[0]?.courseWorkId || '';

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.courseWorkId === activeWorkId) || null,
    [assignments, activeWorkId],
  );

  // Graded submissions linked to Classroom whose draftGrade has not yet been synced (or changed)
  const pendingDraftSyncList = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.status === 'graded' &&
          s.classroomSync &&
          s.classroomSync.draftGradeSynced !== s.finalGrade,
      ),
    [submissions],
  );

  if (!workspaceToken || assignments.length === 0) {
    return null;
  }

  const handleImportFromClassroom = async () => {
    if (!selectedAssignment) return;
    setImporting(true);
    setErrorMsg(null);
    setImportNotice(null);
    setManualFiles([]);

    try {
      const rosterSubs = await listCourseRosterAndSubmissions(
        workspaceToken,
        selectedAssignment.courseId,
        selectedAssignment.courseWorkId,
      );

      let importedCount = 0;
      let skippedCount = 0;
      const fallbackManual: ManualFallbackFile[] = [];

      for (const item of rosterSubs) {
        const jsonAtts = item.driveAttachments.filter(
          (att) =>
            att.title.toLowerCase().endsWith('.json') ||
            att.title.toLowerCase().includes('protokol'),
        );
        if (jsonAtts.length === 0) continue;

        const targetAtt = jsonAtts[jsonAtts.length - 1];
        try {
          const text = await downloadDriveFileText(workspaceToken, targetAtt.id);
          const parsed = parseImportedJsonReport(text);
          const enrichedSub = {
            ...parsed.submission,
            classroomSync: {
              courseId: selectedAssignment.courseId,
              courseName: selectedAssignment.courseName,
              courseWorkId: selectedAssignment.courseWorkId,
              courseWorkTitle: selectedAssignment.title,
              studentSubmissionId: item.submissionId,
              classroomUserId: item.classroomUserId,
              driveFileId: targetAtt.id,
              driveFileLink: targetAtt.alternateLink,
              turnedInAt: parsed.submission.finishedAt,
              draftGradeSynced: item.draftGrade,
              draftGradeSyncedAt: item.draftGrade !== null ? new Date().toISOString() : '',
            },
          };
          const res = await importSubmissionAsTeacher(enrichedSub);
          if (res.imported) importedCount++;
          else if (res.skippedExisting) skippedCount++;
        } catch (fileErr) {
          if (fileErr instanceof ClassroomApiError && fileErr.isAuthExpired) {
            clearWorkspaceAccessToken();
            throw fileErr;
          }
          // Least-privilege drive.file: manually attached files created outside this app cannot be read directly
          fallbackManual.push({
            studentName: item.fullName,
            fileTitle: targetAtt.title,
            driveLink: targetAtt.alternateLink,
          });
        }
      }

      setManualFiles(fallbackManual);
      const summaryParts = [
        `Імпортовано нових із Classroom: ${importedCount}`,
        skippedCount > 0 ? `вже в журналі: ${skippedCount}` : '',
        fallbackManual.length > 0
          ? `ручних вкладень (доступ за посиланням Drive): ${fallbackManual.length}`
          : '',
      ].filter(Boolean);
      setImportNotice(summaryParts.join(' · '));

      if (importedCount > 0) {
        await onRefreshJournal();
      }
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Не вдалося завантажити здачі учнів із Google Classroom.',
      );
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmBatchPush = async () => {
    if (pendingDraftSyncList.length === 0) {
      setConfirmBatchOpen(false);
      return;
    }
    setSyncingBatch(true);
    setErrorMsg(null);
    setBatchDoneNotice(null);

    let syncedOk = 0;
    let failed = 0;

    for (let i = 0; i < pendingDraftSyncList.length; i++) {
      const sub = pendingDraftSyncList[i];
      if (!sub.classroomSync) continue;
      setBatchProgress(`Передача ${i + 1} із ${pendingDraftSyncList.length}: ${sub.fullName}…`);
      try {
        const res = await pushDraftGradeToClassroom(workspaceToken, {
          courseId: sub.classroomSync.courseId,
          courseWorkId: sub.classroomSync.courseWorkId,
          submissionId: sub.classroomSync.studentSubmissionId,
          draftGrade: sub.finalGrade,
        });
        const nextSync = await saveTeacherClassroomSync(sub.uid, {
          ...sub.classroomSync,
          draftGradeSynced: res.draftGrade,
          draftGradeSyncedAt: res.syncedAt,
        });
        onSubmissionSynced(sub.uid, nextSync);
        syncedOk++;
      } catch (err) {
        if (err instanceof ClassroomApiError && err.isAuthExpired) {
          clearWorkspaceAccessToken();
          setErrorMsg(err.message);
          break;
        }
        failed++;
      }
    }

    setBatchProgress(null);
    setSyncingBatch(false);
    setConfirmBatchOpen(false);
    setBatchDoneNotice(
      `Передано чернеток оцінок у Classroom: ${syncedOk}${failed > 0 ? ` · помилок: ${failed}` : ''}.`,
    );
  };

  return (
    <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <select
            aria-label="Завдання для імпорту з Google Classroom"
            value={activeWorkId}
            onChange={(e) => setSelectedWorkId(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116] max-w-md"
          >
            {assignments.map((a) => (
              <option key={a.courseWorkId} value={a.courseWorkId}>
                {a.courseName} — {a.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={importing || !selectedAssignment}
            onClick={() => void handleImportFromClassroom()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-[#0F172A] dark:text-[#F3F4F6] disabled:opacity-50 whitespace-nowrap"
          >
            <CloudDownload className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            {importing ? 'Завантаження з Classroom…' : 'Імпортувати JSON-здачі з Classroom'}
          </button>
        </div>

        <button
          type="button"
          disabled={pendingDraftSyncList.length === 0 || syncingBatch}
          onClick={() => setConfirmBatchOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] disabled:opacity-45 whitespace-nowrap"
        >
          <Send className="w-4 h-4" />
          Передати перевірені в Classroom ({pendingDraftSyncList.length})
        </button>
      </div>

      {importNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{importNotice}</span>
        </div>
      )}

      {batchDoneNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{batchDoneNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center gap-2 text-xs sm:text-sm text-red-700 dark:text-red-300">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {manualFiles.length > 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-2 text-xs">
          <p className="font-semibold text-amber-900 dark:text-amber-200">
            Файли, прикріплені учнями вручну поза застосунком (мінімальний режим drive.file — відкрийте у Drive та додайте через «Пакетний імпорт»):
          </p>
          <ul className="space-y-1.5">
            {manualFiles.map((mf, idx) => (
              <li key={`${mf.driveLink}-${idx}`} className="flex items-center justify-between gap-2">
                <span className="text-slate-700 dark:text-slate-300">
                  <strong>{mf.studentName}</strong> · <span className="font-mono">{mf.fileTitle}</span>
                </span>
                <a
                  href={mf.driveLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#4338CA] dark:text-[#E0A83B] hover:underline shrink-0"
                >
                  Google Drive
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmActionModal
        open={confirmBatchOpen}
        title={`Передати чернетки оцінок у Google Classroom (${pendingDraftSyncList.length})?`}
        description="Для кожного учня зі списку нижче оцінку буде збережено як чернетку (draftGrade) у журналі Google Classroom. Остаточне повернення робіт учням виконуєте ви в Classroom."
        details={pendingDraftSyncList.slice(0, 10).map((s) => ({
          label: `${s.fullName} (${s.className})`,
          value: `${s.finalGrade} / 12`,
        }))}
        confirmLabel={`Передати всі (${pendingDraftSyncList.length})`}
        busy={syncingBatch}
        busyLabel={batchProgress || 'Синхронізація оцінок…'}
        onConfirm={() => void handleConfirmBatchPush()}
        onCancel={() => setConfirmBatchOpen(false)}
      >
        {pendingDraftSyncList.length > 10 && (
          <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
            …та ще {pendingDraftSyncList.length - 10} учнів у вибраному списку.
          </p>
        )}
      </ConfirmActionModal>
    </div>
  );
}
