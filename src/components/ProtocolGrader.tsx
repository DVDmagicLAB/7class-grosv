import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Printer, Save, Trash2 } from 'lucide-react';
import { Q12_DATA, RUBRIC_DESCRIPTORS } from '../data/examData';
import { LICENSE_INFO } from '../data/licenseInfo';
import type { ClassroomAuthErrorInfo } from '../services/firebase';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  RubricScores,
  SubmissionRecord,
} from '../types/exam';
import {
  buildGroupDiagnostics,
  buildParagraphDiagnostics,
  convertScoreToGrade,
  createJsonBackupPayload,
  evaluateAutoTasks,
  getAchievementLevel,
  getLevelDescription,
  round2,
  sumRubric,
} from '../utils/scoring';
import { ClassroomGradeSyncCard } from './ClassroomGradeSyncCard';

interface ProtocolGraderProps {
  submission: SubmissionRecord;
  onBack: () => void;
  onSaveGrading: (rubric: RubricScores, comment: string) => Promise<void>;
  onDeleteSubmission?: () => Promise<void>;
  saving: boolean;
  saveFeedback: string | null;
  workspaceToken?: string | null;
  authBusy?: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onConnectWorkspace?: () => void;
  classroomAssignments?: ClassroomAssignmentRecord[];
  onClassroomSyncUpdated?: (nextSync: ClassroomSyncInfo) => void;
}

