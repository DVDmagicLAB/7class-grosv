import type { User } from 'firebase/auth';
import { ArrowRight, BookOpen, CheckCircle2, Clock, GraduationCap, Play, ShieldAlert } from 'lucide-react';
import { CLASS_OPTIONS } from '../data/examData';
import type { ClassName, StudentProfileInput } from '../types/exam';
import { GoogleSignInButton } from './GoogleSignInButton';

interface StudentProfileCardProps {
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  classroomContext?: { courseId: string | null; workId: string | null };
  classroomAssignmentTitle?: string | null;
  profile: StudentProfileInput;
  onProfileChange: (next: StudentProfileInput) => void;
  autonomousMode: boolean;
  onAutonomousChange: (enabled: boolean) => void;
  hasSavedDraft: boolean;
  hasSubmittedWork: boolean;
  validationError: string | null;
  onProceedToPledge: () => void;
  onResumeDraft: () => void;
  onOpenTheory: () => void;
  onOpenResult: () => void;
}

export function StudentProfileCard({
  user,
  authBusy,
  onSignIn,
  classroomContext,
  classroomAssignmentTitle,
  profile,
  onProfileChange,
  autonomousMode,
  onAutonomousChange,
  hasSavedDraft,
  hasSubmittedWork,
  validationError,
  onProceedToPledge,
  onResumeDraft,
  onOpenTheory,
  onOpenResult,
}: StudentProfileCardProps) {
  const canStart = Boolean(user || autonomousMode);
  const fromClassroom = Boolean(classroomContext?.courseId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      {/* Left Overview Column */}
      <section className="lg:col-span-7 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-[#9CA3AF]">
            Громадянська освіта · 7 клас · І семестр (§ 1–7) · 12-бальна шкала
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-[#0F172A] dark:text-[#F3F4F6] leading-tight">
            Діагностична семестрова робота за І семестр
          </h1>
          <p className="text-base text-slate-600 dark:text-[#9CA3AF] leading-relaxed max-w-[62ch]">
            Робота охоплює теми «Самоідентифікація, гідність і права людини» (§ 1–3) та «Людина, держава, демократія» (§ 4–7). Усі відповіді автоматично зберігаються у браузері на випадок перебоїв зі зв’язком.
          </p>
        </div>

        {/* Clean 4-Level Assessment Matrix */}
        <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#2B3440] flex items-center justify-between">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#0F172A] dark:text-[#F3F4F6]">
              Структура роботи (12 завдань · 12,0 балів)
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
              7,0 авто + 5,0 рубрика
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#2B3440] text-sm">
            {[
              {
                level: 'І. Початковий',
                tasks: '№ 1–6 · Вибір 1 відповіді (§ 1–5, § 7)',
                pts: '3,0 б.',
              },
              {
                level: 'ІІ. Середній',
                tasks: '№ 7–9 · Відповідність, Правда/Міф, банк термінів',
                pts: '3,0 б.',
              },
              {
                level: 'ІІІ. Достатній',
                tasks: '№ 10–11 · Два ситуаційні кейси (тест + правовий план)',
                pts: '3,0 б.',
              },
              {
                level: 'IV. Високий',
                tasks: '№ 12 · Аргументоване міні-есе на вибір (Тема А або Б)',
                pts: '3,0 б.',
              },
            ].map((row) => (
              <div key={row.level} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">{row.level}</span>
                  <span className="text-slate-400 mx-2">·</span>
                  <span className="text-slate-600 dark:text-[#9CA3AF]">{row.tasks}</span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-[#4338CA] dark:text-[#E0A83B] shrink-0">
                  {row.pts}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Optional Theory Studio Entry */}
        <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F3F4F6]">
              Хочете повторити матеріал перед початком?
            </h3>
            <p className="text-sm text-slate-600 dark:text-[#9CA3AF]">
              У Студії теорії є 5 мініуроків (§ 1–7), 2 інтерактивні тренажери та словник понять. Під час роботи доступ до теорії автоматично зачиняється.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTheory}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#1C232D] text-[#0F172A] dark:text-[#F3F4F6] hover:border-[#4338CA] dark:hover:border-[#E0A83B] transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            Відкрити Студію теорії
          </button>
        </div>
      </section>

      {/* Right Concise Student Profile Card */}
      <section className="lg:col-span-5 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
        <div className="space-y-5">
          <div>
            <h2 className="font-display font-bold text-xl text-[#0F172A] dark:text-[#F3F4F6]">
              Профіль учня
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#9CA3AF] mt-1">
              Увійдіть через Google для хмарного збереження або оберіть автономний режим із вивантаженням файлу протоколу.
            </p>
          </div>

          {fromClassroom && (
            <div className="p-3 rounded-lg bg-[#4338CA]/8 dark:bg-[#E0A83B]/10 border border-[#4338CA]/25 dark:border-[#E0A83B]/30 flex items-start gap-2.5 text-xs text-[#0F172A] dark:text-[#F3F4F6]">
              <GraduationCap className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
              <span>
                Відкрито із завдання Google Classroom
                {classroomAssignmentTitle ? ` («${classroomAssignmentTitle}»)` : ''}. Після завершення роботи ви зможете в один клік прикріпити JSON-протокол і здати його в Classroom.
              </span>
            </div>
          )}

          {/* Auth block */}
          {user ? (
            <div className="p-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">
                Акаунт Google підключено ({user.displayName || 'Авторизовано'})
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              <GoogleSignInButton
                label="Увійти через Google (рекомендовано)"
                busy={authBusy}
                busyLabel="Підключення Google…"
                onClick={onSignIn}
                fullWidth
              />

              <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autonomousMode}
                  onChange={(e) => onAutonomousChange(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-[#4338CA] dark:accent-[#E0A83B]"
                />
                <span>
                  <strong className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                    Автономний режим (без Google)
                  </strong>{' '}
                  — після завершення збережете файл протоколу (.json) для передачі вчителеві.
                </span>
              </label>
            </div>
          )}

          {/* Profile fields: Full name + Class (7-A..7-D) + Adapted Mode */}
          <div className="space-y-4 pt-1">
            <div>
              <label
                htmlFor="studentFullName"
                className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-1.5"
              >
                Прізвище та ім’я
              </label>
              <input
                id="studentFullName"
                type="text"
                maxLength={140}
                value={profile.fullName}
                onChange={(e) => onProfileChange({ ...profile, fullName: e.target.value })}
                placeholder="Наприклад: Коваленко Дарина"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="studentClassSelect"
                className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-1.5"
              >
                Клас
              </label>
              <select
                id="studentClassSelect"
                value={profile.className}
                onChange={(e) =>
                  onProfileChange({ ...profile, className: e.target.value as ClassName })
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#9CA3AF]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Орієнтовний час виконання: <strong className="font-mono">45 хв</strong> (подовження не впливає на оцінку)
                </span>
              </div>
              <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={profile.adaptedMode}
                  onChange={(e) => onProfileChange({ ...profile, adaptedMode: e.target.checked })}
                  className="mt-1 w-4 h-4 rounded accent-[#4338CA] dark:accent-[#E0A83B]"
                />
                <span>
                  <strong className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                    Адаптований режим (без обмеження часу)
                  </strong>{' '}
                  — таймер приховується, темп виконання вільний.
                </span>
              </label>
            </div>
          </div>

          {validationError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Action CTAs */}
        <div className="space-y-2.5 pt-2">
          {hasSubmittedWork ? (
            <button
              type="button"
              onClick={onOpenResult}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              Переглянути здану роботу та результат
            </button>
          ) : (
            <>
              {hasSavedDraft && (
                <button
                  type="button"
                  onClick={onResumeDraft}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                >
                  <Play className="w-4 h-4" />
                  Продовжити збережену спробу
                </button>
              )}

              <button
                type="button"
                disabled={!canStart}
                onClick={onProceedToPledge}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>{hasSavedDraft ? 'Почати нову спробу' : 'Перейти до декларації та старту'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
