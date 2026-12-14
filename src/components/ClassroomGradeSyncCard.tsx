import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, GraduationCap } from 'lucide-react';
import type { ClassroomAssignmentRecord, SubmissionRecord } from '../types/exam';
import { buildClassroomFeedbackSnippet } from '../utils/journalExport';

interface ClassroomGradeSyncCardProps {
  submission: SubmissionRecord;
  manualScore: number;
  finalGrade: number;
  achievementLevel: string;
  teacherComment: string;
  hasUnsavedChanges?: boolean;
  assignments: ClassroomAssignmentRecord[];
}

export function ClassroomGradeSyncCard({
  submission,
  manualScore,
  finalGrade,
  achievementLevel,
  teacherComment,
  hasUnsavedChanges = false,
  assignments,
}: ClassroomGradeSyncCardProps) {
  const [copied, setCopied] = useState(false);

  const matchedAssignment = useMemo(() => {
    const byClass = assignments.find(
      (a) =>
        a.alternateLink &&
        (a.courseSection === submission.className ||
          a.courseName.includes(submission.className)),
    );
    if (byClass) return byClass;
    return assignments.find((a) => Boolean(a.alternateLink)) || null;
  }, [assignments, submission.className]);

  const classroomHref = matchedAssignment?.alternateLink || 'https://classroom.google.com';

  const handleCopyFeedback = async () => {
    const text = buildClassroomFeedbackSnippet({
      fullName: submission.fullName,
      className: submission.className,
      autoScore: submission.autoScore,
      manualScore,
      finalGrade,
      achievementLevel,
      teacherComment,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="no-print bg-white dark:bg-[#161B22] border border-[#E5DFD3] dark:border-[#263145] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#1E3A8A]/10 dark:bg-[#E0A83B]/15 text-[#1E3A8A] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
          <GraduationCap className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#141B29] dark:text-[#F3F0E8]">
            Перенесення оцінки в Google Classroom
          </h2>
          <p className="text-xs text-[#5A6475] dark:text-[#9CA3AF]">
            Поточний результат: <strong className="font-mono text-[#141B29] dark:text-[#F3F0E8]">{finalGrade} / 12</strong> ({achievementLevel}).
            {hasUnsavedChanges
              ? ' Не забудьте натиснути «Зберегти оцінку» перед виходом.'
              : ' Скопіюйте підсумок і вставте у приватний коментар учня в Classroom.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => void handleCopyFeedback()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#1E3A8A] hover:bg-[#172D6B] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E121A] transition-colors"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Скопійовано' : 'Копіювати оцінку й відгук'}
        </button>

        <a
          href={classroomHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-[#FAF7F1] dark:bg-[#0E121A] hover:border-[#1E3A8A] dark:hover:border-[#E0A83B] text-[#141B29] dark:text-[#F3F0E8] transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          {matchedAssignment ? 'Відкрити завдання' : 'Google Classroom'}
        </a>
      </div>
    </section>
  );
}