export function ProtocolGrader({
  submission,
  onBack,
  onSaveGrading,
  onDeleteSubmission,
  saving,
  saveFeedback,
  workspaceToken = null,
  authBusy = false,
  classroomConnectError = null,
  onConnectWorkspace,
  classroomAssignments = [],
  onClassroomSyncUpdated,
}: ProtocolGraderProps) {
  const [rubric, setRubric] = useState<RubricScores>(submission.rubric);
  const [comment, setComment] = useState<string>(submission.teacherComment || '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setRubric(submission.rubric);
    setComment(submission.teacherComment || '');
    setConfirmDelete(false);
  }, [submission.uid, submission.rubric, submission.teacherComment]);

  const hasUnsavedChanges = useMemo(() => {
    const r = submission.rubric;
    const rubricDiff =
      rubric.rub10_2 !== r.rub10_2 ||
      rubric.rub11_2 !== r.rub11_2 ||
      rubric.rub12_1 !== r.rub12_1 ||
      rubric.rub12_2 !== r.rub12_2 ||
      rubric.rub12_3 !== r.rub12_3 ||
      rubric.rub12_4 !== r.rub12_4;
    const commentDiff = comment.trim() !== (submission.teacherComment || '').trim();
    return rubricDiff || commentDiff;
  }, [rubric, comment, submission.rubric, submission.teacherComment]);

  const evalAuto = useMemo(() => evaluateAutoTasks(submission.answers), [submission.answers]);
  const manualScore = useMemo(() => sumRubric(rubric), [rubric]);
  const totalScore = round2(submission.autoScore + manualScore);
  const finalGrade = convertScoreToGrade(
    totalScore,
    evalAuto.isCompletelyEmpty && manualScore === 0,
  );
  const achievementLevel = getAchievementLevel(finalGrade);

  const paragraphDiag = useMemo(
    () => buildParagraphDiagnostics(submission.answers, rubric, true),
    [submission.answers, rubric],
  );

  const groupDiag = useMemo(
    () => buildGroupDiagnostics(submission.answers, rubric),
    [submission.answers, rubric],
  );

  const handleDownloadGradedJson = () => {
    const updated: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'> = {
      uid: submission.uid,
      fullName: submission.fullName,
      className: submission.className,
      adaptedMode: submission.adaptedMode,
      timerMinutes: submission.timerMinutes,
      status: 'graded',
      schemaVersion: '1.1',
      variantCode: submission.variantCode,
      source: submission.source,
      pledgeAcceptedAt: submission.pledgeAcceptedAt,
      startedAt: submission.startedAt,
      finishedAt: submission.finishedAt,
      durationMin: submission.durationMin,
      answers: submission.answers,
      autoScore: submission.autoScore,
      manualScore,
      totalScore,
      finalGrade,
      achievementLevel,
      rubric,
      teacherComment: comment,
      integrity: submission.integrity,
    };
    const payload = createJsonBackupPayload(updated);
    const safeName = submission.fullName.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄ0-9_-]+/g, '_');
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `perevireno_GO7_sem1_${safeName}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const essayTopicInfo =
    submission.answers.q12_topic === 'A'
      ? Q12_DATA.topics.A
      : submission.answers.q12_topic === 'B'
        ? Q12_DATA.topics.B
        : null;

  return (
    <div className="space-y-6">
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
        >
          <ArrowLeft className="w-4 h-4" />
          До журналу робіт
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadGradedJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
          >
            <Download className="w-4 h-4" />
            Експорт (.json)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
          >
            <Printer className="w-4 h-4" />
            Друк протоколу A4
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveGrading(rubric, comment)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Збереження…' : 'Зберегти оцінку'}
          </button>
        </div>
      </div>

      {saveFeedback && (
        <div className="no-print p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-200 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* Google Classroom Draft Grade Sync (only in cloud Teacher Panel, hidden on print) */}
      {onConnectWorkspace && onClassroomSyncUpdated && (
        <ClassroomGradeSyncCard
          submission={submission}
          finalGrade={finalGrade}
          hasUnsavedChanges={hasUnsavedChanges}
          onBeforeSyncSave={async () => {
            try {
              await onSaveGrading(rubric, comment);
              return true;
            } catch {
              return false;
            }
          }}
          workspaceToken={workspaceToken}
          authBusy={authBusy}
          classroomConnectError={classroomConnectError}
          onConnectWorkspace={onConnectWorkspace}
          assignments={classroomAssignments}
          onSyncUpdated={onClassroomSyncUpdated}
        />
      )}

      {/* Printable A4 Protocol Container */}
      <div className="print-sheet space-y-6">
        {/* Protocol Header & Meta */}
        <section className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-5 print-avoid-break">
          <div className="border-b border-slate-200 dark:border-[#2B3440] pb-4 space-y-1">
            <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
              {LICENSE_INFO.fullTitle} · {LICENSE_INFO.semesterLabel}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
              Протокол оцінювання діагностичної семестрової роботи
            </h1>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse border border-slate-200 dark:border-[#2B3440]">
              <tbody>
                <tr className="border-b border-slate-200 dark:border-[#2B3440]">
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Учень / учениця
                  </th>
                  <td className="py-2 px-3 font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                    {submission.fullName}
                  </td>
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Клас
                  </th>
                  <td className="py-2 px-3 font-mono font-semibold">{submission.className}</td>
                </tr>
                <tr className="border-b border-slate-200 dark:border-[#2B3440]">
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Дата завершення
                  </th>
                  <td className="py-2 px-3 font-mono tabular-nums text-xs">
                    {new Date(submission.finishedAt).toLocaleString('uk-UA')}
                  </td>
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Тривалість / Режим
                  </th>
                  <td className="py-2 px-3 text-xs">
                    <span className="font-mono tabular-nums">{submission.durationMin} хв</span> ·{' '}
                    {submission.adaptedMode ? 'Адаптований (без таймера)' : 'Стандартний (45 хв)'}
                  </td>
                </tr>
                <tr>
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Код бланка / Джерело
                  </th>
                  <td className="py-2 px-3 font-mono text-xs">
                    {submission.variantCode} · {submission.source === 'cloud' ? 'Хмара' : 'JSON-імпорт'}
                  </td>
                  <th className="py-2 px-3 bg-[#F8FAFC] dark:bg-[#1C232D] text-left font-semibold text-xs text-slate-600 dark:text-[#9CA3AF]">
                    Журнал доброчесності
                  </th>
                  <td className="py-2 px-3 font-mono tabular-nums text-xs">
                    Вкладки: {submission.integrity.tabSwitches} ({submission.integrity.awaySeconds} с) · Вставки:{' '}
                    {submission.integrity.pasteAttempts}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 4-Metric Score Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Автоперевірка (із 7,0)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#4338CA] dark:text-[#E0A83B] mt-0.5">
                {submission.autoScore.toFixed(2)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Рубрика вчителя (із 5,0)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-[#E0A83B] mt-0.5">
                {manualScore.toFixed(2)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Підсумкова оцінка (1–12)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {finalGrade} <span className="text-xs font-normal text-slate-500">({totalScore.toFixed(2)})</span>
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Рівень (Наказ МОН № 722)</div>
              <div className="text-sm font-display font-bold text-[#0F172A] dark:text-[#F3F4F6] mt-1.5">
                {achievementLevel}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-[#9CA3AF]">
            Характеристика рівня: {getLevelDescription(finalGrade)}
          </p>
        </section>

        {/* 1. Auto-checked Tasks Breakdown */}
        <section className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-3 print-avoid-break">
          <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
            1. Деталізація автоматично перевірених завдань (№ 1–9, 10.1, 11.1)
          </h2>
          <div className="overflow-x-auto border border-slate-200 dark:border-[#2B3440] rounded-lg">
            <table className="w-full text-xs sm:text-sm border-collapse text-left">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-slate-200 dark:border-[#2B3440]">
                  <th className="py-2 px-3 font-semibold">Завдання</th>
                  <th className="py-2 px-3 font-semibold">§</th>
                  <th className="py-2 px-3 font-semibold">Відповідь учня</th>
                  <th className="py-2 px-3 font-semibold">Правильний ключ</th>
                  <th className="py-2 px-3 font-semibold text-right">Бал</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3440]">
                {evalAuto.details.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 px-3 font-medium">{d.taskLabel}</td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-500">{d.paragraph}</td>
                    <td className="py-2 px-3">{d.givenDisplay}</td>
                    <td className="py-2 px-3 text-emerald-700 dark:text-emerald-400">{d.expectedDisplay}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                      {d.points.toFixed(2)} / {d.maxPoints.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Open Tasks & Interactive Rubric */}
        <section className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-6">
          <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
            2. Експертна перевірка відкритих завдань за аналітичною рубрикою (до 5,0 балів)
          </h2>

          {/* Q10.2 */}
          <div className="space-y-2.5 pb-5 border-b border-slate-200 dark:border-[#2B3440] print-avoid-break">
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-[#F3F4F6]">
              {RUBRIC_DESCRIPTORS.rub10_2.title}
            </h3>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] text-sm whitespace-pre-wrap">
              {submission.answers.q10_2.trim() || '(Відповідь відсутня)'}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <label htmlFor="sel_rub10_2" className="text-xs text-slate-600 dark:text-[#9CA3AF]">
                Оцінка за рубрикою (0 / 0,5 / 1,0 б.):
              </label>
              <select
                id="sel_rub10_2"
                value={rubric.rub10_2}
                onChange={(e) => setRubric({ ...rubric, rub10_2: Number(e.target.value) })}
                className="sm:max-w-md w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              >
                {RUBRIC_DESCRIPTORS.rub10_2.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Q11.2 */}
          <div className="space-y-2.5 pb-5 border-b border-slate-200 dark:border-[#2B3440] print-avoid-break">
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-[#F3F4F6]">
              {RUBRIC_DESCRIPTORS.rub11_2.title}
            </h3>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] text-sm whitespace-pre-wrap">
              {submission.answers.q11_2.trim() || '(Відповідь відсутня)'}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <label htmlFor="sel_rub11_2" className="text-xs text-slate-600 dark:text-[#9CA3AF]">
                Оцінка за рубрикою (0 / 0,5 / 1,0 б.):
              </label>
              <select
                id="sel_rub11_2"
                value={rubric.rub11_2}
                onChange={(e) => setRubric({ ...rubric, rub11_2: Number(e.target.value) })}
                className="sm:max-w-md w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              >
                {RUBRIC_DESCRIPTORS.rub11_2.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Q12 Essay */}
          <div className="space-y-3 print-avoid-break">
            <div className="space-y-0.5">
              <h3 className="font-semibold text-sm text-[#0F172A] dark:text-[#F3F4F6]">
                Завдання 12 · Аргументоване міні-есе (до 3,0 балів)
              </h3>
              <p className="text-xs font-medium text-[#4338CA] dark:text-[#E0A83B]">
                {essayTopicInfo ? `${essayTopicInfo.label}: ${essayTopicInfo.title}` : 'Тему не обрано'}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] text-sm whitespace-pre-wrap leading-relaxed">
              {submission.answers.q12_text.trim() || '(Відповідь відсутня)'}
            </div>

            <div className="space-y-2.5 pt-1">
              {(['rub12_1', 'rub12_2', 'rub12_3', 'rub12_4'] as const).map((key) => {
                const desc = RUBRIC_DESCRIPTORS[key];
                return (
                  <div
                    key={key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-[#2B3440] last:border-none"
                  >
                    <label htmlFor={`sel_${key}`} className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {desc.title}
                    </label>
                    <select
                      id={`sel_${key}`}
                      value={rubric[key]}
                      onChange={(e) => setRubric({ ...rubric, [key]: Number(e.target.value) })}
                      className="sm:max-w-md w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
                    >
                      {desc.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Teacher Feedback */}
          <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-[#2B3440] print-avoid-break">
            <label htmlFor="teacherFeedbackInput" className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              Індивідуальний зворотний зв’язок учителя (рекомендації для ІІ семестру)
            </label>
            <textarea
              id="teacherFeedbackInput"
              rows={3}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Наприклад: упевнено оперуєш поняттями прав дитини й поділу влади; у ІІ семестрі варто посилити аргументацію ролі місцевого самоврядування."
              className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
            />
          </div>
        </section>

        {/* 3. Diagnostic Gap Map (§ 1-7 & Internal GR1-GR3) */}
        <section className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-5 print-avoid-break">
          <div>
            <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
              3. Діагностична карта прогалин (§ 1–7 та внутрішні орієнтири ГР1–ГР3)
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5">
              Допоміжна аналітика для планування корекції у ІІ семестрі (у журнал виставляється одна загальна семестрова оцінка за Наказом МОН № 1427).
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-2.5">
              {paragraphDiag.map((item) => (
                <div key={item.paragraph} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A] dark:text-[#F3F4F6]">
                      <strong className="font-mono mr-1.5">{item.paragraph}</strong>
                      {item.title}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                      {item.earned.toFixed(2)} / {item.possible.toFixed(2)} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#2B3440] overflow-hidden">
                    <div
                      className="h-full bg-[#4338CA] dark:bg-[#E0A83B]"
                      style={{ width: `${Math.min(100, item.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-3">
              {groupDiag.map((g) => (
                <div
                  key={g.group}
                  className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{g.group}</span>
                    <span className="font-mono tabular-nums">{g.percent}%</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">{g.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Print A4 Signature & Copyright Footer */}
          <div className="hidden print-only pt-6 mt-4 border-t border-slate-300 space-y-4">
            <div className="flex justify-between text-xs">
              <span>Учитель громадянської освіти: _______________________</span>
              <span>Дата перевірки: {new Date().toLocaleDateString('uk-UA')}</span>
            </div>
            <p className="text-[10px] text-slate-500">{LICENSE_INFO.protocolNotice}</p>
          </div>
        </section>

        {/* Danger Zone: Reset attempt (only in cloud Teacher Panel, hidden on print) */}
        {onDeleteSubmission && (
          <div className="no-print bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-600 dark:text-[#9CA3AF]">
              <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Скинути спробу учня:</strong> видаляє цю здану роботу з бази даних, дозволяючи повторне проходження.
            </div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                Скинути спробу
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440]"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onDeleteSubmission()}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
                >
                  Підтвердити видалення
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
