import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileUp,
  KeyRound,
  Lock,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { LICENSE_INFO } from '../data/licenseInfo';
import type { RubricScores, SubmissionRecord } from '../types/exam';
import { downloadJournalCsv } from '../utils/journalExport';
import {
  convertScoreToGrade,
  evaluateAutoTasks,
  getAchievementLevel,
  parseImportedJsonReport,
  round2,
  sumRubric,
} from '../utils/scoring';
import { buildStandaloneOfflineHtml } from '../utils/standaloneHtmlExporter';
import { ProtocolGrader } from './ProtocolGrader';

const ARCHIVE_PIN_STORAGE = 'civic7_archive_pin_v1';
const ARCHIVE_RECORDS_STORAGE = 'civic7_archive_records_v1';
const DEFAULT_PIN = '2026';

function loadStoredRecords(): SubmissionRecord[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_RECORDS_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubmissionRecord[]) : [];
  } catch {
    return [];
  }
}

export function ArchiveModeView() {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [records, setRecords] = useState<SubmissionRecord[]>(() => loadStoredRecords());
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Change PIN form state
  const [showPinForm, setShowPinForm] = useState(false);
  const [currentPinField, setCurrentPinField] = useState('');
  const [newPinField, setNewPinField] = useState('');
  const [confirmPinField, setConfirmPinField] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<string | null>(null);
  const [pinChangeErr, setPinChangeErr] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(ARCHIVE_RECORDS_STORAGE, JSON.stringify(records));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [records]);

  const getActivePin = (): string => {
    try {
      return localStorage.getItem(ARCHIVE_PIN_STORAGE) || DEFAULT_PIN;
    } catch {
      return DEFAULT_PIN;
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === getActivePin()) {
      setUnlocked(true);
      setPinError(null);
    } else {
      setPinError('Неправильний PIN-код комісії. Стандартний код: 2026.');
    }
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMsg(null);
    setPinChangeErr(null);

    if (currentPinField.trim() !== getActivePin()) {
      setPinChangeErr('Поточний PIN-код введено неправильно.');
      return;
    }
    const nextPin = newPinField.trim();
    if (nextPin.length < 4 || nextPin.length > 12) {
      setPinChangeErr('Новий PIN-код має містити від 4 до 12 символів.');
      return;
    }
    if (nextPin !== confirmPinField.trim()) {
      setPinChangeErr('Підтвердження нового PIN-коду не збігається.');
      return;
    }

    try {
      localStorage.setItem(ARCHIVE_PIN_STORAGE, nextPin);
      setCurrentPinField('');
      setNewPinField('');
      setConfirmPinField('');
      setPinChangeMsg('PIN-код архівного режиму оновлено для цього браузера.');
      setShowPinForm(false);
    } catch {
      setPinChangeErr('Не вдалося зберегти PIN-код у сховищі браузера.');
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const loaded: SubmissionRecord[] = [];
    let errors = 0;

    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const parsed = parseImportedJsonReport(text);
        loaded.push(parsed.submission);
      } catch {
        errors++;
      }
    }

    e.target.value = '';
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.uid, r]));
      loaded.forEach((item) => map.set(item.uid, item));
      return Array.from(map.values());
    });
    setStatusMessage(
      `Завантажено локально та збережено в сесії браузера: ${loaded.length}${
        errors > 0 ? ` · Помилок формату: ${errors}` : ''
      }`,
    );
  };

  const handleClearSession = () => {
    setRecords([]);
    setSelectedUid(null);
    setConfirmClearOpen(false);
    setStatusMessage('Локальну сесію архівного режиму очищено.');
    try {
      localStorage.removeItem(ARCHIVE_RECORDS_STORAGE);
    } catch {
      // Ignore storage errors
    }
  };

  const handleDownloadStandaloneHtml = () => {
    const html = buildStandaloneOfflineHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gromadyanskyi_kompas_7klas_offline.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const selected = records.find((r) => r.uid === selectedUid) || null;

  const handleOfflineGrade = async (rubric: RubricScores, comment: string) => {
    if (!selected) return;
    const manualScore = sumRubric(rubric);
    const totalScore = round2(selected.autoScore + manualScore);
    const evalRes = evaluateAutoTasks(selected.answers);
    const finalGrade = convertScoreToGrade(totalScore, evalRes.isCompletelyEmpty && manualScore === 0);
    const updated: SubmissionRecord = {
      ...selected,
      status: 'graded',
      rubric,
      manualScore,
      totalScore,
      finalGrade,
      achievementLevel: getAchievementLevel(finalGrade),
      teacherComment: comment,
    };
    setRecords((prev) => prev.map((r) => (r.uid === updated.uid ? updated : r)));
    setSaveFeedback(
      `Оцінку оновлено та збережено в локальній сесії: ${finalGrade} балів (${updated.achievementLevel}). Роздрукуйте A4 або експортуйте .json / .csv.`,
    );
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
            Автономний режим комісії (?mode=archive)
          </p>
          <h1 className="text-xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
            Архівна перевірка та офлайн-експорт
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9CA3AF]">
            Введіть PIN-код учителя для офлайн-перевірки JSON-протоколів, друку A4 та генерації автономного HTML-бланка.
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div>
            <label htmlFor="archivePin" className="block text-sm font-semibold mb-1.5">
              PIN-код доступу
            </label>
            <input
              id="archivePin"
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Стандартний PIN: 2026"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
            />
          </div>

          {pinError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]"
          >
            <KeyRound className="w-4 h-4" />
            Відкрити архівний режим
          </button>
        </form>
      </div>
    );
  }

  if (selected) {
    return (
      <ProtocolGrader
        submission={selected}
        onBack={() => {
          setSelectedUid(null);
          setSaveFeedback(null);
        }}
        onSaveGrading={handleOfflineGrade}
        saving={false}
        saveFeedback={saveFeedback}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#2B3440] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
            Офлайн-комісія · {LICENSE_INFO.appName} · У сесії: {records.length}
          </p>
          <h1 className="text-2xl font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
            Архівний режим без підключення до хмари
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] cursor-pointer">
            <FileUp className="w-4 h-4" />
            <span>Відкрити файли (.json)</span>
            <input
              type="file"
              accept=".json"
              multiple
              onChange={handleUploadFiles}
              className="sr-only"
            />
          </label>

          {records.length > 0 && (
            <button
              type="button"
              onClick={() => downloadJournalCsv(records, 'archive')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-[#0F172A] dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Відомість (.csv)
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadStandaloneHtml}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-[#0F172A] dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
          >
            <FileCode2 className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B]" />
            Автономний HTML
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPinForm((v) => !v);
              setPinChangeErr(null);
              setPinChangeMsg(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-600 dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]"
          >
            <Lock className="w-4 h-4" />
            Змінити PIN
          </button>
        </div>
      </div>

      {pinChangeMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{pinChangeMsg}</span>
        </div>
      )}

      {showPinForm && (
        <form
          onSubmit={handleChangePin}
          className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold font-display text-[#0F172A] dark:text-[#F3F4F6]">
              Зміна локального PIN-коду комісії
            </h2>
            <button
              type="button"
              onClick={() => setShowPinForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Скасувати
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="curPin" className="block text-xs font-semibold mb-1">
                Поточний PIN
              </label>
              <input
                id="curPin"
                type="password"
                value={currentPinField}
                onChange={(e) => setCurrentPinField(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label htmlFor="newPin" className="block text-xs font-semibold mb-1">
                Новий PIN (4–12 символів)
              </label>
              <input
                id="newPin"
                type="password"
                value={newPinField}
                onChange={(e) => setNewPinField(e.target.value)}
                required
                minLength={4}
                maxLength={12}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label htmlFor="confirmPin" className="block text-xs font-semibold mb-1">
                Підтвердіть новий PIN
              </label>
              <input
                id="confirmPin"
                type="password"
                value={confirmPinField}
                onChange={(e) => setConfirmPinField(e.target.value)}
                required
                minLength={4}
                maxLength={12}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2B3440] bg-white dark:bg-[#0E1116]"
              />
            </div>
          </div>

          {pinChangeErr && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{pinChangeErr}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116]"
            >
              Зберегти новий PIN
            </button>
          </div>
        </form>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-800 dark:text-emerald-200">
          {statusMessage}
        </div>
      )}

      <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl overflow-hidden">
        {records.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-[#9CA3AF]">
              Завантажте один або кілька <code>.json</code>-файлів учнів, щоб перевірити відкриті завдання за рубрикою, експортувати відомість CSV та надрукувати протокол A4. Сесія зберігається в браузері автоматично.
            </p>
            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] hover:bg-slate-50 dark:hover:bg-[#1C232D]"
            >
              <Download className="w-4 h-4" />
              Завантажити автономний HTML-файл для учнів
            </button>
          </div>
        ) : (
          <>
            <div className="px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-slate-200 dark:border-[#2B3440] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#9CA3AF]">
              <span>Записи автоматично зберігаються у локальному сховищі цього браузера.</span>
              {!confirmClearOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Очистити сесію
                </button>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <span className="font-semibold text-red-700 dark:text-red-300">
                    Видалити всі {records.length} локальних записів?
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSession}
                    className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold"
                  >
                    Так, очистити
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(false)}
                    className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#2B3440] text-slate-700 dark:text-slate-300"
                  >
                    Скасувати
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-slate-200 dark:border-[#2B3440] text-xs text-slate-600 dark:text-[#9CA3AF]">
                    <th className="py-3 px-4 font-semibold">Учень / учениця</th>
                    <th className="py-3 px-3 font-semibold">Клас</th>
                    <th className="py-3 px-3 font-semibold text-right">Авто / 7</th>
                    <th className="py-3 px-3 font-semibold text-right">Рубрика / 5</th>
                    <th className="py-3 px-3 font-semibold text-right">Оцінка</th>
                    <th className="py-3 px-4 font-semibold text-right">Дія</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2B3440]">
                  {records.map((r) => (
                    <tr key={r.uid}>
                      <td className="py-3 px-4 font-semibold">{r.fullName}</td>
                      <td className="py-3 px-3 font-mono">{r.className}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {r.autoScore.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {r.manualScore.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                        {r.status === 'graded' ? r.finalGrade : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUid(r.uid);
                            setSaveFeedback(null);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] hover:border-[#4338CA] dark:hover:border-[#E0A83B]"
                        >
                          Перевірити / A4
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
