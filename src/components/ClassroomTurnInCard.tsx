import { useMemo } from 'react';
import { CheckCircle2, Download, ExternalLink, GraduationCap } from 'lucide-react';
import type { ClassroomAssignmentRecord, SubmissionRecord } from '../types/exam';

interface ClassroomTurnInCardProps {
  submission: SubmissionRecord;
  isAutonomous: boolean;
  onDownloadJson: () => void;
  classroomContext: { courseId: string | null; workId: string | null };
  publishedAssignments: ClassroomAssignmentRecord[];
}

export function ClassroomTurnInCard({
  submission,
  isAutonomous,
  onDownloadJson,
  classroomContext,
  publishedAssignments,
}: ClassroomTurnInCardProps) {
  const safeFilename = useMemo(() => {
    const safeName = (submission.fullName || 'student').replace(/[^a-zA-Zа-яА-ЯіІїЇєЄ0-9_-]+/g, '_');
    return `protokol_GO7_sem1_${safeName}.json`;
  }, [submission.fullName]);

  const matchedAssignment = useMemo(() => {
    if (classroomContext.workId) {
      const exact = publishedAssignments.find((a) => a.courseWorkId === classroomContext.workId);
      if (exact) return exact;
    }
    if (classroomContext.courseId) {
      const byCourse = publishedAssignments.find((a) => a.courseId === classroomContext.courseId);
      if (byCourse) return byCourse;
    }
    const byClass = publishedAssignments.find(
      (a) =>
        a.courseSection === submission.className ||
        a.courseName.includes(submission.className),
    );
    if (byClass) return byClass;
    return publishedAssignments.find((a) => Boolean(a.alternateLink)) || null;
  }, [classroomContext.workId, classroomContext.courseId, publishedAssignments, submission.className]);

  const classroomHref = matchedAssignment?.alternateLink || 'https://classroom.google.com';

  return (
    <div className="no-print p-5 rounded-xl bg-[#FAF7F1] dark:bg-[#131823] border border-[#E5DFD3] dark:border-[#263145] space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#1E3A8A]/10 dark:bg-[#E0A83B]/15 text-[#1E3A8A] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display font-bold text-sm sm:text-base text-[#141B29] dark:text-[#F3F0E8]">
            Здача протоколу в Google Classroom
          </h2>
          <p className="text-xs sm:text-sm text-[#5A6475] dark:text-[#9CA3AF]">
            {isAutonomous
              ? 'Завантажте файл протоколу (.json) та прикріпіть його до завдання вчителя в Google Classroom.'
              : 'Завантажте особисту копію протоколу (.json) та за потреби прикріпіть її у Google Classroom і натисніть «Позначити як виконане».'}
          </p>
        </div>
      </div>

      {!isAutonomous && (
        <div className="p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>Вашу роботу вже автоматично збережено у хмарному журналі вчителя.</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="text-xs text-[#5A6475] dark:text-[#9CA3AF]">
          Файл: <code className="font-mono text-[#141B29] dark:text-[#F3F0E8]">{safeFilename}</code>
          {matchedAssignment && (
            <span className="block mt-0.5">
              Завдання: <strong className="text-[#141B29] dark:text-[#F3F0E8]">{matchedAssignment.title}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#1E3A8A] hover:bg-[#172D6B] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E121A] transition-colors"
          >
            <Download className="w-4 h-4" />
            1. Завантажити (.json)
          </button>

          <a
            href={classroomHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#161B22] hover:border-[#1E3A8A] dark:hover:border-[#E0A83B] text-[#141B29] dark:text-[#F3F0E8] transition-colors"
          >
            2. Відкрити Classroom
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
