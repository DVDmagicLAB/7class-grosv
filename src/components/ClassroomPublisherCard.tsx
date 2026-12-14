import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GraduationCap,
  Info,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  ClassroomApiError,
  listTeacherCourses,
  publishDiagnosticAssignment,
  type ClassroomCourse,
} from '../services/classroomApi';
import {
  clearWorkspaceAccessToken,
  type ClassroomAuthErrorInfo,
} from '../services/firebase';
import {
  deleteClassroomAssignmentRecord,
  saveClassroomAssignmentRecord,
} from '../services/firestoreRepo';
import type { ClassroomAssignmentRecord } from '../types/exam';
import { ConfirmActionModal } from './ConfirmActionModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ClassroomPublisherCardProps {
  workspaceToken: string | null;
  authBusy: boolean;
  classroomConnectError?: ClassroomAuthErrorInfo | null;
  onConnectWorkspace: () => void;
  assignments: ClassroomAssignmentRecord[];
  onAssignmentsChange: (next: ClassroomAssignmentRecord[]) => void;
}

const DEFAULT_ASSIGNMENT_TITLE = 'Діагностична семестрова робота за І семестр (§ 1–7)';
const DEFAULT_ASSIGNMENT_DESCRIPTION =
  'Перейдіть за посиланням нижче, увійдіть через Google, виконайте 12 завдань діагностичної роботи з громадянської освіти (7 клас) та натисніть «Здати у Google Classroom», щоб автоматично прикріпити свій JSON-протокол.';

