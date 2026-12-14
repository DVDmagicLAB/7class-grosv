import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  LEVEL1_QUESTIONS,
  Q10_DATA,
  Q11_DATA,
  Q12_DATA,
  Q7_DATA,
  Q8_DATA,
  Q9_DATA,
} from '../data/examData';
import type {
  ExamAnswers,
  SheetFontScale,
  StudentProfileInput,
} from '../types/exam';
import {
  countSentences,
  countWords,
  evaluateAutoTasks,
  shuffleDeterministic,
} from '../utils/scoring';

interface ExamSheetProps {
  profile: StudentProfileInput;
  variantCode: string;
  answers: ExamAnswers;
  remainingSec: number;
  fontScale: SheetFontScale;
  onFontScaleChange: (scale: SheetFontScale) => void;
  onAnswersChange: (next: ExamAnswers) => void;
  onPasteBlocked: () => void;
  onDownloadDraftBackup: () => void;
  onSubmitWork: () => Promise<void>;
  submitting: boolean;
  submitError: string | null;
}

const DISPLAY_LETTERS = ['А', 'Б', 'В', 'Г'];

export function ExamSheet({
  profile,
  variantCode,
  answers,
  remainingSec,
  fontScale,
  onFontScaleChange,
  onAnswersChange,
  onPasteBlocked,
  onDownloadDraftBackup,
  onSubmitWork,
  submitting,
  submitError,
}: ExamSheetProps) {
  const [pasteNoticeId, setPasteNoticeId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const evalStatus = useMemo(() => evaluateAutoTasks(answers), [answers]);

  // Deterministically shuffled options per student variantCode (preserving canonical codes)
  const shuffledLevel1 = useMemo(
    () =>
      LEVEL1_QUESTIONS.map((q) => ({
        ...q,
        shuffledOptions: shuffleDeterministic(q.options, `${variantCode}:${q.id}`),
      })),
    [variantCode],
  );

  const shuffledQ10_1 = useMemo(
    () => shuffleDeterministic(Q10_DATA.options10_1, `${variantCode}:q10_1`),
    [variantCode],
  );

  const shuffledQ11_1 = useMemo(
    () => shuffleDeterministic(Q11_DATA.options11_1, `${variantCode}:q11_1`),
    [variantCode],
  );

  const setField = <K extends keyof ExamAnswers>(key: K, value: ExamAnswers[K]) => {
    onAnswersChange({ ...answers, [key]: value });
  };

  const toggleQ10_1 = (code: string) => {
    const current = Array.isArray(answers.q10_1) ? answers.q10_1 : [];
    const next = current.includes(code)
      ? current.filter((c) => c !== code)
      : [...current, code];
    setField('q10_1', next);
  };

  const handleBlockedPasteOrDrop = (fieldId: string) => (e: React.SyntheticEvent) => {
    e.preventDefault();
    setPasteNoticeId(fieldId);
    onPasteBlocked();
  };

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  const timerLow = !profile.adaptedMode && remainingSec > 0 && remainingSec <= 300;
  const timerDone = !profile.adaptedMode && remainingSec === 0;
  const progressPercent = Math.round((evalStatus.answeredTaskCount / 12) * 100);

  const taskStatuses = useMemo(() => {
    const q7Count = [answers.q7_1, answers.q7_2, answers.q7_3, answers.q7_4].filter(Boolean).length;
    const q8Count = [answers.q8_1, answers.q8_2, answers.q8_3, answers.q8_4].filter(Boolean).length;
    const q9Count = [answers.q9_1, answers.q9_2, answers.q9_3, answers.q9_4].filter(Boolean).length;
    const q10TextOk = countWords(answers.q10_2) >= 5;
    const q10Any = answers.q10_1.length > 0 || answers.q10_2.trim().length > 0;
    const q11TextOk = countWords(answers.q11_2) >= 5;
    const q11Any = Boolean(answers.q11_1) || answers.q11_2.trim().length > 0;
    const q12TextOk = countWords(answers.q12_text) >= 15;
    const q12Any = Boolean(answers.q12_topic) || answers.q12_text.trim().length > 0;

    return [
      { num: 1, done: Boolean(answers.q1), partial: false },
      { num: 2, done: Boolean(answers.q2), partial: false },
      { num: 3, done: Boolean(answers.q3), partial: false },
      { num: 4, done: Boolean(answers.q4), partial: false },
      { num: 5, done: Boolean(answers.q5), partial: false },
      { num: 6, done: Boolean(answers.q6), partial: false },
      { num: 7, done: q7Count === 4, partial: q7Count > 0 && q7Count < 4 },
      { num: 8, done: q8Count === 4, partial: q8Count > 0 && q8Count < 4 },
      { num: 9, done: q9Count === 4, partial: q9Count > 0 && q9Count < 4 },
      { num: 10, done: answers.q10_1.length > 0 && q10TextOk, partial: q10Any && !(answers.q10_1.length > 0 && q10TextOk) },
      { num: 11, done: Boolean(answers.q11_1) && q11TextOk, partial: q11Any && !(Boolean(answers.q11_1) && q11TextOk) },
      { num: 12, done: Boolean(answers.q12_topic) && q12TextOk, partial: q12Any && !(Boolean(answers.q12_topic) && q12TextOk) },
    ];
  }, [answers]);

  const scrollToTask = (num: number) => {
    const el = document.getElementById(`task-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="exam-sheet space-y-6" data-scale={fontScale}>
      {/* Sticky Exam Toolbar (compact, obeys <= 15% mobile height) */}
      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              {profile.fullName} <span className="text-slate-400">·</span> {profile.className}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
              Код бланка {variantCode} · Чернетка зберігається автоматично
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Timer */}
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-mono tabular-nums font-semibold ${
                timerDone || timerLow
                  ? 'text-amber-700 dark:text-[#E0A83B]'
                  : 'text-[#0F172A] dark:text-[#F3F4F6]'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {profile.adaptedMode
                  ? 'Без обмеження часу'
                  : timerDone
                    ? '45:00 вичерпано (можна здати)'
                    : `${mins}:${secs}`}
              </span>
            </div>

            {/* A- / A / A+ Font Scale */}
            <div
              role="group"
              aria-label="Розмір шрифту бланка"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]"
            >
              {(
                [
                  { id: 'sm', label: 'А−' },
                  { id: 'md', label: 'А' },
                  { id: 'lg', label: 'А+' },
                ] as const
              ).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onFontScaleChange(sc.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    fontScale === sc.id
                      ? 'bg-white dark:bg-[#2B3440] text-[#4338CA] dark:text-[#E0A83B] shadow-xs'
                      : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#9CA3AF]">
            <span>Прогрес виконання</span>
            <span className="font-mono tabular-nums font-semibold">
              {evalStatus.answeredTaskCount} / 12 завдань ({progressPercent}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#2B3440] overflow-hidden">
            <div
              className="h-full bg-[#4338CA] dark:bg-[#E0A83B] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Interactive Task Navigator (1–12) */}
        <nav aria-label="Навігатор завдань" className="flex flex-wrap items-center gap-1.5 pt-1">
          {taskStatuses.map((t) => (
            <button
              key={t.num}
              type="button"
              onClick={() => scrollToTask(t.num)}
              aria-label={`Перейти до завдання ${t.num} (${
                t.done ? 'виконано' : t.partial ? 'частково виконано' : 'ще не виконано'
              })`}
              className={`w-8 h-8 text-xs font-mono tabular-nums font-semibold rounded-lg border transition-colors ${
                t.done
                  ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116]'
                  : t.partial
                    ? 'border-amber-500 dark:border-[#E0A83B] bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-[#E0A83B]'
                    : 'border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#0E1116] text-slate-600 dark:text-[#9CA3AF] hover:border-[#4338CA] dark:hover:border-[#E0A83B]'
              }`}
            >
              {t.num}
            </button>
          ))}
        </nav>
      </div>

      {/* LEVEL I: Q1-Q6 */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-b border-slate-200 dark:border-[#2B3440] pb-2">
          <h2 className="sheet-title font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
            Рівень І. Початковий (завдання 1–6)
          </h2>
          <span className="text-xs sm:text-sm font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            6 × 0,5 б. = 3,0 бали
          </span>
        </div>

        {shuffledLevel1.map((q) => (
          <div
            key={q.id}
            id={`task-${q.number}`}
            className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <p className="sheet-question font-medium text-[#0F172A] dark:text-[#F3F4F6]">
                <strong className="font-display font-bold text-[#4338CA] dark:text-[#E0A83B] mr-1.5">
                  Завдання {q.number}.
                </strong>
                {q.text}
              </p>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
                0,5 б. · {q.paragraph}
              </span>
            </div>

            <div className="space-y-2">
              {q.shuffledOptions.map((opt, idx) => {
                const selected = answers[q.id] === opt.code;
                return (
                  <label
                    key={opt.code}
                    className={`sheet-option flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#EEF2FF]/70 dark:bg-[#1C232D]'
                        : 'border-slate-200 dark:border-[#2B3440] hover:bg-slate-50 dark:hover:bg-[#1C232D]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      value={opt.code}
                      checked={selected}
                      onChange={() => setField(q.id, opt.code)}
                      className="mt-1 w-4 h-4 shrink-0 accent-[#4338CA] dark:accent-[#E0A83B]"
                    />
                    <span className="text-[#0F172A] dark:text-[#F3F4F6]">
                      <strong className="font-semibold mr-1.5">{DISPLAY_LETTERS[idx]})</strong>
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* LEVEL II: Q7-Q9 */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-4 border-b border-slate-200 dark:border-[#2B3440] pb-2">
          <h2 className="sheet-title font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
            Рівень ІІ. Середній (завдання 7–9)
          </h2>
          <span className="text-xs sm:text-sm font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            3 × 1,0 б. = 3,0 бали
          </span>
        </div>

        {/* Q7: Matching */}
        <div
          id="task-7"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <p className="sheet-question font-medium text-[#0F172A] dark:text-[#F3F4F6]">
              <strong className="font-display font-bold text-[#4338CA] dark:text-[#E0A83B] mr-1.5">
                Завдання 7.
              </strong>
              Установіть відповідність між інституцією влади (або документом) в Україні та її основною функцією (один варіант зайвий).
            </p>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              1,0 б. · § 5
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#2B3440]">
            {Q7_DATA.items.map((item) => (
              <div
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-5 sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                  {item.label}
                </div>
                <div className="md:col-span-7">
                  <select
                    aria-label={item.label}
                    value={answers[item.id]}
                    onChange={(e) => setField(item.id, e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
                  >
                    <option value="">— Оберіть відповідність —</option>
                    {Q7_DATA.choices.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.letter}) {c.text}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Q8: Truth / Myth */}
        <div
          id="task-8"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <p className="sheet-question font-medium text-[#0F172A] dark:text-[#F3F4F6]">
              <strong className="font-display font-bold text-[#4338CA] dark:text-[#E0A83B] mr-1.5">
                Завдання 8.
              </strong>
              Визначте, які з наведених тверджень про демократію є Правдою, а які — Міфом.
            </p>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              1,0 б. · § 6
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#2B3440]">
            {Q8_DATA.items.map((item) => (
              <div
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <p className="sheet-option text-[#0F172A] dark:text-[#F3F4F6] flex-1">
                  <span className="font-mono text-xs text-slate-500 dark:text-[#9CA3AF] mr-2">
                    {item.number}.
                  </span>
                  {item.text}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {(
                    [
                      { code: 'P', label: 'Правда' },
                      { code: 'M', label: 'Міф' },
                    ] as const
                  ).map((choice) => {
                    const active = answers[item.id] === choice.code;
                    return (
                      <button
                        key={choice.code}
                        type="button"
                        onClick={() => setField(item.id, choice.code)}
                        className={`px-3.5 py-2 text-sm font-semibold rounded-lg border transition-colors min-w-[84px] ${
                          active
                            ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116]'
                            : 'border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1C232D]'
                        }`}
                      >
                        {choice.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Q9: Word Bank */}
        <div
          id="task-9"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="sheet-question font-medium text-[#0F172A] dark:text-[#F3F4F6]">
                <strong className="font-display font-bold text-[#4338CA] dark:text-[#E0A83B] mr-1.5">
                  Завдання 9.
                </strong>
                Доповніть речення відповідними ключовими поняттями з банку слів (два слова зайві).
              </p>
              <p className="sheet-hint text-slate-500 dark:text-[#9CA3AF]">
                Банк слів: {Q9_DATA.bank.join(' · ')}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              1,0 б. · § 1–4
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#2B3440]">
            {Q9_DATA.items.map((item) => (
              <div
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-8 sheet-option text-[#0F172A] dark:text-[#F3F4F6]">
                  <span className="font-mono text-xs text-slate-500 dark:text-[#9CA3AF] mr-2">
                    {item.number}.
                  </span>
                  {item.text}
                </div>
                <div className="md:col-span-4">
                  <select
                    aria-label={`Поняття для речення ${item.number}`}
                    value={answers[item.id]}
                    onChange={(e) => setField(item.id, e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6]"
                  >
                    <option value="">— Оберіть поняття —</option>
                    {Q9_DATA.bank.map((word) => (
                      <option key={word} value={word}>
                        {word}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LEVEL III: Q10-Q11 */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-4 border-b border-slate-200 dark:border-[#2B3440] pb-2">
          <h2 className="sheet-title font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
            Рівень ІІІ. Достатній (завдання 10–11)
          </h2>
          <span className="text-xs sm:text-sm font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            2 × 1,5 б. = 3,0 бали
          </span>
        </div>

        {/* Q10 Case */}
        <div
          id="task-10"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <h3 className="sheet-question font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              <span className="text-[#4338CA] dark:text-[#E0A83B] mr-1.5">Завдання 10.</span>
              {Q10_DATA.title}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              1,5 б. · § 2–3
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <p className="sheet-question text-[#0F172A] dark:text-[#F3F4F6]">{Q10_DATA.caseText}</p>
          </div>

          <div className="space-y-2.5">
            <p className="sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              10.1 (0,5 бала). Оберіть рівно два правильні твердження щодо цієї ситуації:
            </p>
            <div className="space-y-2">
              {shuffledQ10_1.map((opt, idx) => {
                const checked = answers.q10_1.includes(opt.code);
                return (
                  <label
                    key={opt.code}
                    className={`sheet-option flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#EEF2FF]/70 dark:bg-[#1C232D]'
                        : 'border-slate-200 dark:border-[#2B3440] hover:bg-slate-50 dark:hover:bg-[#1C232D]/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleQ10_1(opt.code)}
                      className="mt-1 w-4 h-4 shrink-0 accent-[#4338CA] dark:accent-[#E0A83B]"
                    />
                    <span className="text-[#0F172A] dark:text-[#F3F4F6]">
                      <strong className="font-mono text-sm mr-1.5">{idx + 1})</strong>
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <label htmlFor="ans_q10_2" className="block sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              10.2 (1,0 бал). {Q10_DATA.prompt10_2}
            </label>
            <textarea
              id="ans_q10_2"
              rows={5}
              maxLength={3500}
              value={answers.q10_2}
              onPaste={handleBlockedPasteOrDrop('q10_2')}
              onDrop={handleBlockedPasteOrDrop('q10_2')}
              onChange={(e) => setField('q10_2', e.target.value)}
              placeholder="Напишіть покроковий правовий алгоритм своїми словами (3–5 речень)..."
              className="w-full p-3.5 text-sm sm:text-base rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA3AF]">
              <span className="text-amber-700 dark:text-[#E0A83B]">
                {pasteNoticeId === 'q10_2' ? 'Вставку вимкнено — напишіть відповідь своїми словами.' : ''}
              </span>
              <span className="font-mono tabular-nums">
                Слів: {countWords(answers.q10_2)} · Речень: {countSentences(answers.q10_2)}
              </span>
            </div>
          </div>
        </div>

        {/* Q11 Case */}
        <div
          id="task-11"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <h3 className="sheet-question font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              <span className="text-[#4338CA] dark:text-[#E0A83B] mr-1.5">Завдання 11.</span>
              {Q11_DATA.title}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              1,5 б. · § 4–6
            </span>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
            <p className="sheet-question text-[#0F172A] dark:text-[#F3F4F6]">{Q11_DATA.caseText}</p>
          </div>

          <div className="space-y-2.5">
            <p className="sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              11.1 (0,5 бала). {Q11_DATA.prompt11_1}
            </p>
            <div className="space-y-2">
              {shuffledQ11_1.map((opt, idx) => {
                const selected = answers.q11_1 === opt.code;
                return (
                  <label
                    key={opt.code}
                    className={`sheet-option flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#EEF2FF]/70 dark:bg-[#1C232D]'
                        : 'border-slate-200 dark:border-[#2B3440] hover:bg-slate-50 dark:hover:bg-[#1C232D]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="q11_1"
                      value={opt.code}
                      checked={selected}
                      onChange={() => setField('q11_1', opt.code)}
                      className="mt-1 w-4 h-4 shrink-0 accent-[#4338CA] dark:accent-[#E0A83B]"
                    />
                    <span className="text-[#0F172A] dark:text-[#F3F4F6]">
                      <strong className="font-semibold mr-1.5">{DISPLAY_LETTERS[idx]})</strong>
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <label htmlFor="ans_q11_2" className="block sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              11.2 (1,0 бал). {Q11_DATA.prompt11_2}
            </label>
            <textarea
              id="ans_q11_2"
              rows={5}
              maxLength={3500}
              value={answers.q11_2}
              onPaste={handleBlockedPasteOrDrop('q11_2')}
              onDrop={handleBlockedPasteOrDrop('q11_2')}
              onChange={(e) => setField('q11_2', e.target.value)}
              placeholder="Опишіть план спільної взаємодії громади та місцевого самоврядування своїми словами (3–5 речень)..."
              className="w-full p-3.5 text-sm sm:text-base rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA3AF]">
              <span className="text-amber-700 dark:text-[#E0A83B]">
                {pasteNoticeId === 'q11_2' ? 'Вставку вимкнено — напишіть відповідь своїми словами.' : ''}
              </span>
              <span className="font-mono tabular-nums">
                Слів: {countWords(answers.q11_2)} · Речень: {countSentences(answers.q11_2)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* LEVEL IV: Q12 Essay */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-4 border-b border-slate-200 dark:border-[#2B3440] pb-2">
          <h2 className="sheet-title font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
            Рівень IV. Високий (завдання 12)
          </h2>
          <span className="text-xs sm:text-sm font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            3,0 бали
          </span>
        </div>

        <div
          id="task-12"
          className="scroll-mt-24 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4">
            <h3 className="sheet-question font-display font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              <span className="text-[#4338CA] dark:text-[#E0A83B] mr-1.5">Завдання 12.</span>
              {Q12_DATA.title}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF] whitespace-nowrap shrink-0">
              3,0 б. · § 1–7
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['A', 'B'] as const).map((code) => {
              const topic = Q12_DATA.topics[code];
              const selected = answers.q12_topic === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setField('q12_topic', code)}
                  className={`text-left p-4 sm:p-5 rounded-xl border transition-colors space-y-2 ${
                    selected
                      ? 'border-[#4338CA] dark:border-[#E0A83B] bg-[#EEF2FF]/70 dark:bg-[#1C232D]'
                      : 'border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] hover:bg-slate-50 dark:hover:bg-[#1C232D]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[#4338CA] dark:text-[#E0A83B]">
                      {topic.label}
                    </span>
                    {selected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Обрано
                      </span>
                    )}
                  </div>
                  <p className="sheet-option font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                    {topic.title}
                  </p>
                  <p className="sheet-hint text-slate-600 dark:text-[#9CA3AF]">{topic.hints}</p>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <label htmlFor="ans_q12_text" className="block text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              Текст аргументованого міні-есе (8–12 речень)
            </label>
            <textarea
              id="ans_q12_text"
              rows={8}
              maxLength={6000}
              value={answers.q12_text}
              onPaste={handleBlockedPasteOrDrop('q12_text')}
              onDrop={handleBlockedPasteOrDrop('q12_text')}
              onChange={(e) => setField('q12_text', e.target.value)}
              placeholder="Оберіть Тему А або Тему Б вище та напишіть власне аргументоване міні-есе..."
              className="w-full p-4 text-sm sm:text-base rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116] text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA3AF]">
              <span className="text-amber-700 dark:text-[#E0A83B]">
                {pasteNoticeId === 'q12_text' ? 'Вставку вимкнено — напишіть міні-есе своїми словами.' : ''}
              </span>
              <span className="font-mono tabular-nums">
                Слів: {countWords(answers.q12_text)} · Речень: {countSentences(answers.q12_text)}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] sheet-hint text-slate-600 dark:text-[#9CA3AF]">
            <strong className="text-[#0F172A] dark:text-[#F3F4F6]">Критерії оцінювання міні-есе:</strong>{' '}
            чітка теза (0,5 б.) · щонайменше 3 точні поняття курсу (1,0 б.) · 2–3 життєві чи історичні приклади (1,0 б.) · практичний висновок і зв’язність (0,5 б.).
          </div>
        </div>
      </section>

      {/* Cloud Submission Failure Recovery Banner */}
      {submitError && (
        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-200">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">Помилка хмарного надсилання</div>
              <p>{submitError}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onDownloadDraftBackup}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-white dark:bg-[#161B22] border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200"
            >
              <Download className="w-4 h-4" />
              Завантажити резервну копію (.json)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onSubmitWork()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
            >
              <RefreshCw className="w-4 h-4" />
              Спробувати ще раз
            </button>
          </div>
        </div>
      )}

      {/* Bottom Action Footer */}
      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onDownloadDraftBackup}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
        >
          <Download className="w-4 h-4" />
          Резервна копія (.json)
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          {submitting ? 'Збереження роботи…' : 'Завершити та здати роботу'}
        </button>
      </div>

      {/* Three-Tier Accessible Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirmSubmitTitle"
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 space-y-5 shadow-xl">
            {evalStatus.isCompletelyEmpty ? (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Увага: бланк повністю порожній</span>
                </div>
                <h3 id="confirmSubmitTitle" className="text-lg font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  Здати порожню роботу (0 балів)?
                </h3>
                <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                  Ви ще не дали жодної відповіді. Якщо здати порожній бланк, буде зафіксовано результат <strong>0 балів («Не виконано»)</strong>, і повторно редагувати роботу буде неможливо.
                </p>
              </div>
            ) : evalStatus.missingTasks.length > 0 ? (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-amber-700 dark:text-[#E0A83B] font-semibold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Часткове виконання ({evalStatus.answeredTaskCount} із 12 завдань)</span>
                </div>
                <h3 id="confirmSubmitTitle" className="text-lg font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  Є пропущені або неповні завдання
                </h3>
                <p className="text-sm text-slate-600 dark:text-[#9CA3AF]">
                  Рекомендуємо перевірити ці завдання перед здачею:
                </p>
                <ul className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] rounded-lg p-3 space-y-1 max-h-40 overflow-y-auto">
                  {evalStatus.missingTasks.map((m) => (
                    <li key={m}>· {m}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Виконано всі 12 із 12 завдань</span>
                </div>
                <h3 id="confirmSubmitTitle" className="text-lg font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
                  Підтвердити здачу семестрової роботи?
                </h3>
                <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                  Після підтвердження відповіді буде зафіксовано, закриті завдання перевіряться автоматично, а відкриті надійдуть на перевірку вчителеві.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
              >
                Повернутися до бланка
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setConfirmOpen(false);
                  await onSubmitWork();
                }}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
                  evalStatus.isCompletelyEmpty
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]'
                }`}
              >
                {submitting ? 'Надсилання…' : 'Так, здати роботу'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
