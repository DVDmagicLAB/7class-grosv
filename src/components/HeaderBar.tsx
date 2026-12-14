import type { User } from 'firebase/auth';
import { Lock, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { LICENSE_INFO } from '../data/licenseInfo';
import type { StudentStep, ThemeMode, TopTab } from '../types/exam';

interface HeaderBarProps {
  activeTab: TopTab;
  onTabChange: (tab: TopTab) => void;
  canAccessTeacherTab: boolean;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  studentStep: StudentStep;
  examLocked: boolean;
  onSelectStep: (step: StudentStep) => void;
  hasSubmission: boolean;
}

const ROUTE_STEPS: Array<{ id: StudentStep; num: string; label: string }> = [
  { id: 'profile', num: '1', label: 'Профіль' },
  { id: 'theory', num: '2', label: 'Студія теорії' },
  { id: 'exam', num: '3', label: 'Робота' },
  { id: 'result', num: '4', label: 'Підсумок' },
];

export function HeaderBar({
  activeTab,
  onTabChange,
  canAccessTeacherTab,
  user,
  authBusy,
  onSignIn,
  onSignOut,
  theme,
  onThemeChange,
  studentStep,
  examLocked,
  onSelectStep,
  hasSubmission,
}: HeaderBarProps) {
  const effectiveStep: StudentStep = studentStep === 'pledge' ? 'exam' : studentStep;

  return (
    <div className="no-print">
      {/* 3-Zone Top Bar Contract: single row, zero overflow on 390px */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#2B3440]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark (single text element) */}
          <button
            type="button"
            onClick={() => onTabChange('student')}
            className="font-display font-bold text-base sm:text-lg tracking-tight text-[#0F172A] dark:text-[#F3F4F6] whitespace-nowrap shrink-0 text-left"
          >
            <span className="sm:hidden">{LICENSE_INFO.shortAppName}</span>
            <span className="hidden sm:inline">{LICENSE_INFO.appName}</span>
          </button>

          {/* Zone 2: Clean typographic navigation links */}
          <nav aria-label="Основна навігація" className="flex items-center gap-4 sm:gap-7">
            <button
              type="button"
              onClick={() => onTabChange('student')}
              className={`relative py-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'student'
                  ? 'text-[#4338CA] dark:text-[#E0A83B]'
                  : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <span className="sm:hidden">Учень</span>
              <span className="hidden sm:inline">Діагностика учня</span>
              {activeTab === 'student' && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#4338CA] dark:bg-[#E0A83B]" />
              )}
            </button>

            {canAccessTeacherTab && (
              <button
                type="button"
                onClick={() => onTabChange('teacher')}
                className={`relative py-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'teacher'
                    ? 'text-[#4338CA] dark:text-[#E0A83B]'
                    : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <span className="sm:hidden">Вчитель</span>
                <span className="hidden sm:inline">Панель вчителя</span>
                {activeTab === 'teacher' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#4338CA] dark:bg-[#E0A83B]" />
                )}
              </button>
            )}
          </nav>

          {/* Zone 3: Single compact auth action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                title={user.displayName || 'Вийти з акаунта'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Вийти</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authBusy ? 'Вхід…' : 'Увійти'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Sub-header Utility Strip: 4-step student route + Light/Dark theme switch */}
      <div className="bg-[#F8FAFC] dark:bg-[#12161D] border-b border-slate-200/90 dark:border-[#2B3440]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 flex-wrap">
          {activeTab === 'student' ? (
            <ol className="flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm overflow-x-auto">
              {ROUTE_STEPS.map((st, idx) => {
                const isActive = effectiveStep === st.id;
                const isLockedTheory = st.id === 'theory' && examLocked;
                const isClickable =
                  (st.id === 'profile' && !examLocked) ||
                  (st.id === 'theory' && !examLocked) ||
                  (st.id === 'result' && hasSubmission);

                return (
                  <li key={st.id} className="flex items-center gap-1.5 sm:gap-3 whitespace-nowrap shrink-0">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-slate-300 dark:text-[#3A4554]">
                        /
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!isClickable}
                      onClick={() => isClickable && onSelectStep(st.id)}
                      className={`inline-flex items-center gap-1.5 py-0.5 font-medium transition-colors ${
                        isActive
                          ? 'text-[#4338CA] dark:text-[#E0A83B] font-semibold'
                          : isClickable
                            ? 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                            : 'text-slate-400 dark:text-slate-500 cursor-default'
                      }`}
                    >
                      <span className="font-mono tabular-nums text-xs">{st.num}.</span>
                      <span>{st.label}</span>
                      {isLockedTheory && (
                        <Lock className="w-3 h-3 text-amber-600 dark:text-[#E0A83B]" aria-label="Зачинено під час тесту" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="text-xs sm:text-sm text-slate-600 dark:text-[#9CA3AF] font-medium">
              Кабінет перевірки та протоколів оцінювання · {LICENSE_INFO.semesterLabel}
            </div>
          )}

          {/* Theme Switcher */}
          <div
            role="group"
            aria-label="Перемикач теми оформлення"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/75 dark:bg-[#1C232D] border border-slate-200 dark:border-[#2B3440] shrink-0"
          >
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Світла</span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-[#2B3440] text-[#E0A83B]'
                  : 'text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Темна</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
