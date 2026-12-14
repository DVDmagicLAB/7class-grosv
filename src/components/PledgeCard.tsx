import { useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import type { StudentProfileInput } from '../types/exam';

interface PledgeCardProps {
  profile: StudentProfileInput;
  variantCode: string;
  autonomousMode: boolean;
  onBack: () => void;
  onAcceptAndStart: () => void;
}

export function PledgeCard({
  profile,
  variantCode,
  autonomousMode,
  onBack,
  onAcceptAndStart,
}: PledgeCardProps) {
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
          Крок перед початком · Код бланка {variantCode}
        </p>
        <h1 className="text-2xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
          Декларація академічної доброчесності
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
          Згідно з оновленими рекомендаціями МОН України (Наказ № 1427), результати самостійного оцінювання мають об’єктивно відображати ваші власні знання та вміння.
        </p>
      </div>

      {/* Confirmed Session Summary */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] text-sm">
        <div>
          <dt className="text-xs text-slate-500 dark:text-[#9CA3AF]">Учень / учениця</dt>
          <dd className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] mt-0.5">{profile.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 dark:text-[#9CA3AF]">Клас</dt>
          <dd className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] mt-0.5">{profile.className}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 dark:text-[#9CA3AF]">Режим часу</dt>
          <dd className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] mt-0.5">
            {profile.adaptedMode ? 'Адаптований (без обмеження)' : 'Стандартний (45 хв)'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500 dark:text-[#9CA3AF]">Збереження результату</dt>
          <dd className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] mt-0.5">
            {autonomousMode ? 'Автономний режим (.json)' : 'Хмарне + резервна копія (.json)'}
          </dd>
        </div>
      </dl>

      {/* Rules list */}
      <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
        <li className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
          <span>На час виконання доступ до Студії теорії буде тимчасово зачинено; після здачі він відновиться.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
          <span>У відкритих відповідях (№ 10.2, № 11.2, № 12) вставка скопійованого тексту вимкнена — пишіть думки своїми словами.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
          <span>Чернетка автоматично зберігається після кожної відповіді, а резервний файл (.json) доступний у будь-який момент.</span>
        </li>
      </ul>

      <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#1C232D] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-1 w-4 h-4 rounded accent-[#4338CA] dark:accent-[#E0A83B]"
        />
        <span className="text-sm text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed">
          Підтверджую, що виконуватиму діагностичну роботу самостійно, без сторонньої допомоги та без використання засобів штучного інтелекту для генерування або перефразування відповідей.
        </span>
      </label>

      <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Повернутися
        </button>

        <button
          type="button"
          disabled={!accepted}
          onClick={onAcceptAndStart}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span>Підтвердити й розпочати роботу</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
