import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GraduationCap,
  Link2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { CLASS_OPTIONS } from '../data/examData';
import {
  deleteClassroomAssignmentRecord,
  saveClassroomAssignmentRecord,
} from '../services/firestoreRepo';
import type { ClassName, ClassroomAssignmentRecord } from '../types/exam';

interface ClassroomPublisherCardProps {
  assignments: ClassroomAssignmentRecord[];
  onAssignmentsChange: (next: ClassroomAssignmentRecord[]) => void;
}

const DEFAULT_ASSIGNMENT_TITLE = 'Діагностична семестрова робота за І семестр (§ 1–7)';
const DEFAULT_ASSIGNMENT_DESCRIPTION =
  'Перейдіть за посиланням, увійдіть через Google (або оберіть автономний режим), виконайте 12 завдань діагностичної роботи з громадянської освіти (7 клас) та завантажте особистий протокол (.json) як резервну копію.';

const CLASS_SLUGS: Record<ClassName, string> = {
  '7-А': '7A',
  '7-Б': '7B',
  '7-В': '7V',
  '7-Г': '7G',
  '7-Д': '7D',
};

function isSafeClassroomUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('google.com');
  } catch {
    return false;
  }
}

export function ClassroomPublisherCard({
  assignments,
  onAssignmentsChange,
}: ClassroomPublisherCardProps) {
  const [selectedClass, setSelectedClass] = useState<ClassName>('7-А');
  const [title, setTitle] = useState(DEFAULT_ASSIGNMENT_TITLE);
  const [description, setDescription] = useState(DEFAULT_ASSIGNMENT_DESCRIPTION);
  const [classroomUrlInput, setClassroomUrlInput] = useState('');

  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const classSlug = CLASS_SLUGS[selectedClass] || '7A';

  const launchUrl = useMemo(() => {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?courseId=class_${classSlug}`;
  }, [classSlug]);

  const classroomShareUrl = useMemo(() => {
    const params = new URLSearchParams({
      url: launchUrl,
      title: `${title.trim() || DEFAULT_ASSIGNMENT_TITLE} (${selectedClass})`,
      body: `${description.trim()}\n\nМаксимальний бал: 12.`,
      itemtype: 'assignment',
    });
    return `https://classroom.google.com/share?${params.toString()}`;
  }, [launchUrl, title, description, selectedClass]);

  const handleCopyTemplate = async () => {
    const snippet = [
      `${title.trim() || DEFAULT_ASSIGNMENT_TITLE} (${selectedClass})`,
      '',
      description.trim(),
      '',
      `Пряме посилання на роботу: ${launchUrl}`,
      'Максимальний бал: 12 (шкала МОН України)',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2500);
    } catch {
      setCopiedTemplate(false);
    }
  };

  const handleSaveClassroomLink = async () => {
    const trimmedTitle = title.trim();
    const trimmedUrl = classroomUrlInput.trim();
    setErrorMsg(null);
    setNotice(null);

    if (trimmedTitle.length < 2) {
      setErrorMsg('Вкажіть назву завдання (щонайменше 2 символи).');
      return;
    }
    if (trimmedUrl && !isSafeClassroomUrl(trimmedUrl)) {
      setErrorMsg('Вставте коректне посилання https://classroom.google.com/... на ваше завдання.');
      return;
    }

    setSavingLink(true);
    try {
      const workId = `share_${classSlug}_${Date.now().toString(36)}`;
      const exactLaunchUrl = `${window.location.origin}${window.location.pathname}?courseId=class_${classSlug}&workId=${workId}`;
      const saved = await saveClassroomAssignmentRecord({
        courseWorkId: workId,
        courseId: `class_${classSlug}`,
        courseName: `Громадянська освіта · ${selectedClass}`,
        courseSection: selectedClass,
        title: trimmedTitle,
        alternateLink: trimmedUrl,
        launchUrl: exactLaunchUrl,
        maxPoints: 12,
      });

      onAssignmentsChange([saved, ...assignments.filter((a) => a.courseWorkId !== saved.courseWorkId)]);
      setClassroomUrlInput('');
      setNotice(
        trimmedUrl
          ? `Посилання завдання для ${selectedClass} збережено. Тепер учні бачитимуть пряму кнопку «Відкрити завдання у Classroom» на екрані результату.`
          : `Запис завдання для ${selectedClass} додано до реєстру застосунку.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Не вдалося зберегти посилання в реєстрі завдань.',
      );
    } finally {
      setSavingLink(false);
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
    setErrorMsg(null);
    try {
      await deleteClassroomAssignmentRecord(courseWorkId);
      onAssignmentsChange(assignments.filter((a) => a.courseWorkId !== courseWorkId));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Не вдалося прибрати запис із реєстру застосунку.',
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="bg-white dark:bg-[#161B22] border border-[#E5DFD3] dark:border-[#263145] rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E5DFD3] dark:border-[#263145] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#1E3A8A]/10 dark:bg-[#E0A83B]/15 text-[#1E3A8A] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h2 className="font-display font-bold text-base sm:text-lg text-[#141B29] dark:text-[#F3F0E8]">
              Публікація в Google Classroom (без OAuth)
            </h2>
            <p className="text-xs sm:text-sm text-[#5A6475] dark:text-[#9CA3AF]">
              Сумісно з Додатковим захистом Google та дитячими акаунтами Family Link — відкриває офіційне вікно публікації у вашій активній сесії браузера.
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-2.5 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step 1: Share directly to Google Classroom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-3 space-y-1.5">
          <label
            htmlFor="classroomClassSelect"
            className="block text-xs font-semibold text-[#334155] dark:text-slate-300"
          >
            Клас
          </label>
          <select
            id="classroomClassSelect"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value as ClassName)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-[#FAF7F1] dark:bg-[#0E121A] text-[#141B29] dark:text-[#F3F0E8]"
          >
            {CLASS_OPTIONS.map((cls) => (
              <option key={cls} value={cls}>
                {cls} клас
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-9 space-y-1.5">
          <label
            htmlFor="classroomTitleInput"
            className="block text-xs font-semibold text-[#334155] dark:text-slate-300"
          >
            Назва завдання у Classroom
          </label>
          <input
            id="classroomTitleInput"
            type="text"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#0E121A] text-[#141B29] dark:text-[#F3F0E8]"
          />
        </div>

        <div className="lg:col-span-12 space-y-1.5">
          <label
            htmlFor="classroomDescInput"
            className="block text-xs font-semibold text-[#334155] dark:text-slate-300"
          >
            Інструкція для учнів
          </label>
          <textarea
            id="classroomDescInput"
            rows={2}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#0E121A] text-[#141B29] dark:text-[#F3F0E8]"
          />
        </div>

        <div className="lg:col-span-12 flex flex-wrap items-center gap-3 pt-1">
          <a
            href={classroomShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] hover:bg-[#172D6B] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E121A] transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Поділитися в Google Classroom
          </a>

          <button
            type="button"
            onClick={() => void handleCopyTemplate()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-[#FAF7F1] dark:bg-[#0E121A] hover:border-[#1E3A8A] dark:hover:border-[#E0A83B] text-[#141B29] dark:text-[#F3F0E8] transition-colors"
          >
            {copiedTemplate ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Текст і посилання скопійовано
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Скопіювати текст і посилання
              </>
            )}
          </button>

          <span className="text-xs text-[#5A6475] dark:text-[#9CA3AF]">
            У вікні Classroom оберіть курс, вкажіть <strong>12 балів</strong> і натисніть «Призначити».
          </span>
        </div>
      </div>

      {/* Step 2 (optional): Save the published Classroom assignment URL for students */}
      <div className="p-4 rounded-xl bg-[#FAF7F1] dark:bg-[#0E121A] border border-[#E5DFD3] dark:border-[#263145] space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#141B29] dark:text-[#F3F0E8]">
          <Link2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E0A83B]" />
          <span>Закріпити посилання на завдання Classroom для учнів (необов’язково)</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={classroomUrlInput}
            onChange={(e) => setClassroomUrlInput(e.target.value)}
            placeholder="https://classroom.google.com/c/.../a/.../details"
            className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#161B22] text-[#141B29] dark:text-[#F3F0E8]"
          />
          <button
            type="button"
            disabled={savingLink}
            onClick={() => void handleSaveClassroomLink()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#1E3A8A] dark:border-[#E0A83B] text-[#1E3A8A] dark:text-[#E0A83B] hover:bg-[#1E3A8A]/5 dark:hover:bg-[#E0A83B]/10 disabled:opacity-50 shrink-0"
          >
            <BookmarkPlus className="w-4 h-4" />
            {savingLink ? 'Збереження…' : `Зберегти для ${selectedClass}`}
          </button>
        </div>
        <p className="text-[11px] text-[#5A6475] dark:text-[#9CA3AF]">
          Після збереження учні цього класу бачитимуть кнопку «Відкрити завдання у Classroom» одразу після завершення тесту.
        </p>
      </div>

      {/* Saved Classroom Assignments Registry */}
      {assignments.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-[#E5DFD3] dark:border-[#263145]">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5A6475] dark:text-[#9CA3AF]">
            Збережені завдання Google Classroom ({assignments.length})
          </h3>
          <div className="divide-y divide-[#E5DFD3]/70 dark:divide-[#263145] border border-[#E5DFD3] dark:border-[#263145] rounded-xl overflow-hidden">
            {assignments.map((item) => (
              <div
                key={item.courseWorkId}
                className="p-3.5 bg-[#FAF7F1]/60 dark:bg-[#0E121A]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-sm text-[#141B29] dark:text-[#F3F0E8] truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#5A6475] dark:text-[#9CA3AF]">
                    {item.courseName}
                    {item.courseSection ? ` · ${item.courseSection}` : ''} · 12 балів
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyLaunchUrl(item)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#161B22] hover:border-[#1E3A8A] dark:hover:border-[#E0A83B] text-[#334155] dark:text-[#F3F0E8]"
                  >
                    {copiedId === item.courseWorkId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Скопійовано
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Посилання на тест
                      </>
                    )}
                  </button>

                  {item.alternateLink && (
                    <a
                      href={item.alternateLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#D8D0C1] dark:border-[#263145] bg-white dark:bg-[#161B22] hover:border-[#1E3A8A] dark:hover:border-[#E0A83B] text-[#334155] dark:text-[#F3F0E8]"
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
    </section>
  );
}
