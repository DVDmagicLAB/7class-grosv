import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  GraduationCap,
  Play,
  ShieldAlert,
} from 'lucide-react';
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

const HERO_IMAGE_PATH = './src/assets/images/hero_civic_compass_1797283508698.jpg';

const LEVEL_MATRIX = [
  {
    roman: 'I',
    level: 'Початковий',
    tasks: '№ 1–6 · Вибір однієї відповіді (§ 1–5, § 7)',
    pts: '3,0 б.',
  },
  {
    roman: 'II',
    level: 'Середній',
    tasks: '№ 7–9 · Відповідність, Правда/Міф, банк термінів',
    pts: '3,0 б.',
  },
  {
    roman: 'III',
    level: 'Достатній',
    tasks: '№ 10–11 · Два ситуаційні кейси (тест + правовий план)',
    pts: '3,0 б.',
  },
  {
    roman: 'IV',
    level: 'Високий',
    tasks: '№ 12 · Аргументоване міні-есе на вибір (Тема А або Б)',
    pts: '3,0 б.',
  },
] as const;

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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const canStart = Boolean(user || autonomousMode);
  const fromClassroom = Boolean(classroomContext?.courseId);

  return (
    <div className="space-y-8">
      {/* Main 12-Column Asymmetric Academic Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
        {/* Left Academic Overview & Editorial Hero Column (7 cols) */}
        <section className="lg:col-span-7 flex flex-col justify-between gap-6">
          {/* Editorial Hero Card with Bespoke Brass-and-Cobalt Compass Illustration */}
          <div className="relative overflow-hidden rounded-2xl border border-[#E5DFD3] dark:border-[#263145] bg-[#F5F0E4] dark:bg-[#151B26]">
            {/* Background editorial photograph or resilient CSS/SVG fallback */}
            <div className="relative min-h-[250px] sm:min-h-[285px] flex items-end sm:items-center">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Латунний компас на теплому архівному папері з кобальтовими геометричними меридіанами"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover object-right opacity-90 dark:opacity-55"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-[#F3EFE6] via-[#EAE2D2] to-[#DCE4F2] dark:from-[#151B26] dark:via-[#1A2438] dark:to-[#1E2C47] flex items-center justify-end pr-10"
                >
                  <Compass className="w-36 h-36 text-[#1E3A8A]/15 dark:text-[#E0A83B]/15 stroke-[1.2]" />
                </div>
              )}

              {/* Measured Directional Scrim guaranteeing >= 4.5:1 text contrast over warm paper negative space */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#FAF7F1] via-[#FAF7F1]/90 sm:via-[#FAF7F1]/82 to-[#FAF7F1]/25 sm:to-transparent dark:from-[#131924] dark:via-[#131924]/92 sm:dark:via-[#131924]/82 dark:to-[#131924]/30 sm:dark:to-transparent"
              />

              {/* Hero Editorial Copy */}
              <div className="relative z-10 p-6 sm:p-8 max-w-[34rem] space-y-4">
                <p className="text-xs font-semibold tracking-wide text-[#1E3A8A] dark:text-[#E0A83B]">
                  Громадянська освіта · 7 клас НУШ · І семестр (§ 1–7)
                </p>

                <h1 className="font-editorial text-3xl sm:text-[2.35rem] font-bold tracking-tight text-[#141B29] dark:text-[#F3F0E8] leading-[1.15]">
                  Діагностична семестрова робота
                </h1>

                <p className="text-sm sm:text-[15px] text-[#3F495A] dark:text-[#C8CDD8] leading-relaxed">
                  Охоплює розділи «Самоідентифікація, гідність і права людини» (§ 1–3) та «Людина, держава, демократія» (§ 4–7). Чернетка зберігається автоматично після кожної відповіді.
                </p>

                {/* Quiet unboxed key facts with typographic separators */}
                <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#525C6E] dark:text-[#A3ACB9]">
                  <span>
                    <strong className="text-[#141B29] dark:text-[#F3F0E8]">12</strong> завдань
                  </span>
                  <span aria-hidden="true" className="text-[#B8860B]">
                    ·
                  </span>
                  <span>
                    <strong className="text-[#141B29] dark:text-[#F3F0E8]">12,0</strong> балів
                  </span>
                  <span aria-hidden="true" className="text-[#B8860B]">
                    ·
                  </span>
                  <span>
                    <strong className="text-[#141B29] dark:text-[#F3F0E8]">45</strong> хв
                  </span>
                  <span aria-hidden="true" className="text-[#B8860B]">
                    ·
                  </span>
                  <span>Шкала МОН № 722</span>
                </div>
              </div>
            </div>
          </div>

          {/* Academic 4-Level Assessment Ledger */}
          <div className="bg-white dark:bg-[#151B26] border border-[#E5DFD3] dark:border-[#263145] rounded-2xl overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#EDE7DB] dark:border-[#263145] flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display font-bold text-sm sm:text-base text-[#141B29] dark:text-[#F3F0E8]">
                Структура діагностичної роботи
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#525C6E] dark:text-[#9CA3AF]">
                7,0 автоперевірка + 5,0 рубрика вчителя
              </span>
            </div>

            <div className="divide-y divide-[#F0EBE0] dark:divide-[#222C3E] text-sm">
              {LEVEL_MATRIX.map((row) => (
                <div
                  key={row.roman}
                  className="px-5 sm:px-6 py-3.5 flex items-baseline justify-between gap-4 hover:bg-[#FAF7F1]/70 dark:hover:bg-[#1A2231]/60 transition-colors"
                >
                  <div className="flex items-baseline gap-3.5 min-w-0">
                    <span className="font-editorial font-bold text-sm text-[#B8860B] dark:text-[#E0A83B] w-6 shrink-0">
                      {row.roman}.
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-[#141B29] dark:text-[#F3F0E8]">
                        {row.level}
                      </span>
                      <span className="text-[#C0B6A3] dark:text-[#4B5563] mx-2">·</span>
                      <span className="text-[#525C6E] dark:text-[#A3ACB9]">{row.tasks}</span>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E0A83B] shrink-0">
                    {row.pts}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Warm Linen Theory Studio Invitation */}
          <div className="bg-[#F3EFE6] dark:bg-[#18202E] border border-[#E2D9C8] dark:border-[#283347] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display font-bold text-base text-[#141B29] dark:text-[#F3F0E8]">
                Повторіть ключові поняття перед початком
              </h3>
              <p className="text-sm text-[#525C6E] dark:text-[#A3ACB9] leading-relaxed">
                У Студії теорії зібрано 5 мініуроків (§ 1–7), 2 інтерактивні тренажери та глосарій. Після старту роботи доступ до теорії автоматично зачиняється.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTheory}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border border-[#D4C9B5] dark:border-[#34425B] bg-white dark:bg-[#121722] text-[#141B29] dark:text-[#F3F0E8] hover:border-[#1E3A8A] hover:text-[#1E3A8A] dark:hover:border-[#E0A83B] dark:hover:text-[#E0A83B] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#1E3A8A] dark:text-[#E0A83B]" />
              Студія теорії
            </button>
          </div>
        </section>

        {/* Right Student Registration & Start Card (5 cols) */}
        <section className="lg:col-span-5 bg-white dark:bg-[#151B26] border border-[#E5DFD3] dark:border-[#263145] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_10px_32px_rgba(30,58,138,0.06)] dark:shadow-none">
          {/* Subtle academic cobalt-to-gold top accent hairline */}
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2B4C9B] to-[#C69214] dark:from-[#E0A83B] dark:via-[#C69214] dark:to-[#3B82F6]"
          />

          <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-mono uppercase tracking-wider text-[#B8860B] dark:text-[#E0A83B]">
                  Крок 1 · Допуск до бланка
                </p>
                <h2 className="font-editorial font-bold text-2xl text-[#141B29] dark:text-[#F3F0E8]">
                  Профіль учасника
                </h2>
                <p className="text-sm text-[#525C6E] dark:text-[#A3ACB9] leading-relaxed">
                  Увійдіть через Google для хмарного збереження та здачі в Classroom або скористайтеся автономним режимом.
                </p>
              </div>

              {fromClassroom && (
                <div className="p-3.5 rounded-xl bg-[#EEF3FB] dark:bg-[#1C2840] border border-[#C7D7F2] dark:border-[#314468] flex items-start gap-2.5 text-xs text-[#141B29] dark:text-[#F3F0E8]">
                  <GraduationCap className="w-4 h-4 text-[#1E3A8A] dark:text-[#E0A83B] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Відкрито із завдання Google Classroom
                    {classroomAssignmentTitle ? ` («${classroomAssignmentTitle}»)` : ''}. Після завершення зможете в один клік прикріпити JSON-протокол і здати його в Classroom.
                  </span>
                </div>
              )}

              {/* Google Auth or Autonomous Mode */}
              {user ? (
                <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-900/60 flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate font-medium">
                    Google підключено · {user.displayName || 'Авторизовано'}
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

                  <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#525C6E] dark:text-[#C8CDD8] cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={autonomousMode}
                      onChange={(e) => onAutonomousChange(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded accent-[#1E3A8A] dark:accent-[#E0A83B]"
                    />
                    <span className="leading-snug">
                      <strong className="font-semibold text-[#141B29] dark:text-[#F3F0E8]">
                        Автономний режим (без Google)
                      </strong>{' '}
                      — збережете файл протоколу (.json) для передачі вчителеві.
                    </span>
                  </label>
                </div>
              )}

              {/* Student Fields */}
              <div className="space-y-4 pt-1 border-t border-[#F0EBE0] dark:border-[#222C3E]">
                <div className="pt-3">
                  <label
                    htmlFor="studentFullName"
                    className="block text-sm font-semibold text-[#141B29] dark:text-[#F3F0E8] mb-1.5"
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
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#DCD4C6] dark:border-[#2B374C] bg-[#FAF7F1]/55 dark:bg-[#0E121A] text-[#141B29] dark:text-[#F3F0E8] placeholder:text-[#8E897E] dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#111620] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="studentClassSelect"
                    className="block text-sm font-semibold text-[#141B29] dark:text-[#F3F0E8] mb-1.5"
                  >
                    Клас
                  </label>
                  <select
                    id="studentClassSelect"
                    value={profile.className}
                    onChange={(e) =>
                      onProfileChange({ ...profile, className: e.target.value as ClassName })
                    }
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#DCD4C6] dark:border-[#2B374C] bg-[#FAF7F1]/55 dark:bg-[#0E121A] text-[#141B29] dark:text-[#F3F0E8]"
                  >
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF7F1] dark:bg-[#1A2231] border border-[#E8E1D4] dark:border-[#283347] space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#525C6E] dark:text-[#A3ACB9]">
                    <Clock className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#E0A83B] shrink-0" />
                    <span>
                      Рекомендований час: <strong className="font-mono text-[#141B29] dark:text-[#F3F0E8]">45 хв</strong> (подовження не знижує бал)
                    </span>
                  </div>
                  <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#525C6E] dark:text-[#C8CDD8] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={profile.adaptedMode}
                      onChange={(e) =>
                        onProfileChange({ ...profile, adaptedMode: e.target.checked })
                      }
                      className="mt-1 w-4 h-4 rounded accent-[#1E3A8A] dark:accent-[#E0A83B]"
                    />
                    <span className="leading-snug">
                      <strong className="font-semibold text-[#141B29] dark:text-[#F3F0E8]">
                        Адаптований режим (без таймера)
                      </strong>{' '}
                      — спокійний індивідуальний темп виконання.
                    </span>
                  </label>
                </div>
              </div>

              {validationError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}
            </div>

            {/* Primary Action CTAs */}
            <div className="space-y-2.5 pt-2">
              {hasSubmittedWork ? (
                <button
                  type="button"
                  onClick={onOpenResult}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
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
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      Продовжити збережену спробу
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onProceedToPledge}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] text-white dark:bg-[#E0A83B] dark:hover:bg-[#EBB64C] dark:text-[#0E121A] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span>
                      {hasSavedDraft ? 'Почати нову спробу' : 'Перейти до декларації та старту'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
