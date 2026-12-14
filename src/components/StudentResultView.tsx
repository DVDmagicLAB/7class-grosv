import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, Check, Copy, Download, Printer } from 'lucide-react';
import { LICENSE_INFO } from '../data/licenseInfo';
import type { ClassroomAuthErrorInfo } from '../services/firebase';
import type {
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  SubmissionRecord,
} from '../types/exam';
import {
  buildPlainTextReport,
  evaluateAutoTasks,
  getLevelDescription,
} from '../utils/scoring';
import { ClassroomTurnInCard } from './ClassroomTurnInCard';

interface StudentResultViewProps {
  submission: SubmissionRecord;
  isAutonomous: boolean;
  user: User | null;
  workspaceToken: string | null;
  authBusy: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onConnectWorkspace: () => void;
  classroomContext: { courseId: string | null; workId: string | null };
  publishedAssignments: ClassroomAssignmentRecord[];
  onTurnedInClassroom: (sync: ClassroomSyncInfo) => void;
  onDownloadJson: () => void;
  onOpenTheory: () => void;
}

export function StudentResultView({
  submission,
  isAutonomous,
  user,
  workspaceToken,
  authBusy,
  classroomConnectError = null,
  onConnectWorkspace,
  classroomContext,
  publishedAssignments,
  onTurnedInClassroom,
  onDownloadJson,
  onOpenTheory,
}: StudentResultViewProps) {
  const [copied, setCopied] = useState(false);

  const evalRes = useMemo(() => evaluateAutoTasks(submission.answers), [submission.answers]);
  const isGraded = submission.status === 'graded';

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReport(submission));
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6 print-sheet">
        <div className="space-y-1.5 border-b border-slate-200 dark:border-[#2B3440] pb-5">
          <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
            {submission.fullName} · {submission.className} · Код {submission.variantCode} · Завершено{' '}
            {new Date(submission.finishedAt).toLocaleString('uk-UA')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
            {isGraded ? 'Роботу перевірено вчителем' : 'Роботу успішно завершено'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9CA3AF]">
            {isGraded
              ? getLevelDescription(submission.finalGrade)
              : isAutonomous
                ? 'Завантажте файл протоколу (.json) або скопіюйте текстовий звіт і надішліть вчителеві для перевірки відкритих завдань (№ 10.2, 11.2, 12).'
                : 'Роботу збережено в хмарному журналі вчителя. Додатково рекомендуємо зберегти особисту резервну копію (.json).'}
          </p>
        </div>

        {/* Metrics strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Автоперевірка</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#4338CA] dark:text-[#E0A83B] mt-1">
              {submission.autoScore.toFixed(2)}{' '}
              <span className="text-sm font-normal text-slate-500 dark:text-[#9CA3AF]">/ 7.00</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Відкриті завдання</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F3F4F6] mt-1">
              {isGraded ? (
                <>
                  {submission.manualScore.toFixed(2)}{' '}
                  <span className="text-sm font-normal text-slate-500 dark:text-[#9CA3AF]">/ 5.00</span>
                </>
              ) : (
                <span className="text-base font-sans font-semibold text-amber-700 dark:text-[#E0A83B]">
                  Очікує перевірки
                </span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">
              {isGraded ? 'Підсумкова оцінка' : 'Витрачений час'}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {isGraded ? `${submission.finalGrade} / 12` : `${submission.durationMin} хв`}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Рівень досягнень</div>
            <div className="text-base font-display font-bold text-[#0F172A] dark:text-[#F3F4F6] mt-2">
              {isGraded ? submission.achievementLevel : 'Після рубрики'}
            </div>
          </div>
        </div>

        {/* Teacher Feedback if graded */}
        {isGraded && submission.teacherComment && (
          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 space-y-1">
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Коментар учителя та рекомендації для ІІ семестру
            </div>
            <p className="text-sm text-[#0F172A] dark:text-[#F3F4F6] whitespace-pre-wrap">
              {submission.teacherComment}
            </p>
          </div>
        )}

        {/* Google Classroom Automatic JSON Turn-In */}
        <ClassroomTurnInCard
          submission={submission}
          user={user}
          workspaceToken={workspaceToken}
          authBusy={authBusy}
          classroomConnectError={classroomConnectError}
          onConnectWorkspace={onConnectWorkspace}
          onDownloadJson={onDownloadJson}
          classroomContext={classroomContext}
          publishedAssignments={publishedAssignments}
          onTurnedIn={onTurnedInClassroom}
        />

        {/* Auto-check breakdown table (keys hidden from students by default) */}
        <div className="space-y-3">
          <h2 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F3F4F6]">
            Результати автоматичної перевірки (№ 1–9, 10.1, 11.1)
          </h2>
          <div className="overflow-x-auto border border-slate-200 dark:border-[#2B3440] rounded-xl">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-slate-200 dark:border-[#2B3440] text-xs text-slate-600 dark:text-[#9CA3AF]">
                  <th className="py-2.5 px-3.5 font-semibold">Завдання</th>
                  <th className="py-2.5 px-3.5 font-semibold">Параграф</th>
                  <th className="py-2.5 px-3.5 font-semibold">Ваша відповідь</th>
                  {LICENSE_INFO.showKeysToStudent && (
                    <th className="py-2.5 px-3.5 font-semibold">Ключ</th>
                  )}
                  <th className="py-2.5 px-3.5 font-semibold text-right">Бал</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3440]">
                {evalRes.details.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 px-3.5 font-medium text-[#0F172A] dark:text-[#F3F4F6]">
                      {row.taskLabel}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-xs text-slate-500 dark:text-[#9CA3AF]">
                      {row.paragraph}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300">
                      {row.givenDisplay}
                    </td>
                    {LICENSE_INFO.showKeysToStudent && (
                      <td className="py-2.5 px-3.5 text-emerald-700 dark:text-emerald-400">
                        {row.expectedDisplay}
                      </td>
                    )}
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      {row.points.toFixed(2)} / {row.maxPoints.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-2 no-print">
          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors"
          >
            <Download className="w-4 h-4" />
            Завантажити протокол (.json)
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Звіт скопійовано' : 'Скопіювати текстовий звіт'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
          >
            <Printer className="w-4 h-4" />
            Друк / PDF
          </button>

          <button
            type="button"
            onClick={onOpenTheory}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors ml-auto"
          >
            <BookOpen className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            Відкрити Студію теорії
          </button>
        </div>

        <p className="hidden print-only text-xs text-slate-500 pt-4 border-t border-slate-200">
          {LICENSE_INFO.protocolNotice}
        </p>
      </div>
    </div>
  );
}
