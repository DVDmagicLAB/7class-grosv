import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyAnswers, createZeroRubric } from '../data/examData';
import type { SubmissionRecord } from '../types/exam';
import {
  buildGroupDiagnostics,
  buildParagraphDiagnostics,
  convertScoreToGrade,
  createJsonBackupPayload,
  evaluateAutoTasks,
  generateVariantCode,
  getAchievementLevel,
  parseImportedJsonReport,
  shuffleDeterministic,
  sumRubric,
} from './scoring';

test('Порожній бланк гарантовано дає 0 автобалів та оцінку 0 («Не виконано»)', () => {
  const empty = createEmptyAnswers();
  const res = evaluateAutoTasks(empty);
  assert.equal(res.autoScore, 0);
  assert.equal(res.isCompletelyEmpty, true);
  assert.equal(res.answeredTaskCount, 0);
  assert.equal(convertScoreToGrade(res.autoScore, res.isCompletelyEmpty), 0);
  assert.equal(getAchievementLevel(0), 'Не виконано');
});

test('Усі правильні відповіді дають рівно 7.00 автобалів (58,3% оцінки)', () => {
  const full = {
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
    q10_2: 'Звернутися до психолога, на гарячу лінію 116 111 та до омбудсмена законним шляхом.',
    q11_1: 'A',
    q11_2: 'Організувати шкільну толоку і подати колективне звернення до міської ради разом.',
    q12_topic: 'A' as const,
    q12_text:
      'Підлітки вже сьогодні є важливою частиною українського суспільства. Культура демократії починається зі шкільного самоврядування та поваги до прав інших. Волонтерство й медіаграмотність допомагають зміцнювати державу.',
  };

  const res = evaluateAutoTasks(full);
  assert.equal(res.autoScore, 7);
  assert.equal(res.isCompletelyEmpty, false);
  assert.equal(res.answeredTaskCount, 12);
  assert.equal(res.missingTasks.length, 0);
});

test('Завдання 10.1 коректно застосовує формулу +0.25 за правильний та -0.25 за хибний (мін. 0)', () => {
  const onlyOneCorrect = evaluateAutoTasks({ ...createEmptyAnswers(), q10_1: ['1'] });
  assert.equal(onlyOneCorrect.details.find((d) => d.id === 'q10_1')?.points, 0.25);

  const oneCorrectOneWrong = evaluateAutoTasks({ ...createEmptyAnswers(), q10_1: ['1', '3'] });
  assert.equal(oneCorrectOneWrong.details.find((d) => d.id === 'q10_1')?.points, 0);

  const twoCorrectOneWrong = evaluateAutoTasks({ ...createEmptyAnswers(), q10_1: ['1', '2', '4'] });
  assert.equal(twoCorrectOneWrong.details.find((d) => d.id === 'q10_1')?.points, 0.25);

  const twoWrong = evaluateAutoTasks({ ...createEmptyAnswers(), q10_1: ['3', '4'] });
  assert.equal(twoWrong.details.find((d) => d.id === 'q10_1')?.points, 0);
});

test('Граничні значення шкали переведення балів у 1–12 за Наказом МОН № 722', () => {
  assert.equal(convertScoreToGrade(0, false), 1);
  assert.equal(convertScoreToGrade(1.49, false), 1);
  assert.equal(convertScoreToGrade(1.5, false), 2);
  assert.equal(convertScoreToGrade(3.49, false), 3);
  assert.equal(convertScoreToGrade(3.5, false), 4);
  assert.equal(convertScoreToGrade(6.49, false), 6);
  assert.equal(convertScoreToGrade(6.5, false), 7);
  assert.equal(convertScoreToGrade(9.49, false), 9);
  assert.equal(convertScoreToGrade(9.5, false), 10);
  assert.equal(convertScoreToGrade(11.49, false), 11);
  assert.equal(convertScoreToGrade(11.5, false), 12);
  assert.equal(convertScoreToGrade(12.0, false), 12);
});

test('Сума аналітичної рубрики відкритих завдань становить максимум 5.00 балів', () => {
  const maxRubric = {
    rub10_2: 1,
    rub11_2: 1,
    rub12_1: 0.5,
    rub12_2: 1,
    rub12_3: 1,
    rub12_4: 0.5,
  };
  assert.equal(sumRubric(maxRubric), 5);
  assert.equal(sumRubric(createZeroRubric()), 0);
});

test('Детерміноване перемішування варіантів і код V-XXXXXXXX стабільні для одного учня', () => {
  const code1 = generateVariantCode('student_uid_42');
  const code2 = generateVariantCode('student_uid_42');
  assert.equal(code1, code2);
  assert.match(code1, /^V-[A-F0-9]{8}$/);

  const arr = ['A', 'B', 'C', 'D'];
  const s1 = shuffleDeterministic(arr, `${code1}:q1`);
  const s2 = shuffleDeterministic(arr, `${code1}:q1`);
  assert.deepEqual(s1, s2);
  assert.deepEqual([...s1].sort(), arr);
});

test('Двоконтурний JSON-резерв зберігає контрольну суму та незалежно перераховує автобали', () => {
  const answers = { ...createEmptyAnswers(), q1: 'B', q5: 'D' };
  const auto = evaluateAutoTasks(answers);
  const sub: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'> = {
    uid: 'student_json_1',
    fullName: 'Коваленко Дарина',
    className: '7-А',
    adaptedMode: false,
    timerMinutes: 45,
    status: 'submitted',
    schemaVersion: '1.1',
    variantCode: generateVariantCode('student_json_1'),
    source: 'cloud',
    pledgeAcceptedAt: '2026-12-14T10:00:00.000Z',
    startedAt: '2026-12-14T10:00:00.000Z',
    finishedAt: '2026-12-14T10:25:00.000Z',
    durationMin: 25,
    answers,
    autoScore: auto.autoScore,
    manualScore: 0,
    totalScore: auto.autoScore,
    finalGrade: convertScoreToGrade(auto.autoScore, false),
    achievementLevel: getAchievementLevel(convertScoreToGrade(auto.autoScore, false)),
    rubric: createZeroRubric(),
    teacherComment: '',
    integrity: { tabSwitches: 1, awaySeconds: 4, pasteAttempts: 0 },
  };

  const payload = createJsonBackupPayload(sub);
  const parsed = parseImportedJsonReport(JSON.stringify(payload));
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.wasLegacyFormat, false);
  assert.equal(parsed.submission.autoScore, 1.0);

  // Tampering test: inflating autoScore inside JSON must fail checksum AND recompute real 1.0 score
  const tampered = { ...payload, submission: { ...payload.submission, autoScore: 7.0 } };
  const parsedTampered = parseImportedJsonReport(JSON.stringify(tampered));
  assert.equal(parsedTampered.checksumValid, false);
  assert.equal(parsedTampered.submission.autoScore, 1.0);
});

test('Діагностичні карти охоплюють усі § 1–7 та внутрішні ГР1–ГР3', () => {
  const pDiag = buildParagraphDiagnostics(createEmptyAnswers(), createZeroRubric(), true);
  assert.equal(pDiag.length, 7);
  const gDiag = buildGroupDiagnostics(createEmptyAnswers(), createZeroRubric());
  assert.equal(gDiag.length, 3);
});
