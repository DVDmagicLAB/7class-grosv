import { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, TrendingDown } from 'lucide-react';
import type { SubmissionRecord } from '../types/exam';
import { computeClassAnalytics } from '../utils/journalExport';

interface ClassAnalyticsCardProps {
  submissions: SubmissionRecord[];
  classLabel: string;
}

export function ClassAnalyticsCard({ submissions, classLabel }: ClassAnalyticsCardProps) {
  const [expanded, setExpanded] = useState(false);

  const analytics = useMemo(() => computeClassAnalytics(submissions), [submissions]);

  if (submissions.length === 0) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-[#1C232D]/50 transition-colors"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-display font-bold text-sm text-[#0F172A] dark:text-[#F3F4F6]">
            <BarChart3 className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            Зведена аналітика прогалин (§ 1–7 та ГР1–ГР3)
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            {classLabel} · {analytics.totalCount} робіт
            {analytics.averageGrade !== null
              ? ` · Сер. оцінка: ${analytics.averageGrade.toFixed(1)} / 12`
              : ` · Сер. автобал: ${analytics.averageAutoScore.toFixed(2)} / 7`}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] shrink-0">
          {expanded ? 'Згорнути' : 'Показати'}
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-200 dark:border-[#2B3440] space-y-5">
          {/* Top metrics row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Середній бал (перевірені)</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F3F4F6]">
                {analytics.averageGrade !== null ? `${analytics.averageGrade.toFixed(2)} / 12` : '—'}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                Перевірено {analytics.gradedCount} із {analytics.totalCount}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Середній автобал</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F3F4F6]">
                {analytics.averageAutoScore.toFixed(2)} / 7.00
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                {Math.round((analytics.averageAutoScore / 7) * 100)}% виконання закритих
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Середня рубрика</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F3F4F6]">
                {analytics.averageManualScore !== null
                  ? `${analytics.averageManualScore.toFixed(2)} / 5.00`
                  : '—'}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                Відкриті кейси й есе
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
              <div className="text-xs text-slate-500 dark:text-[#9CA3AF]">Розподіл рівнів (В / Д / С / П)</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F3F4F6]">
                {analytics.levels.high} / {analytics.levels.sufficient} / {analytics.levels.medium} /{' '}
                {analytics.levels.initial}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
                {analytics.levels.notDone > 0
                  ? `Не виконано: ${analytics.levels.notDone}`
                  : 'За шкалою МОН № 722'}
              </div>
            </div>
          </div>

          {analytics.weakestParagraph && (
            <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 flex items-start gap-2.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
              <TrendingDown className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-[#E0A83B]" />
              <span>
                <strong>Пріоритет для корекції в ІІ семестрі:</strong>{' '}
                {analytics.weakestParagraph.paragraph} — «{analytics.weakestParagraph.title}» (середнє засвоєння{' '}
                <span className="font-mono font-semibold">{analytics.weakestParagraph.percent}%</span>).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Paragraphs § 1-7 */}
            <div className="lg:col-span-7 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9CA3AF]">
                Засвоєння тем (§ 1–7)
              </h3>
              <div className="space-y-2">
                {analytics.paragraphs.map((p) => {
                  const isWeak = analytics.weakestParagraph?.paragraph === p.paragraph && p.possible > 0;
                  return (
                    <div key={p.paragraph} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#0F172A] dark:text-[#F3F4F6] truncate">
                          <strong className="font-mono mr-1.5">{p.paragraph}</strong>
                          {p.title}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-semibold shrink-0 ${
                            isWeak
                              ? 'text-amber-700 dark:text-[#E0A83B]'
                              : 'text-slate-600 dark:text-[#9CA3AF]'
                          }`}
                        >
                          {p.possible > 0 ? `${p.percent}%` : 'очікує рубрики'}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#2B3440] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            isWeak
                              ? 'bg-amber-500 dark:bg-[#E0A83B]'
                              : 'bg-[#4338CA] dark:bg-indigo-400'
                          }`}
                          style={{ width: `${p.possible > 0 ? p.percent : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Competency Groups ГР1-ГР3 */}
            <div className="lg:col-span-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-[#9CA3AF]">
                Групи результатів (перевірені роботи)
              </h3>
              {analytics.gradedCount === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF] leading-relaxed p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440]">
                  Повний зріз за ГР1–ГР3 з’явиться щойно хоча б одну роботу у вибірці буде перевірено за рубрикою.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.groups.map((g) => (
                    <div
                      key={g.group}
                      className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                          <span className="font-mono text-[#4338CA] dark:text-[#E0A83B] mr-1.5">
                            {g.group}
                          </span>
                          {g.label}
                        </span>
                        <span className="font-mono tabular-nums font-bold">{g.percent}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#2B3440] overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 dark:bg-emerald-400"
                          style={{ width: `${g.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
