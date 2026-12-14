import { GROUP_LABELS, PARAGRAPH_TITLES } from '../data/examData';
import type {
  CompetencyGroup,
  GroupDiagnostic,
  ParagraphDiagnostic,
  SubmissionRecord,
} from '../types/exam';
import {
  buildGroupDiagnostics,
  buildParagraphDiagnostics,
  round2,
} from './scoring';

export interface ClassAnalyticsSummary {
  totalCount: number;
  gradedCount: number;
  pendingCount: number;
  averageGrade: number | null;
  averageAutoScore: number;
  averageManualScore: number | null;
  levels: {
    high: number;
    sufficient: number;
    medium: number;
    initial: number;
    notDone: number;
  };
  paragraphs: ParagraphDiagnostic[];
  weakestParagraph: ParagraphDiagnostic | null;
  groups: GroupDiagnostic[];
}

/**
 * Escape a single CSV cell for semicolon-delimited UTF-8 Excel/НЗ files,
 * neutralizing leading spreadsheet formula triggers (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const normalized = formulaSafe.replace(/\r?\n/g, ' ');
  if (/[;"\n\r]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

/** Format numeric score with Ukrainian decimal comma for Excel compatibility */
function fmtUaDecimal(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

/**
 * Build UTF-8 BOM semicolon-delimited CSV journal export suitable for
 * Excel (Ukrainian locale), «Нові знання» (НЗ), and «Єдина школа».
 */
export function buildJournalCsv(submissions: SubmissionRecord[]): string {
  const headers = [
    'ПІБ',
    'Клас',
    'Код бланка',
    'Джерело',
    'Дата здачі',
    'Тривалість (хв)',
    'Режим часу',
    'Автобал (із 7)',
    'Рубрика (із 5)',
    'Сума (із 12)',
    'Оцінка (1–12)',
    'Рівень досягнень',
    'Статус',
    'Classroom',
    'Вкладки / Вставки',
    'Коментар учителя',
  ];

  const rows = submissions.map((sub) => {
    const dateStr = sub.finishedAt
      ? new Date(sub.finishedAt).toLocaleString('uk-UA', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    const classroomStatus =
      sub.classroomSync?.draftGradeSynced !== null &&
      sub.classroomSync?.draftGradeSynced !== undefined
        ? `Чернетка: ${sub.classroomSync.draftGradeSynced}/12`
        : sub.classroomSync
          ? 'Здано · JSON'
          : '—';

    return [
      sub.fullName,
      sub.className,
      sub.variantCode,
      sub.source === 'json-import' ? 'JSON-імпорт' : 'Хмарна база',
      dateStr,
      sub.durationMin,
      sub.adaptedMode ? 'Адаптований' : 'Стандартний (45 хв)',
      fmtUaDecimal(sub.autoScore),
      fmtUaDecimal(sub.manualScore),
      fmtUaDecimal(sub.totalScore),
      sub.status === 'graded' ? sub.finalGrade : '',
      sub.status === 'graded' ? sub.achievementLevel : 'Очікує рубрики',
      sub.status === 'graded' ? 'Перевірено' : 'Очікує перевірки',
      classroomStatus,
      `${sub.integrity.tabSwitches} / ${sub.integrity.pasteAttempts}`,
      sub.teacherComment || '',
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(';');
  });

  return `\uFEFF${headers.map((h) => escapeCsvCell(h)).join(';')}\r\n${rows.join('\r\n')}`;
}

export function downloadJournalCsv(submissions: SubmissionRecord[], label = 'journal'): void {
  const csv = buildJournalCsv(submissions);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-zа-яіїєґ0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '') || 'journal';
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `vidomist_civic7_${safeLabel}_${dateTag}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeTsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return formulaSafe.replace(/[\t\r\n]+/g, ' ').trim();
}

/**
 * Build a tab-separated (TSV) table ready for instant Ctrl+V paste into
 * Google Sheets or an electronic gradebook alongside Google Classroom.
 */
export function buildSheetsTsv(submissions: SubmissionRecord[]): string {
  const headers = [
    'ПІБ',
    'Клас',
    'Автобал (із 7)',
    'Рубрика (із 5)',
    'Оцінка (1–12)',
    'Рівень досягнень',
    'Статус',
    'Коментар учителя',
  ];

  const rows = submissions.map((sub) =>
    [
      sub.fullName,
      sub.className,
      fmtUaDecimal(sub.autoScore),
      fmtUaDecimal(sub.manualScore),
      sub.status === 'graded' ? sub.finalGrade : '',
      sub.status === 'graded' ? sub.achievementLevel : 'Очікує рубрики',
      sub.status === 'graded' ? 'Перевірено' : 'Очікує перевірки',
      sub.teacherComment || '',
    ]
      .map(escapeTsvCell)
      .join('\t'),
  );

  return [headers.join('\t'), ...rows].join('\n');
}

/**
 * Build a concise Ukrainian grade & teacher feedback snippet ready to paste
 * into Google Classroom's private comment field for a student.
 */
export function buildClassroomFeedbackSnippet(params: {
  fullName: string;
  className: string;
  autoScore: number;
  manualScore: number;
  finalGrade: number;
  achievementLevel: string;
  teacherComment: string;
}): string {
  const lines = [
    `Діагностична семестрова робота (І семестр, § 1–7) — ${params.fullName} (${params.className})`,
    `Оцінка: ${params.finalGrade} / 12 (${params.achievementLevel})`,
    `Автоперевірка: ${params.autoScore.toFixed(2)} / 7,00 · Відкриті завдання: ${params.manualScore.toFixed(2)} / 5,00`,
  ];
  const cleanComment = params.teacherComment.trim();
  if (cleanComment) {
    lines.push(`Коментар учителя: ${cleanComment}`);
  }
  return lines.join('\n');
}

/**
 * Aggregate class-wide diagnostic analytics across § 1–7 and ГР1–ГР3
 * for Teacher Panel II-semester planning.
 */
export function computeClassAnalytics(submissions: SubmissionRecord[]): ClassAnalyticsSummary {
  const totalCount = submissions.length;
  const graded = submissions.filter((s) => s.status === 'graded');
  const gradedCount = graded.length;
  const pendingCount = totalCount - gradedCount;

  const levels = {
    high: 0,
    sufficient: 0,
    medium: 0,
    initial: 0,
    notDone: 0,
  };

  let gradeSum = 0;
  let manualSum = 0;
  for (const s of graded) {
    gradeSum += s.finalGrade;
    manualSum += s.manualScore;
    if (s.finalGrade <= 0) levels.notDone++;
    else if (s.finalGrade <= 3) levels.initial++;
    else if (s.finalGrade <= 6) levels.medium++;
    else if (s.finalGrade <= 9) levels.sufficient++;
    else levels.high++;
  }

  const autoSum = submissions.reduce((acc, s) => acc + s.autoScore, 0);

  const paragraphOrder = ['§ 1', '§ 2', '§ 3', '§ 4', '§ 5', '§ 6', '§ 7'];
  const pAgg: Record<string, { earned: number; possible: number }> = {};
  paragraphOrder.forEach((p) => {
    pAgg[p] = { earned: 0, possible: 0 };
  });

  const gAgg: Record<CompetencyGroup, { earned: number; possible: number }> = {
    ГР1: { earned: 0, possible: 0 },
    ГР2: { earned: 0, possible: 0 },
    ГР3: { earned: 0, possible: 0 },
  };

  for (const s of submissions) {
    const includeManual = s.status === 'graded';
    const pList = buildParagraphDiagnostics(s.answers, s.rubric, includeManual);
    for (const item of pList) {
      if (!pAgg[item.paragraph]) continue;
      pAgg[item.paragraph].earned += item.earned;
      pAgg[item.paragraph].possible += item.possible;
    }

    if (includeManual) {
      const gList = buildGroupDiagnostics(s.answers, s.rubric);
      for (const item of gList) {
        gAgg[item.group].earned += item.earned;
        gAgg[item.group].possible += item.possible;
      }
    }
  }

  const paragraphs: ParagraphDiagnostic[] = paragraphOrder.map((p) => {
    const { earned, possible } = pAgg[p];
    return {
      paragraph: p,
      title: PARAGRAPH_TITLES[p] || p,
      earned: round2(earned),
      possible: round2(possible),
      percent: possible > 0 ? Math.round((earned / possible) * 100) : 0,
    };
  });

  const evaluatedParagraphs = paragraphs.filter((p) => p.possible > 0);
  const weakestParagraph =
    evaluatedParagraphs.length > 0
      ? evaluatedParagraphs.reduce((min, cur) => (cur.percent < min.percent ? cur : min))
      : null;

  const groups: GroupDiagnostic[] = (['ГР1', 'ГР2', 'ГР3'] as CompetencyGroup[]).map((group) => {
    const { earned, possible } = gAgg[group];
    return {
      group,
      label: GROUP_LABELS[group],
      earned: round2(earned),
      possible: round2(possible),
      percent: possible > 0 ? Math.round((earned / possible) * 100) : 0,
    };
  });

  return {
    totalCount,
    gradedCount,
    pendingCount,
    averageGrade: gradedCount > 0 ? round2(gradeSum / gradedCount) : null,
    averageAutoScore: totalCount > 0 ? round2(autoSum / totalCount) : 0,
    averageManualScore: gradedCount > 0 ? round2(manualSum / gradedCount) : null,
    levels,
    paragraphs,
    weakestParagraph,
    groups,
  };
}
