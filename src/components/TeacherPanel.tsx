import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { CLASS_OPTIONS } from '../data/examData';
import { isTeacherAdminEmail } from '../data/licenseInfo';
import {
  describeFirestoreError,
  type ClassroomAuthErrorInfo,
} from '../services/firebase';
import {
  deleteSubmissionAsTeacher,
  gradeSubmissionAsTeacher,
  importSubmissionAsTeacher,
  listAllSubmissionsForTeacher,
  listClassroomAssignments,
} from '../services/firestoreRepo';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  RubricScores,
  SubmissionRecord,
} from '../types/exam';
import { downloadJournalCsv } from '../utils/journalExport';
import { parseImportedJsonReport } from '../utils/scoring';
import { ClassAnalyticsCard } from './ClassAnalyticsCard';
import { ClassroomBatchTools } from './ClassroomBatchTools';
import { ClassroomPublisherCard } from './ClassroomPublisherCard';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ProtocolGrader } from './ProtocolGrader';

interface TeacherPanelProps {
  user: User | null;
  workspaceToken: string | null;
  authBusy: boolean;
  workspaceBusy: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onSignIn: () => void;
  onConnectClassroom: () => void;
}

export function TeacherPanel({
  user,
  workspaceToken,
  authBusy,
  workspaceBusy,
  classroomConnectError = null,
  onSignIn,
  onConnectClassroom,
}: TeacherPanelProps) {
  const isAdmin = Boolean(user && user.emailVerified && isTeacherAdminEmail(user.email));

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [assignments, setAssignments] = useState<ClassroomAssignmentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'submitted' | 'graded'>('ALL');

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const loadJournal = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [list, publishedList] = await Promise.all([
        listAllSubmissionsForTeacher(),
        listClassroomAssignments().catch(() => [] as ClassroomAssignmentRecord[]),
      ]);
      setSubmissions(list);
      setAssignments(publishedList);
    } catch (err) {
      setErrorMsg(describeFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadJournal();
  }, [loadJournal]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.uid === selectedUid) || null,
    [submissions, selectedUid],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const okClass = classFilter === 'ALL' || s.className === classFilter;
      const okStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const okSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.variantCode.toLowerCase().includes(q);
      return okClass && okStatus && okSearch;
    });
  }, [submissions, searchQuery, classFilter, statusFilter]);

  const handleBatchJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setImportSummary(null);
    setErrorMsg(null);

    let importedCount = 0;
    let skippedCount = 0;
    let warnChecksumCount = 0;
    let failedCount = 0;

    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const parsed = parseImportedJsonReport(text);
        if (!parsed.checksumValid) warnChecksumCount++;
        const res = await importSubmissionAsTeacher(parsed.submission);
        if (res.imported) importedCount++;
        else if (res.skippedExisting) skippedCount++;
      } catch {
        failedCount++;
      }
    }

    e.target.value = '';
    const parts = [`Імпортовано: ${importedCount}`];
    if (skippedCount > 0) parts.push(`пропущено наявних: ${skippedCount}`);
    if (warnChecksumCount > 0) parts.push(`перераховано з невідповідною контрольною сумою: ${warnChecksumCount}`);
    if (failedCount > 0) parts.push(`помилок формату: ${failedCount}`);
    setImportSummary(parts.join(' · '));
    await loadJournal();
  };

  const handleSaveGrading = async (rubric: RubricScores, comment: string) => {
    if (!selectedSubmission) return;
    setSaving(true);
    setSaveFeedback(null);
    setErrorMsg(null);
    try {
      const updated = await gradeSubmissionAsTeacher(selectedSubmission, rubric, comment);
      setSubmissions((prev) => prev.map((s) => (s.uid === updated.uid ? updated : s)));
      setSaveFeedback(`Оцінку збережено: ${updated.finalGrade} балів (${updated.achievementLevel}).`);
    } catch (err) {
      setErrorMsg(describeFirestoreError(err));
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedSubmission) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await deleteSubmissionAsTeacher(selectedSubmission.uid);
      setSubmissions((prev) => prev.filter((s) => s.uid !== selectedSubmission.uid));
      setSelectedUid(null);
    } catch (err) {
      setErrorMsg(describeFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleClassroomSyncUpdated = (uid: string, nextSync: ClassroomSyncInfo) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.uid === uid ? { ...s, classroomSync: nextSync } : s)),
    );
  };

  // Unauthenticated teacher sign-in gate (NO exposed admin email)
  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-8 text-center space-y-4">
        <h1 className="text-xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
          Вхід до Панелі вчителя
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
          Для перегляду журналу робіт, оцінювання відкритих завдань за рубрикою, публікації завдань у Google Classroom та передачі чернеток оцінок увійдіть під обліковим записом адміністратора.
        </p>
        <div className="pt-2 flex justify-center">
          <GoogleSignInButton
            label="Увійти через Google"
            busy={authBusy}
            busyLabel="Вхід…"
            onClick={onSignIn}
          />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-[#E0A83B] shrink-0 mt-0.5" />
        <p>Доступ до Панелі вчителя обмежено обліковим записом адміністратора курсу.</p>
      </div>
    );
  }

  if (selectedSubmission) {
    return (
      <ProtocolGrader
        submission={selectedSubmission}
        onBack={() => {
          setSelectedUid(null);
          setSaveFeedback(null);
        }}
        onSaveGrading={handleSaveGrading}
        onDeleteSubmission={handleDeleteSelected}
        saving={saving}
        saveFeedback={saveFeedback}
        workspaceToken={workspaceToken}
        authBusy={workspaceBusy}
        classroomConnectError={classroomConnectError}
        onConnectWorkspace={onConnectClassroom}
        classroomAssignments={assignments}
        onClassroomSyncUpdated={(nextSync) =>
          handleClassroomSyncUpdated(selectedSubmission.uid, nextSync)
        }
      />
    );
  }

  const gradedCount = submissions.filter((s) => s.status === 'graded').length;
  const pendingCount = submissions.length - gradedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#2B3440] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
            Усього робіт: {submissions.length} · Очікують рубрики: {pendingCount} · Перевірено: {gradedCount}
          </p>
          <h1 className="text-2xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
            Журнал діагностичних робіт (7 клас)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              downloadJournalCsv(filtered, classFilter === 'ALL' ? 'usi_klasy' : classFilter)
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-[#0F172A] dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] disabled:opacity-45"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Відомість (.csv)</span>
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-[#0F172A] dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] cursor-pointer">
            <FileUp className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            <span>Пакетний імпорт (.json)</span>
            <input
              type="file"
              accept=".json"
              multiple
              onChange={handleBatchJsonImport}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadJournal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Оновити
          </button>
        </div>
      </div>

      {importSummary && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{importSummary}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center gap-2 text-sm text-red-700 dark:text-red-300">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Google Classroom Publisher & Linked Assignments */}
      <ClassroomPublisherCard
        workspaceToken={workspaceToken}
        authBusy={workspaceBusy}
        classroomConnectError={classroomConnectError}
        onConnectWorkspace={onConnectClassroom}
        assignments={assignments}
        onAssignmentsChange={setAssignments}
      />

      {/* Batch Classroom JSON Import & Draft-Grade Sync */}
      <ClassroomBatchTools
        workspaceToken={workspaceToken}
        assignments={assignments}
        submissions={submissions}
        onRefreshJournal={loadJournal}
        onSubmissionSynced={handleClassroomSyncUpdated}
      />

      {/* Class-wide § 1-7 & ГР1-ГР3 Gap Analytics */}
      <ClassAnalyticsCard
        submissions={filtered}
        classLabel={classFilter === 'ALL' ? 'Усі класи' : classFilter}
      />

      {/* Filters */}
      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук за ПІБ, класом або кодом бланка..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116]"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          aria-label="Фільтр за класом"
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116]"
        >
          <option value="ALL">Усі класи (7-А..7-Д)</option>
          {CLASS_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'submitted' | 'graded')}
          aria-label="Фільтр за статусом"
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116]"
        >
          <option value="ALL">Усі статуси</option>
          <option value="submitted">Очікує перевірки</option>
          <option value="graded">Перевірено</option>
        </select>
      </div>

      {/* Submissions Table */}
      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
        {loading && submissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
            Завантаження робіт із хмарної бази…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
            Поки що немає зданих робіт за обраними фільтрами. Ви також можете імпортувати резервні <code>.json</code>-файли учнів.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-slate-200 dark:border-[#2B3440] text-xs text-slate-600 dark:text-[#9CA3AF]">
                  <th className="py-3 px-4 font-semibold">Учень / учениця</th>
                  <th className="py-3 px-3 font-semibold">Клас</th>
                  <th className="py-3 px-3 font-semibold">Дата</th>
                  <th className="py-3 px-3 font-semibold text-right">Авто / 7</th>
                  <th className="py-3 px-3 font-semibold text-right">Рубрика / 5</th>
                  <th className="py-3 px-3 font-semibold text-right">Оцінка</th>
                  <th className="py-3 px-3 font-semibold">Статус</th>
                  <th className="py-3 px-3 font-semibold">Classroom</th>
                  <th className="py-3 px-4 font-semibold text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3440]">
                {filtered.map((sub) => (
                  <tr
                    key={sub.uid}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#1C232D]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                        {sub.fullName}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                        {sub.variantCode}
                        {sub.source === 'json-import' ? ' · JSON' : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono">{sub.className}</td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap">
                      {new Date(sub.finishedAt).toLocaleDateString('uk-UA')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {sub.autoScore.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {sub.manualScore.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0F172A] dark:text-[#F3F4F6]">
                      {sub.status === 'graded' ? sub.finalGrade : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold whitespace-nowrap">
                      {sub.status === 'graded' ? (
                        <span className="text-emerald-700 dark:text-emerald-400">Перевірено</span>
                      ) : (
                        <span className="text-amber-700 dark:text-[#E0A83B]">Очікує рубрики</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                      {sub.classroomSync?.draftGradeSynced !== null &&
                      sub.classroomSync?.draftGradeSynced !== undefined ? (
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          Чернетка: {sub.classroomSync.draftGradeSynced}/12
                        </span>
                      ) : sub.classroomSync ? (
                        <span className="text-[#4338CA] dark:text-[#E0A83B] font-medium">
                          Здано · JSON
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-600">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUid(sub.uid);
                          setSaveFeedback(null);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-[#0F172A] dark:text-[#F3F4F6]"
                      >
                        Перевірити
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
