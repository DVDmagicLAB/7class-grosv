import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ESSAY_CHECKLIST,
  GLOSSARY_ITEMS,
  POWER_BRANCH_LABELS,
  POWER_TRAINER_CARDS,
  RIGHTS_TRAINER_STEPS,
  THEORY_LESSONS,
  type PowerTrainerCard,
} from '../data/theoryData';

interface TheoryStudioProps {
  onBackToProfile: () => void;
  onStartExamFromTheory: () => void;
  hasSubmission: boolean;
}

type StudioSection = 'lessons' | 'trainer-power' | 'trainer-rights' | 'glossary';

export function TheoryStudio({
  onBackToProfile,
  onStartExamFromTheory,
  hasSubmission,
}: TheoryStudioProps) {
  const [section, setSection] = useState<StudioSection>('lessons');
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [quickCheckAnswers, setQuickCheckAnswers] = useState<Record<string, number>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Trainer 1: Separation of Powers
  const [powerIdx, setPowerIdx] = useState(0);
  const [powerChoice, setPowerChoice] = useState<PowerTrainerCard['correctBranch'] | null>(null);
  const [powerScore, setPowerScore] = useState(0);
  const [powerDone, setPowerDone] = useState<Record<string, boolean>>({});

  // Trainer 2: Rights Defense Algorithm
  const [rightsStepIdx, setRightsStepIdx] = useState(0);
  const [rightsSelected, setRightsSelected] = useState<string | null>(null);

  // Glossary filter
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryParagraph, setGlossaryParagraph] = useState<string>('ALL');

  const activeLesson = THEORY_LESSONS[activeLessonIdx];
  const currentPowerCard = POWER_TRAINER_CARDS[powerIdx];
  const currentRightsStep = RIGHTS_TRAINER_STEPS[rightsStepIdx];

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return GLOSSARY_ITEMS.filter((item) => {
      const matchesPara = glossaryParagraph === 'ALL' || item.paragraph === glossaryParagraph;
      const matchesText =
        !q ||
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q);
      return matchesPara && matchesText;
    });
  }, [glossaryQuery, glossaryParagraph]);

  const handlePowerSelect = (branch: PowerTrainerCard['correctBranch']) => {
    setPowerChoice(branch);
    if (!powerDone[currentPowerCard.id]) {
      setPowerDone((prev) => ({ ...prev, [currentPowerCard.id]: true }));
      if (branch === currentPowerCard.correctBranch) {
        setPowerScore((s) => s + 1);
      }
    }
  };

  const resetPowerTrainer = () => {
    setPowerIdx(0);
    setPowerChoice(null);
    setPowerScore(0);
    setPowerDone({});
  };

  return (
    <div className="space-y-8">
      {/* Top Studio Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#2B3440] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
            Необов’язкова підготовка · Матеріали § 1–7 · Самоперевірка не впливає на оцінку
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
            Студія теорії та інтерактивні тренажери
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#9CA3AF]">
            Повторіть ключові поняття І семестру, потренуйтеся розрізняти гілки влади й алгоритми захисту прав дитини, а потім переходьте до діагностичної роботи.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onBackToProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            До профілю
          </button>
          {!hasSubmission && (
            <button
              type="button"
              onClick={onStartExamFromTheory}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors"
            >
              Перейти до роботи
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Section Segmented Controls */}
      <div
        role="tablist"
        aria-label="Розділи Студії теорії"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-200/70 dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] w-fit"
      >
        {(
          [
            { id: 'lessons', label: '5 мініуроків (§ 1–7)', icon: BookOpen },
            { id: 'trainer-power', label: 'Тренажер: Поділ влади', icon: Scale },
            { id: 'trainer-rights', label: 'Тренажер: Захист прав', icon: ShieldCheck },
            { id: 'glossary', label: 'Словник і пам’ятка есе', icon: Compass },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#2B3440] text-[#4338CA] dark:text-[#E0A83B] shadow-xs'
                  : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: 5 ILLUSTRATED MINI-LESSONS */}
      {section === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Lesson Selector Rail */}
          <aside className="lg:col-span-4 space-y-2">
            {THEORY_LESSONS.map((lesson, idx) => {
              const selected = idx === activeLessonIdx;
              const checked = quickCheckAnswers[lesson.id] === lesson.quickCheck.correctIndex;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setActiveLessonIdx(idx)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-white dark:bg-[#161B22] border-[#4338CA] dark:border-[#E0A83B]'
                      : 'bg-white/70 dark:bg-[#161B22]/60 border-slate-200 dark:border-[#2B3440] hover:bg-white dark:hover:bg-[#161B22]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#9CA3AF] mb-1">
                    <span className="font-mono tabular-nums">
                      Урок {lesson.number} · {lesson.paragraphs}
                    </span>
                    {checked && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Перевірено
                      </span>
                    )}
                  </div>
                  <div className="font-display font-semibold text-sm sm:text-base text-[#0F172A] dark:text-[#F3F4F6]">
                    {lesson.title}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right Lesson Content Stage */}
          <article className="lg:col-span-8 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
            {/* Editorial Illustration Header with Zero-Broken-Image Fallback */}
            <div className="aspect-[16/9] w-full bg-slate-100 dark:bg-[#1C232D] relative overflow-hidden border-b border-slate-200 dark:border-[#2B3440]">
              {!failedImages[activeLesson.id] ? (
                <img
                  src={activeLesson.imagePath}
                  alt={activeLesson.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [activeLesson.id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-indigo-50 via-slate-50 to-amber-50 dark:from-[#161B22] dark:via-[#1C232D] dark:to-[#161B22]">
                  <BookOpen className="w-10 h-10 text-[#4338CA] dark:text-[#E0A83B] mb-3" />
                  <p className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F3F4F6]">
                    {activeLesson.paragraphs} · {activeLesson.title}
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                  Урок {activeLesson.number} · {activeLesson.paragraphs}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  {activeLesson.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-[#9CA3AF]">
                  {activeLesson.subtitle}
                </p>
              </div>

              {/* Key Ideas */}
              <div className="space-y-4 divide-y divide-slate-100 dark:divide-[#2B3440]">
                {activeLesson.keyIdeas.map((idea) => (
                  <div key={idea.heading} className="pt-4 first:pt-0 space-y-1">
                    <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F3F4F6]">
                      {idea.heading}
                    </h3>
                    <p className="text-sm sm:text-[15.5px] text-slate-700 dark:text-slate-300 leading-relaxed max-w-[70ch]">
                      {idea.text}
                    </p>
                  </div>
                ))}
              </div>

              {/* Remember Highlight (subtle surface contrast, zero thick left border) */}
              <div className="p-4 rounded-xl bg-[#EEF2FF]/70 dark:bg-[#1C232D] border border-indigo-200/70 dark:border-[#2B3440]">
                <p className="text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] mb-1">
                  Головний орієнтир
                </p>
                <p className="text-sm text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed">
                  {activeLesson.rememberBox}
                </p>
              </div>

              {/* Instant Non-Graded Quick Check */}
              <div className="pt-4 border-t border-slate-200 dark:border-[#2B3440] space-y-3">
                <div className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                  Швидка самоперевірка уроку (не оцінюється)
                </div>
                <p className="font-semibold text-sm sm:text-base text-[#0F172A] dark:text-[#F3F4F6]">
                  {activeLesson.quickCheck.question}
                </p>
                <div className="space-y-2">
                  {activeLesson.quickCheck.options.map((opt, oIdx) => {
                    const chosen = quickCheckAnswers[activeLesson.id];
                    const isPicked = chosen === oIdx;
                    const isCorrect = oIdx === activeLesson.quickCheck.correctIndex;
                    const showResult = chosen !== undefined;

                    let style =
                      'border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:bg-slate-50 dark:hover:bg-[#1C232D]';
                    if (showResult && isPicked && isCorrect) {
                      style =
                        'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
                    } else if (showResult && isPicked && !isCorrect) {
                      style =
                        'border-red-400 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setQuickCheckAnswers((prev) => ({ ...prev, [activeLesson.id]: oIdx }))
                        }
                        className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors flex items-start justify-between gap-3 ${style}`}
                      >
                        <span>{opt}</span>
                        {showResult && isPicked && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        {showResult && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {quickCheckAnswers[activeLesson.id] !== undefined && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] rounded-lg p-3">
                    {activeLesson.quickCheck.explanation}
                  </p>
                )}
              </div>

              {/* Lesson Navigation */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={activeLessonIdx === 0}
                  onClick={() => setActiveLessonIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Попередній урок
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                  {activeLessonIdx + 1} / {THEORY_LESSONS.length}
                </span>
                <button
                  type="button"
                  disabled={activeLessonIdx === THEORY_LESSONS.length - 1}
                  onClick={() =>
                    setActiveLessonIdx((i) => Math.min(THEORY_LESSONS.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
                >
                  Наступний урок
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* SECTION 2: TWO-ZONE INTERACTIVE TRAINER 1 — SEPARATION OF POWERS */}
      {section === 'trainer-power' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-[#2B3440] pb-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                  Інтерактивний тренажер № 1 · § 4–6
                </p>
                <h2 className="text-xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  Хто ухвалює це рішення в Україні?
                </h2>
              </div>
              <div className="text-right font-mono tabular-nums text-sm">
                <div className="font-semibold text-[#4338CA] dark:text-[#E0A83B]">
                  {powerScore} / {POWER_TRAINER_CARDS.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">точних</div>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-2">
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                Ситуація {powerIdx + 1} із {POWER_TRAINER_CARDS.length}
              </div>
              <p className="text-base sm:text-lg font-medium text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed">
                {currentPowerCard.scenario}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.entries(POWER_BRANCH_LABELS) as Array<[PowerTrainerCard['correctBranch'], string]>).map(
                ([branch, label]) => {
                  const isSelected = powerChoice === branch;
                  const isCorrect = branch === currentPowerCard.correctBranch;
                  let cls =
                    'border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:border-[#4338CA] dark:hover:border-[#E0A83B]';
                  if (powerChoice) {
                    if (isCorrect) {
                      cls = 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
                    } else if (isSelected && !isCorrect) {
                      cls = 'border-red-400 bg-red-50/80 dark:bg-red-950/30 text-red-900 dark:text-red-200';
                    }
                  }
                  return (
                    <button
                      key={branch}
                      type="button"
                      onClick={() => handlePowerSelect(branch)}
                      className={`p-3.5 text-left rounded-lg border text-sm font-semibold transition-colors ${cls}`}
                    >
                      {label}
                    </button>
                  );
                },
              )}
            </div>

            {powerChoice && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-1">
                <div
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                    powerChoice === currentPowerCard.correctBranch
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {powerChoice === currentPowerCard.correctBranch ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Правильно</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>
                        Правильна відповідь: {POWER_BRANCH_LABELS[currentPowerCard.correctBranch]}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {currentPowerCard.explanation}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={resetPowerTrainer}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
              >
                <RotateCcw className="w-4 h-4" />
                Почати заново
              </button>
              <button
                type="button"
                onClick={() => {
                  setPowerIdx((i) => (i + 1) % POWER_TRAINER_CARDS.length);
                  setPowerChoice(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]"
              >
                Наступна ситуація
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Concept Reference Deck */}
          <aside className="lg:col-span-5 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
              Шпаргалка поділу влади в Україні (§ 5)
            </h3>
            <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <li className="pb-3 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Законодавча (ВРУ):</strong>{' '}
                ухвалює закони України.
              </li>
              <li className="pb-3 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Виконавча (КМУ):</strong>{' '}
                реалізує закони й готує проєкт державного бюджету.
              </li>
              <li className="pb-3 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Судова (суди):</strong>{' '}
                забезпечує справедливий розгляд справ і правосуддя.
              </li>
              <li className="pb-3 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Конституція України:</strong>{' '}
                Основний закон, стаття 5 визначає народ єдиним джерелом влади.
              </li>
              <li>
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Місцеве самоврядування:</strong>{' '}
                вирішує питання громади (школи, майданчики, освітлення) за зверненнями мешканців.
              </li>
            </ul>
          </aside>
        </div>
      )}

      {/* SECTION 3: TWO-ZONE INTERACTIVE TRAINER 2 — RIGHTS DEFENSE SIMULATOR */}
      {section === 'trainer-rights' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 dark:border-[#2B3440] pb-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                  Інтерактивний тренажер № 2 · § 2–3
                </p>
                <h2 className="text-xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  Правовий алгоритм захисту прав дитини
                </h2>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-[#9CA3AF]">
                Крок {rightsStepIdx + 1} / {RIGHTS_TRAINER_STEPS.length}
              </span>
            </div>

            <p className="text-base text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5">
              {currentRightsStep.situation}
            </p>

            <div className="space-y-2.5">
              {currentRightsStep.options.map((opt) => {
                const picked = rightsSelected === opt.id;
                let style =
                  'border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] hover:bg-slate-50 dark:hover:bg-[#1C232D]';
                if (picked) {
                  style = opt.isLawfulBest
                    ? 'border-emerald-500 bg-emerald-50/75 dark:bg-emerald-950/30'
                    : 'border-amber-500 bg-amber-50/75 dark:bg-amber-950/30';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRightsSelected(opt.id)}
                    className={`w-full text-left p-4 rounded-lg border text-sm leading-relaxed transition-colors ${style}`}
                  >
                    <div className="font-medium text-[#0F172A] dark:text-[#F3F4F6]">{opt.label}</div>
                    {picked && (
                      <div
                        className={`mt-2 text-xs sm:text-sm font-medium ${
                          opt.isLawfulBest
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {opt.feedback}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={rightsStepIdx === 0}
                onClick={() => {
                  setRightsStepIdx((i) => Math.max(0, i - 1));
                  setRightsSelected(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] disabled:opacity-40"
              >
                <ArrowLeft className="w-4 h-4" />
                Назад
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightsStepIdx((i) => (i + 1) % RIGHTS_TRAINER_STEPS.length);
                  setRightsSelected(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]"
              >
                {rightsStepIdx === RIGHTS_TRAINER_STEPS.length - 1 ? 'Пройти з початку' : 'Наступний крок'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-4">
            <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
              Інституції захисту прав дитини (§ 3)
            </h3>
            <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <li className="pb-2.5 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">116 111</strong> — Національна дитяча гаряча лінія (безкоштовно й конфіденційно).
              </li>
              <li className="pb-2.5 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Шкільний психолог / адміністрація</strong> — первинна фіксація та припинення булінгу у закладі освіти.
              </li>
              <li className="pb-2.5 border-b border-slate-100 dark:border-[#2B3440]">
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Служба у справах дітей та ювенальна поліція</strong> — офіційний державний захист дитини.
              </li>
              <li>
                <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Уповноважений ВРУ з прав людини (омбудсмен)</strong> — контроль дотримання прав людини й дитини.
              </li>
            </ul>
          </aside>
        </div>
      )}

      {/* SECTION 4: SEARCHABLE GLOSSARY & ESSAY CHECKLIST */}
      {section === 'glossary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder="Пошук терміна або визначення..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
                />
              </div>
              <select
                value={glossaryParagraph}
                onChange={(e) => setGlossaryParagraph(e.target.value)}
                aria-label="Фільтр за параграфом"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
              >
                <option value="ALL">Усі параграфи (§ 1–7)</option>
                {['§ 1', '§ 2', '§ 3', '§ 4', '§ 5', '§ 6', '§ 7'].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl divide-y divide-slate-100 dark:divide-[#2B3440]">
              {filteredGlossary.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 dark:text-[#9CA3AF]">
                  За вашим запитом термінів не знайдено.
                </p>
              ) : (
                filteredGlossary.map((item) => (
                  <div key={item.term} className="p-5 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-[#F3F4F6]">
                        {item.term}
                      </h3>
                      <span className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF] shrink-0">
                        {item.paragraph}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.definition}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                      Приклад: {item.example}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">Рівень IV · Завдання 12</p>
              <h3 className="font-display font-bold text-lg text-[#0F172A] dark:text-[#F3F4F6]">
                Пам’ятка для міні-есе (3,0 бали)
              </h3>
            </div>
            <div className="space-y-3">
              {ESSAY_CHECKLIST.map((item) => (
                <div
                  key={item.criterion}
                  className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-1"
                >
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                    {item.criterion}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                    {item.tip}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
