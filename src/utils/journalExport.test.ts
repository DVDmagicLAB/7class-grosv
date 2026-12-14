import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyAnswers, createZeroRubric } from '../data/examData';
import type { SubmissionRecord } from '../types/exam';
import {
  buildClassroomFeedbackSnippet,
  buildJournalCsv,
  buildSheetsTsv,
  computeClassAnalytics,
  escapeCsvCell,
} from './journalExport';
import {
  convertScoreToGrade,
  evaluateAutoTasks,
  getAchievementLevel,
  round2,
  sumRubric,
} from './scoring';

function makeSubmission(overrides: Partial<SubmissionRecord> = {}): SubmissionRecord {
  const answers = overrides.answers ?? {
    ...createEmptyAnswers(),
    q1: 'B',
    q2: 'B',
    q3: 'B',
    q4: 'B',
    q5: 'D',
    q6: 'B',
    q7_1: 'B',
    q7_2: 'G',
    q7_3: 'A',
    q7_4: 'V',
    q8_1: 'M',
    q8_2: 'P',
    q8_3: 'M',
    q8_4: 'P',
    q9_1: 'самоідентифікація',
    q9_2: 'спільнота',
    q9_3: 'дискримінація',
    q9_4: 'омбудсмен',
    q10_1: ['1', '2'],
    q10_2: 'Звернутися до адміністрації та служби у справах дітей.',
    q11_1: 'A',
    q11_2: 'Провести громадські слухання і підписати петицію.',
    q12_topic: 'A',
    q12_text: 'Демократія потребує активної участі молоді у шкільному самоврядуванні та громаді.',
  };
  const rubric = overrides.rubric ?? {
    rub10_2: 1,
    rub11_2: 1,
    rub12_1: 0.5,
    rub12_2: 1,
    rub12_3: 1,
    rub12_4: 0.5,
  };
  const auto = evaluateAutoTasks(answers);
  const manualScore = sumRubric(rubric);
  const totalScore = round2(auto.autoScore + manualScore);
  const finalGrade = convertScoreToGrade(totalScore, auto.isCompletelyEmpty && manualScore === 0);

  return {
    uid: 'u1',
    fullName: 'Коваленко Олена',
    className: '7-А',
    adaptedMode: false,
    timerMinutes: 45,
    status: 'graded',
    schemaVersion: '1.1',
    variantCode: 'V-1234ABCD',
    source: 'cloud',
    pledgeAcceptedAt: '2026-12-14T10:00:00.000Z',
    startedAt: '2026-12-14T10:00:00.000Z',
    finishedAt: '2026-12-14T10:35:00.000Z',
    durationMin: 35,
    answers,
    autoScore: auto.autoScore,
    manualScore,
    totalScore,
    finalGrade,
    achievementLevel: getAchievementLevel(finalGrade),
    rubric,
    teacherComment: 'Чудова аргументація!',
    integrity: { tabSwitches: 0, awaySeconds: 0, pasteAttempts: 0 },
    ...overrides,
  };
}

test('escapeCsvCell handles semicolons, quotes, newlines and spreadsheet formula prefixes', () => {
  assert.equal(escapeCsvCell('Простий текст'), 'Простий текст');
  assert.equal(escapeCsvCell('Коментар; з "лапками"\nновий рядок'), '"Коментар; з ""лапками"" новий рядок"');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
});

test('buildJournalCsv emits UTF-8 BOM, Ukrainian decimal commas and Classroom sync status', () => {
  const s1 = makeSubmission({
    classroomSync: {
      courseId: 'c1',
      courseName: '7-А',
      courseWorkId: 'w1',
      courseWorkTitle: 'Семестрова',
      studentSubmissionId: 'sub1',
      classroomUserId: 'cu1',
      driveFileId: 'df1',
      driveFileLink: 'https://drive.google.com/file/d/df1/view',
      turnedInAt: '2026-12-14T10:35:00.000Z',
      draftGradeSynced: 12,
      draftGradeSyncedAt: '2026-12-14T10:40:00.000Z',
    },
  });
  const csv = buildJournalCsv([s1]);
  assert.ok(csv.startsWith('\uFEFFПІБ;Клас;'));
  assert.ok(csv.includes('Коваленко Олена;7-А;V-1234ABCD;'));
  assert.ok(csv.includes(';7,00;5,00;12,00;12;Високий (В);Перевірено;Чернетка: 12/12;'));
});

test('computeClassAnalytics calculates averages, level counts, and weakest paragraph', () => {
  const perfect = makeSubmission({ uid: 'u1' });
  const weaker = makeSubmission({
    uid: 'u2',
    fullName: 'Петренко Іван',
    answers: {
      ...createEmptyAnswers(),
      q1: 'B', // § 1 correct
      q2: 'C', // § 2 correct
      q3: 'A', // § 3 wrong
      q4: 'A', // § 4 wrong
      q5: 'A', // § 5 wrong
      q6: 'A', // § 6 wrong
    },
    rubric: createZeroRubric(),
    status: 'graded',
  });

  const summary = computeClassAnalytics([perfect, weaker]);
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.gradedCount, 2);
  assert.equal(summary.levels.high, 1);
  assert.equal(summary.levels.initial, 1);
  assert.ok(summary.averageGrade !== null && summary.averageGrade > 6 && summary.averageGrade < 7);
  assert.equal(summary.paragraphs.length, 7);
  assert.ok(summary.weakestParagraph !== null);
  assert.equal(summary.groups.length, 3);
});

test('buildSheetsTsv produces tab-separated Google Sheets rows with formula guard', () => {
  const s1 = makeSubmission({ teacherComment: '=HYPERLINK("bad")\tДобре!' });
  const tsv = buildSheetsTsv([s1]);
  const lines = tsv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('ПІБ\tКлас\tАвтобал (із 7)'));
  assert.ok(lines[1].includes('Коваленко Олена\t7-А\t7,00\t5,00\t12\tВисокий (В)\tПеревірено\t\'=HYPERLINK("bad") Добре!'));
});

test('buildClassroomFeedbackSnippet formats student grade and comment for Classroom paste', () => {
  const snippet = buildClassroomFeedbackSnippet({
    fullName: 'Коваленко Олена',
    className: '7-А',
    autoScore: 6.5,
    manualScore: 4.5,
    finalGrade: 11,
    achievementLevel: 'Високий (В)',
    teacherComment: 'Переконливе есе!',
  });
  assert.ok(snippet.includes('Коваленко Олена (7-А)'));
  assert.ok(snippet.includes('Оцінка: 11 / 12 (Високий (В))'));
  assert.ok(snippet.includes('Коментар учителя: Переконливе есе!'));
});