export function ClassroomPublisherCard({
  workspaceToken,
  authBusy,
  classroomConnectError = null,
  onConnectWorkspace,
  assignments,
  onAssignmentsChange,
}: ClassroomPublisherCardProps) {
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [title, setTitle] = useState(DEFAULT_ASSIGNMENT_TITLE);
  const [description, setDescription] = useState(DEFAULT_ASSIGNMENT_DESCRIPTION);
  const [dueDateIso, setDueDateIso] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchCourses = useCallback(async () => {
    if (!workspaceToken) {
      setCourses([]);
      return;
    }
    setLoadingCourses(true);
    setApiError(null);
    try {
      const list = await listTeacherCourses(workspaceToken);
      setCourses(list);
      setSelectedCourseId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id || '';
      });
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setApiError(
        err instanceof Error ? err.message : 'Не вдалося завантажити список курсів Google Classroom.',
      );
    } finally {
      setLoadingCourses(false);
    }
  }, [workspaceToken]);

  useEffect(() => {
    void fetchCourses();
  }, [fetchCourses]);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;

  const handleConfirmPublish = async () => {
    if (!workspaceToken || !selectedCourse) return;
    setPublishing(true);
    setApiError(null);
    setSuccessNotice(null);
    try {
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const published = await publishDiagnosticAssignment(workspaceToken, {
        courseId: selectedCourse.id,
        title,
        description,
        dueDateIso: dueDateIso || undefined,
        appBaseUrl: baseUrl,
      });

      const saved = await saveClassroomAssignmentRecord({
        courseWorkId: published.courseWorkId,
        courseId: selectedCourse.id,
        courseName: selectedCourse.name,
        courseSection: selectedCourse.section || '',
        title: published.title,
        alternateLink: published.alternateLink,
        launchUrl: published.launchUrl,
        maxPoints: 12,
      });

      onAssignmentsChange([saved, ...assignments.filter((a) => a.courseWorkId !== saved.courseWorkId)]);
      setConfirmOpen(false);
      setSuccessNotice(
        `Завдання «${saved.title}» (12 б.) опубліковано в курсі «${saved.courseName}». Учні можуть переходити за посиланням у Classroom і здавати JSON-протоколи напряму.`,
      );
    } catch (err) {
      if (err instanceof ClassroomApiError && err.isAuthExpired) {
        clearWorkspaceAccessToken();
      }
      setApiError(
        err instanceof Error ? err.message : 'Не вдалося опублікувати завдання у Google Classroom.',
      );
      setConfirmOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyLaunchUrl = async (assignment: ClassroomAssignmentRecord) => {
    try {
      await navigator.clipboard.writeText(assignment.launchUrl);
      setCopiedId(assignment.courseWorkId);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setCopiedId(null);
    }
  };

  const handleRemoveRegistryEntry = async (courseWorkId: string) => {
    setRemovingId(courseWorkId);
    try {
      await deleteClassroomAssignmentRecord(courseWorkId);
      onAssignmentsChange(assignments.filter((a) => a.courseWorkId !== courseWorkId));
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Не вдалося прибрати запис із реєстру застосунку.',
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#2B3440] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#4338CA]/10 dark:bg-[#E0A83B]/15 text-[#4338CA] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-[#0F172A] dark:text-[#F3F4F6]">
              Інтеграція з Google Classroom
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
              Опублікуйте 12-бальне завдання звідси, щоб учні автоматично прикріплювали JSON-протоколи через Google Drive, а ви могли передавати чернетки оцінок у журнал Classroom.
            </p>
          </div>
        </div>

        {workspaceToken && (
          <button
            type="button"
            disabled={loadingCourses}
            onClick={() => void fetchCourses()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#1C232D] hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-[#0F172A] dark:text-[#F3F4F6] self-start sm:self-center shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCourses ? 'animate-spin' : ''}`} />
            Оновити курси
          </button>
        )}
      </div>

      {successNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-2.5 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successNotice}</span>
        </div>
      )}

      {classroomConnectError && !workspaceToken && (
        <div
          className={`p-4 rounded-xl border space-y-2.5 text-xs sm:text-sm ${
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
            <p className="leading-relaxed font-medium">{classroomConnectError.message}</p>
          </div>
          {(classroomConnectError.isPolicyEnforced || classroomConnectError.isCancelled) && (
            <ul className="list-disc pl-8 space-y-1 text-xs opacity-95">
              <li>
                Хмарний журнал робіт, оцінювання за рубрикою, аналітика § 1–7, експорт відомості (.csv) та друк A4 працюють повністю без Classroom API.
              </li>
              <li>
                Для шкільного Google Workspace: адміністратор домену може додати цей застосунок до списку довірених у консолі Google Admin.
              </li>
              <li>
                Якщо в акаунті ввімкнено Додатковий захист Google: для прямої синхронізації з Classroom можна використати звичайний акаунт @gmail.com, доданий співвикладачем курсу.
              </li>
            </ul>
          )}
        </div>
      )}

      {apiError && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-red-700 dark:text-red-300">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
          {!workspaceToken && (
            <GoogleSignInButton
              label="Оновити доступ Google"
              busy={authBusy}
              onClick={onConnectWorkspace}
            />
          )}
        </div>
      )}

      {/* Connect gate when in-memory Workspace token is absent */}
      {!workspaceToken ? (
        <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              Підключіть доступ учителя до Google Classroom і Google Drive
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF]">
              Запитуються 5 учительських прав (курси, завдання, список класу та файли протоколів). Після підтвердження відкриється список ваших активних курсів.
            </p>
          </div>
          <div className="shrink-0">
            <GoogleSignInButton
              label="Підключити Google Classroom"
              busy={authBusy}
              busyLabel="Підключення…"
              onClick={onConnectWorkspace}
            />
          </div>
        </div>
      ) : loadingCourses ? (
        <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] space-y-3">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-[#2B3440] animate-pulse" />
          <div className="h-10 w-full rounded-lg bg-slate-200/80 dark:bg-[#2B3440]/80 animate-pulse" />
        </div>
      ) : courses.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] text-sm text-slate-600 dark:text-[#9CA3AF]">
          У вашому обліковому записі Google Classroom поки що немає активних курсів, де ви є викладачем. Створіть курс у Classroom і натисніть «Оновити курси».
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4 space-y-1.5">
            <label htmlFor="classroomCourseSelect" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Курс у Google Classroom
            </label>
            <select
              id="classroomCourseSelect"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                  {course.section ? ` (${course.section})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            <label htmlFor="classroomTitleInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Назва завдання (макс. 12 балів)
            </label>
            <input
              id="classroomTitleInput"
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label htmlFor="classroomDueDate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Термін здачі (необов’язково)
            </label>
            <input
              id="classroomDueDate"
              type="date"
              value={dueDateIso}
              onChange={(e) => setDueDateIso(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="lg:col-span-9 space-y-1.5">
            <label htmlFor="classroomDescInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Інструкція для учнів у Classroom
            </label>
            <textarea
              id="classroomDescInput"
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              disabled={!selectedCourse || title.trim().length < 2 || publishing}
              onClick={() => setConfirmOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] disabled:opacity-45"
            >
              <Send className="w-4 h-4" />
              Опублікувати (12 б.)
            </button>
          </div>
        </div>
      )}

      {/* Published Classroom Assignments Registry */}
      {assignments.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-[#2B3440]">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9CA3AF]">
            Опубліковані завдання з підтримкою двосторонньої синхронізації ({assignments.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-[#2B3440] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
            {assignments.map((item) => (
              <div
                key={item.courseWorkId}
                className="p-3.5 bg-[#F8FAFC]/70 dark:bg-[#0E1116]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-sm text-[#0F172A] dark:text-[#F3F4F6] truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                    {item.courseName}
                    {item.courseSection ? ` · ${item.courseSection}` : ''} · 12 балів
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyLaunchUrl(item)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-slate-700 dark:text-[#F3F4F6]"
                  >
                    {copiedId === item.courseWorkId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Скопійовано
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Посилання для учнів
                      </>
                    )}
                  </button>

                  {item.alternateLink && (
                    <a
                      href={item.alternateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-slate-700 dark:text-[#F3F4F6]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Classroom
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={removingId === item.courseWorkId}
                    onClick={() => void handleRemoveRegistryEntry(item.courseWorkId)}
                    title="Прибрати зі списку застосунку (завдання в Classroom залишиться)"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog before creating CourseWork in Classroom */}
      <ConfirmActionModal
        open={confirmOpen}
        title="Опублікувати завдання в Google Classroom?"
        description="У вибраному курсі Google Classroom буде створено нове 12-бальне завдання з прямим посиланням на діагностичну роботу. Учні курсу отримають сповіщення від Classroom."
        details={
          selectedCourse
            ? [
                {
                  label: 'Курс',
                  value: selectedCourse.section
                    ? `${selectedCourse.name} (${selectedCourse.section})`
                    : selectedCourse.name,
                },
                { label: 'Назва завдання', value: title.trim() },
                { label: 'Максимальний бал', value: '12 балів' },
                {
                  label: 'Термін здачі',
                  value: dueDateIso
                    ? new Date(`${dueDateIso}T23:59:00`).toLocaleDateString('uk-UA')
                    : 'Без обмеження дати',
                },
              ]
            : undefined
        }
        confirmLabel="Підтвердити публікацію"
        busy={publishing}
        busyLabel="Публікація в Classroom…"
        onConfirm={() => void handleConfirmPublish()}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
