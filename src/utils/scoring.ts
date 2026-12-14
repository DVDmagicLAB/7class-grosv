import {
  GROUP_LABELS,
  LEVEL1_QUESTIONS,
  PARAGRAPH_TITLES,
  Q10_DATA,
  Q11_DATA,
  Q7_DATA,
  Q8_DATA,
  Q9_DATA,
  UA_MATCH,
  UA_MC,
  createEmptyAnswers,
  createZeroRubric,
} from '../data/examData';
import type {
  AutoDetailItem,
  AutoEvaluationResult,
  CompetencyGroup,
  ExamAnswers,
  GroupDiagnostic,
  JsonBackupPayload,
  ParagraphDiagnostic,
  RubricScores,
  SubmissionRecord,
} from '../types/exam';

/** FNV-1a 32-bit hash for deterministic per-student option shuffling & checksum */
export function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32 deterministic PRNG */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate stable variant code V-XXXXXXXX from student identity seed */
export function generateVariantCode(seedSource: string): string {
  const hash = fnv1aHash(`civic7_sem1:${seedSource}`);
  return `V-${hash.toString(16).toUpperCase().padStart(8, '0')}`;
}

/** Deterministically shuffle an array without mutating the original */
export function shuffleDeterministic<T>(items: readonly T[], seedKey: string): T[] {
  const result = [...items];
  const rng = mulberry32(fnv1aHash(seedKey));
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function countWords(text: string): number {
  const trimmed = (text || '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function countSentences(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(/[.!?…]+/).map((s) => s.trim()).filter((s) => s.length >= 3);
  return parts.length;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/** Evaluate all closed/auto-graded tasks (max 7.00 points) */
export function evaluateAutoTasks(rawAnswers: Partial<ExamAnswers>): AutoEvaluationResult {
  const ans: ExamAnswers = { ...createEmptyAnswers(), ...rawAnswers };
  ans.q10_1 = Array.isArray(rawAnswers.q10_1) ? [...rawAnswers.q10_1] : [];

  let score = 0;
  const details: AutoDetailItem[] = [];
  const missingTasks: string[] = [];
  let answeredTaskCount = 0;

  // Level I: Q1-Q6 (6 * 0.5 = 3.0)
  for (const q of LEVEL1_QUESTIONS) {
    const val = ans[q.id];
    const hasAns = Boolean(val);
    if (hasAns) answeredTaskCount++;
    else missingTasks.push(`Завдання ${q.number}`);

    const pts = val === q.correct ? 0.5 : 0;
    score += pts;
    details.push({
      id: q.id,
      taskLabel: `№ ${q.number}`,
      paragraph: q.paragraph,
      groups: q.groups,
      givenDisplay: val ? UA_MC[val] || val : '—',
      expectedDisplay: UA_MC[q.correct],
      points: pts,
      maxPoints: 0.5,
    });
  }

  // Q7: Matching (4 * 0.25 = 1.0)
  let q7Pts = 0;
  let q7Answered = 0;
  const q7Given: string[] = [];
  Q7_DATA.items.forEach((it, i) => {
    const val = ans[it.id];
    if (val) q7Answered++;
    q7Given.push(`${i + 1}-${val ? UA_MATCH[val] || val : '—'}`);
    if (val === it.correct) q7Pts += 0.25;
  });
  if (q7Answered === 4) answeredTaskCount++;
  else missingTasks.push('Завдання 7 (відповідність)');
  score += q7Pts;
  details.push({
    id: 'q7',
    taskLabel: '№ 7 (Відповідність)',
    paragraph: Q7_DATA.paragraph,
    groups: Q7_DATA.groups,
    givenDisplay: q7Given.join(', '),
    expectedDisplay: '1-Б, 2-Г, 3-А, 4-В',
    points: round2(q7Pts),
    maxPoints: 1.0,
  });

  // Q8: Truth / Myth (4 * 0.25 = 1.0)
  let q8Pts = 0;
  let q8Answered = 0;
  const q8Given: string[] = [];
  Q8_DATA.items.forEach((it, i) => {
    const val = ans[it.id];
    if (val) q8Answered++;
    q8Given.push(`${i + 1}-${val === 'P' ? 'П' : val === 'M' ? 'М' : '—'}`);
    if (val === it.correct) q8Pts += 0.25;
  });
  if (q8Answered === 4) answeredTaskCount++;
  else missingTasks.push('Завдання 8 (Правда / Міф)');
  score += q8Pts;
  details.push({
    id: 'q8',
    taskLabel: '№ 8 (Правда / Міф)',
    paragraph: Q8_DATA.paragraph,
    groups: Q8_DATA.groups,
    givenDisplay: q8Given.join(', '),
    expectedDisplay: '1-М, 2-П, 3-М, 4-П',
    points: round2(q8Pts),
    maxPoints: 1.0,
  });

  // Q9: Word bank (4 * 0.25 = 1.0)
  let q9Pts = 0;
  let q9Answered = 0;
  const q9Given: string[] = [];
  Q9_DATA.items.forEach((it, i) => {
    const val = ans[it.id];
    if (val) q9Answered++;
    q9Given.push(`${i + 1}: ${val || '—'}`);
    if (val === it.correct) q9Pts += 0.25;
  });
  if (q9Answered === 4) answeredTaskCount++;
  else missingTasks.push('Завдання 9 (банк слів)');
  score += q9Pts;
  details.push({
    id: 'q9',
    taskLabel: '№ 9 (Терміни)',
    paragraph: '§ 1–4',
    groups: Q9_DATA.groups,
    givenDisplay: q9Given.join('; '),
    expectedDisplay: 'самоідентифікація; спільнота; дискримінація; омбудсмен',
    points: round2(q9Pts),
    maxPoints: 1.0,
  });

  // Q10.1: Multi-select (+0.25 correct, -0.25 wrong, min 0, max 0.5)
  const unique10 = Array.from(new Set(ans.q10_1)).filter((c) => ['1', '2', '3', '4'].includes(c));
  const correct10 = (unique10.includes('1') ? 1 : 0) + (unique10.includes('2') ? 1 : 0);
  const wrong10 = unique10.length - correct10;
  const q10Pts = Math.max(0, round2((correct10 - wrong10) * 0.25));
  score += q10Pts;
  details.push({
    id: 'q10_1',
    taskLabel: '№ 10.1 (Кейс прав дитини)',
    paragraph: '§ 2–3',
    groups: Q10_DATA.groups,
    givenDisplay: unique10.length ? unique10.sort().join(', ') : '—',
    expectedDisplay: '1, 2',
    points: q10Pts,
    maxPoints: 0.5,
  });
  if (unique10.length > 0 && countWords(ans.q10_2) >= 5) {
    answeredTaskCount++;
  } else {
    missingTasks.push('Завдання 10 (кейс 10.1 / 10.2)');
  }

  // Q11.1: Single-choice (0.5)
  const q11Pts = ans.q11_1 === Q11_DATA.correct11_1 ? 0.5 : 0;
  score += q11Pts;
  details.push({
    id: 'q11_1',
    taskLabel: '№ 11.1 (Поділ влади)',
    paragraph: '§ 5',
    groups: Q11_DATA.groups,
    givenDisplay: ans.q11_1 ? UA_MC[ans.q11_1] || ans.q11_1 : '—',
    expectedDisplay: UA_MC[Q11_DATA.correct11_1],
    points: q11Pts,
    maxPoints: 0.5,
  });
  if (ans.q11_1 && countWords(ans.q11_2) >= 5) {
    answeredTaskCount++;
  } else {
    missingTasks.push('Завдання 11 (кейс 11.1 / 11.2)');
  }

  // Q12: Essay
  if (ans.q12_topic && countWords(ans.q12_text) >= 15) {
    answeredTaskCount++;
  } else {
    missingTasks.push('Завдання 12 (міні-есе)');
  }

  // Honest 0-point empty check: did student touch ANY field at all?
  const hasAnyResponse =
    Boolean(ans.q1 || ans.q2 || ans.q3 || ans.q4 || ans.q5 || ans.q6) ||
    Boolean(ans.q7_1 || ans.q7_2 || ans.q7_3 || ans.q7_4) ||
    Boolean(ans.q8_1 || ans.q8_2 || ans.q8_3 || ans.q8_4) ||
    Boolean(ans.q9_1 || ans.q9_2 || ans.q9_3 || ans.q9_4) ||
    unique10.length > 0 ||
    ans.q10_2.trim().length > 0 ||
    Boolean(ans.q11_1) ||
    ans.q11_2.trim().length > 0 ||
    ans.q12_text.trim().length > 0;

  return {
    autoScore: round2(score),
    maxAutoScore: 7.0,
    details,
    answeredTaskCount,
    isCompletelyEmpty: !hasAnyResponse,
    missingTasks,
  };
}

export function sumRubric(rubric: Partial<RubricScores>): number {
  const r = { ...createZeroRubric(), ...rubric };
  return round2(
    Number(r.rub10_2 || 0) +
      Number(r.rub11_2 || 0) +
      Number(r.rub12_1 || 0) +
      Number(r.rub12_2 || 0) +
      Number(r.rub12_3 || 0) +
      Number(r.rub12_4 || 0),
  );
}

/**
 * Conversion of raw total score (0.00–12.00) to 12-point grade per MOH Order № 722.
 * Honest invariant: 0.00 total with completely empty work yields 0 («Не виконано»).
 * Any non-empty work with 0.00–1.49 yields 1; standard half-up rounding up to 12.
 */
export function convertScoreToGrade(totalScore: number, isCompletelyEmpty = false): number {
  const clamped = Math.max(0, Math.min(12, round2(totalScore)));
  if (clamped === 0 && isCompletelyEmpty) {
    return 0;
  }
  if (clamped < 1.5) return 1;
  return Math.min(12, Math.max(1, Math.floor(clamped + 0.5)));
}

export function getAchievementLevel(grade: number): string {
  if (grade <= 0) return 'Не виконано';
  if (grade <= 3) return 'Початковий (П)';
  if (grade <= 6) return 'Середній (С)';
  if (grade <= 9) return 'Достатній (Д)';
  return 'Високий (В)';
}

export function getLevelDescription(grade: number): string {
  const descriptions: Record<number, string> = {
    0: 'Роботу не виконано — відповіді відсутні.',
    1: 'Елементарне розпізнавання окремих понять зі значною потребою в підтримці.',
    2: 'Фрагментарне відтворення базових відомостей; значні прогалини у змісті.',
    3: 'Розпізнавання частини базових понять без самостійного аналізу взаємозв’язків.',
    4: 'Початкове розуміння основного змісту; потребує ситуативної підтримки.',
    5: 'Виконання типових завдань на класифікацію й розрізнення з окремими неточностями.',
    6: 'Впевнене засвоєння базового й середнього рівнів, але бракує обґрунтувань у кейсах.',
    7: 'Самостійне застосування знань у типових ситуаціях; початкова аргументація.',
    8: 'Має посутні успіхи: аналізує кейси, пропонує доречні правові й громадські кроки.',
    9: 'Впевнено оперує поняттями курсу, аргументує висновки, припускається дрібних неповнот.',
    10: 'Значні успіхи: системне розуміння курсу, обґрунтована громадянська позиція.',
    11: 'Вільне перенесення знань у нові ситуації, критичний аналіз і переконливі приклади.',
    12: 'Повне, глибоке й творче розкриття всіх рівнів завдань, зріла правова та демократична культура.',
  };
  return descriptions[Math.max(0, Math.min(12, grade))] || descriptions[1];
}

/** Build teacher diagnostic gap map across § 1–7 */
export function buildParagraphDiagnostics(
  answers: ExamAnswers,
  rubric: RubricScores,
  includeManual = true,
): ParagraphDiagnostic[] {
  const buckets: Record<string, { earned: number; possible: number }> = {
    '§ 1': { earned: 0, possible: 0 },
    '§ 2': { earned: 0, possible: 0 },
    '§ 3': { earned: 0, possible: 0 },
    '§ 4': { earned: 0, possible: 0 },
    '§ 5': { earned: 0, possible: 0 },
    '§ 6': { earned: 0, possible: 0 },
    '§ 7': { earned: 0, possible: 0 },
  };

  const add = (p: string, earned: number, possible: number) => {
    if (!buckets[p]) return;
    buckets[p].earned = round2(buckets[p].earned + earned);
    buckets[p].possible = round2(buckets[p].possible + possible);
  };

  // Level 1
  for (const q of LEVEL1_QUESTIONS) {
    add(q.paragraph, answers[q.id] === q.correct ? 0.5 : 0, 0.5);
  }
  // Q7 -> § 5
  Q7_DATA.items.forEach((it) => add('§ 5', answers[it.id] === it.correct ? 0.25 : 0, 0.25));
  // Q8 -> § 6
  Q8_DATA.items.forEach((it) => add('§ 6', answers[it.id] === it.correct ? 0.25 : 0, 0.25));
  // Q9 -> § 1, § 4, § 2, § 3
  Q9_DATA.items.forEach((it) => add(it.paragraph, answers[it.id] === it.correct ? 0.25 : 0, 0.25));
  // Q10.1 -> split § 2 & § 3
  const evalAuto = evaluateAutoTasks(answers);
  const q10_1Pts = evalAuto.details.find((d) => d.id === 'q10_1')?.points || 0;
  add('§ 2', q10_1Pts / 2, 0.25);
  add('§ 3', q10_1Pts / 2, 0.25);
  // Q11.1 -> § 5
  const q11_1Pts = evalAuto.details.find((d) => d.id === 'q11_1')?.points || 0;
  add('§ 5', q11_1Pts, 0.5);

  if (includeManual) {
    add('§ 2', rubric.rub10_2 / 2, 0.5);
    add('§ 3', rubric.rub10_2 / 2, 0.5);
    add('§ 4', rubric.rub11_2 / 3, 0.33);
    add('§ 5', rubric.rub11_2 / 3, 0.34);
    add('§ 6', rubric.rub11_2 / 3, 0.33);

    const essayPts = round2(rubric.rub12_1 + rubric.rub12_2 + rubric.rub12_3 + rubric.rub12_4);
    if (answers.q12_topic === 'B') {
      add('§ 1', essayPts / 2, 1.5);
      add('§ 2', essayPts / 2, 1.5);
    } else {
      add('§ 6', essayPts / 2, 1.5);
      add('§ 7', essayPts / 2, 1.5);
    }
  }

  return Object.entries(buckets).map(([paragraph, { earned, possible }]) => ({
    paragraph,
    title: PARAGRAPH_TITLES[paragraph] || paragraph,
    earned: round2(earned),
    possible: round2(possible),
    percent: possible > 0 ? Math.round((earned / possible) * 100) : 0,
  }));
}

/** Build internal GR1–GR3 diagnostic balance for teacher planning */
export function buildGroupDiagnostics(answers: ExamAnswers, rubric: RubricScores): GroupDiagnostic[] {
  const evalAuto = evaluateAutoTasks(answers);
  const totals: Record<CompetencyGroup, { earned: number; possible: number }> = {
    ГР1: { earned: 0, possible: 0 },
    ГР2: { earned: 0, possible: 0 },
    ГР3: { earned: 0, possible: 0 },
  };

  for (const item of evalAuto.details) {
    const share = item.groups.length || 1;
    for (const g of item.groups) {
      totals[g].earned += item.points / share;
      totals[g].possible += item.maxPoints / share;
    }
  }

  // Open tasks
  totals.ГР2.earned += rubric.rub10_2 / 2;
  totals.ГР2.possible += 0.5;
  totals.ГР3.earned += rubric.rub10_2 / 2;
  totals.ГР3.possible += 0.5;

  totals.ГР1.earned += rubric.rub11_2 / 2;
  totals.ГР1.possible += 0.5;
  totals.ГР3.earned += rubric.rub11_2 / 2;
  totals.ГР3.possible += 0.5;

  const essayTotal = round2(rubric.rub12_1 + rubric.rub12_2 + rubric.rub12_3 + rubric.rub12_4);
  (['ГР1', 'ГР2', 'ГР3'] as CompetencyGroup[]).forEach((g) => {
    totals[g].earned += essayTotal / 3;
    totals[g].possible += 1.0;
  });

  return (['ГР1', 'ГР2', 'ГР3'] as CompetencyGroup[]).map((group) => ({
    group,
    label: GROUP_LABELS[group],
    earned: round2(totals[group].earned),
    possible: round2(totals[group].possible),
    percent: totals[group].possible > 0 ? Math.round((totals[group].earned / totals[group].possible) * 100) : 0,
  }));
}

/** Compute deterministic integrity checksum for JSON backup payload */
export function computeBackupChecksum(submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>): string {
  const canonical = JSON.stringify({
    uid: submission.uid,
    fullName: submission.fullName,
    className: submission.className,
    variantCode: submission.variantCode,
    startedAt: submission.startedAt,
    finishedAt: submission.finishedAt,
    answers: submission.answers,
    autoScore: submission.autoScore,
  });
  const h1 = fnv1aHash(`chk1:${canonical}`).toString(16).padStart(8, '0');
  const h2 = fnv1aHash(`chk2:${canonical.length}:${canonical}`).toString(16).padStart(8, '0');
  return `${h1}${h2}`.toUpperCase();
}

export function createJsonBackupPayload(
  submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>,
): JsonBackupPayload {
  return {
    schemaVersion: '1.1',
    app: 'civic7_sem1_compass',
    exportedAt: new Date().toISOString(),
    submission,
    checksum: computeBackupChecksum(submission),
  };
}

export interface ParsedImportResult {
  submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>;
  checksumValid: boolean;
  wasLegacyFormat: boolean;
}

/**
 * Parse and validate an imported student JSON report (supports v1.1 + legacy single-file HTML format),
 * always independently recomputing autoScore to prevent tampering.
 */
export function parseImportedJsonReport(rawText: string): ParsedImportResult {
  const parsed = JSON.parse(rawText);

  // Format v1.1 (native)
  if (parsed && parsed.schemaVersion === '1.1' && parsed.submission) {
    const sub = parsed.submission as Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>;
    const expectedChecksum = computeBackupChecksum(sub);
    const checksumValid = typeof parsed.checksum === 'string' && parsed.checksum === expectedChecksum;
    const mergedAnswers: ExamAnswers = { ...createEmptyAnswers(), ...(sub.answers || {}) };
    mergedAnswers.q10_1 = Array.isArray(sub.answers?.q10_1) ? sub.answers.q10_1.map(String) : [];

    const evalRes = evaluateAutoTasks(mergedAnswers);
    const rubric: RubricScores = { ...createZeroRubric(), ...(sub.rubric || {}) };
    const manualScore = sumRubric(rubric);
    const totalScore = round2(evalRes.autoScore + manualScore);
    const finalGrade = convertScoreToGrade(totalScore, evalRes.isCompletelyEmpty);

    const safeClass = (['7-А', '7-Б', '7-В', '7-Г', '7-Д'].includes(sub.className)
      ? sub.className
      : '7-А') as SubmissionRecord['className'];

    const normalizedUid =
      typeof sub.uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(sub.uid)
        ? sub.uid
        : `import_${fnv1aHash(`${sub.fullName}:${sub.finishedAt}`).toString(16)}`;

    return {
      submission: {
        uid: normalizedUid,
        fullName: String(sub.fullName || 'Без імені').trim().slice(0, 140),
        className: safeClass,
        adaptedMode: Boolean(sub.adaptedMode),
        timerMinutes: 45,
        status: sub.status === 'graded' ? 'graded' : 'submitted',
        schemaVersion: '1.1',
        variantCode: /^V-[A-F0-9]{8}$/.test(String(sub.variantCode || ''))
          ? sub.variantCode
          : generateVariantCode(normalizedUid),
        source: 'json-import',
        pledgeAcceptedAt: String(sub.pledgeAcceptedAt || sub.startedAt || new Date().toISOString()).slice(0, 40),
        startedAt: String(sub.startedAt || new Date().toISOString()).slice(0, 40),
        finishedAt: String(sub.finishedAt || new Date().toISOString()).slice(0, 40),
        durationMin: Math.max(0, Math.min(1440, Math.round(Number(sub.durationMin || 0)))),
        answers: mergedAnswers,
        autoScore: evalRes.autoScore,
        manualScore,
        totalScore,
        finalGrade,
        achievementLevel: getAchievementLevel(finalGrade),
        rubric,
        teacherComment: String(sub.teacherComment || '').slice(0, 2000),
        integrity: {
          tabSwitches: Math.max(0, Math.min(5000, Math.round(Number(sub.integrity?.tabSwitches || 0)))),
          awaySeconds: Math.max(0, Math.min(86400, Math.round(Number(sub.integrity?.awaySeconds || 0)))),
          pasteAttempts: Math.max(0, Math.min(5000, Math.round(Number(sub.integrity?.pasteAttempts || 0)))),
        },
      },
      checksumValid,
      wasLegacyFormat: false,
    };
  }

  // Backward compatibility with legacy standalone HTML format (schema: 'civic7_sem1_v1')
  if (parsed && parsed.meta && parsed.answers) {
    const mergedAnswers: ExamAnswers = { ...createEmptyAnswers(), ...parsed.answers };
    mergedAnswers.q10_1 = Array.isArray(parsed.answers.q10_1) ? parsed.answers.q10_1.map(String) : [];

    const evalRes = evaluateAutoTasks(mergedAnswers);
    const rubric: RubricScores = { ...createZeroRubric(), ...(parsed.manual || {}) };
    const manualScore = sumRubric(rubric);
    const totalScore = round2(evalRes.autoScore + manualScore);
    const finalGrade = convertScoreToGrade(totalScore, evalRes.isCompletelyEmpty);

    const rawCls = String(parsed.meta.cls || '7-А').trim();
    const safeClass = (['7-А', '7-Б', '7-В', '7-Г', '7-Д'].includes(rawCls)
      ? rawCls
      : '7-А') as SubmissionRecord['className'];

    const fullName = String(parsed.meta.name || 'Учень (автономний файл)').trim().slice(0, 140);
    const finishedAt = String(parsed.meta.finishedAt || new Date().toISOString()).slice(0, 40);
    const uid = `import_${fnv1aHash(`${fullName}:${finishedAt}`).toString(16)}`;

    return {
      submission: {
        uid,
        fullName,
        className: safeClass,
        adaptedMode: Boolean(parsed.meta.adapted),
        timerMinutes: 45,
        status: manualScore > 0 ? 'graded' : 'submitted',
        schemaVersion: '1.1',
        variantCode: generateVariantCode(uid),
        source: 'json-import',
        pledgeAcceptedAt: String(parsed.meta.startedAt || finishedAt).slice(0, 40),
        startedAt: String(parsed.meta.startedAt || finishedAt).slice(0, 40),
        finishedAt,
        durationMin: Math.max(0, Math.min(1440, Math.round(Number(parsed.meta.durationMin || 1)))),
        answers: mergedAnswers,
        autoScore: evalRes.autoScore,
        manualScore,
        totalScore,
        finalGrade,
        achievementLevel: getAchievementLevel(finalGrade),
        rubric,
        teacherComment: String(parsed.manual?.comment || '').slice(0, 2000),
        integrity: {
          tabSwitches: Math.max(0, Math.min(5000, Math.round(Number(parsed.meta.tabSwitches || 0)))),
          awaySeconds: 0,
          pasteAttempts: 0,
        },
      },
      checksumValid: true,
      wasLegacyFormat: true,
    };
  }

  throw new Error('Файл не відповідає формату протоколу «Громадянський компас · 7 клас».');
}

export function buildPlainTextReport(sub: SubmissionRecord): string {
  const topicLabel =
    sub.answers.q12_topic === 'A'
      ? 'Тема А (Демократія і молодь)'
      : sub.answers.q12_topic === 'B'
        ? 'Тема Б (Самоідентифікація і гідність)'
        : 'Не обрано';

  return [
    '=== ДІАГНОСТИЧНА СЕМЕСТРОВА РОБОТА (І СЕМЕСТР) · ГРОМАДЯНСЬКА ОСВІТА, 7 КЛАС ===',
    `Учень / учениця: ${sub.fullName} | Клас: ${sub.className}`,
    `Код варіанта: ${sub.variantCode} | Час виконання: ${sub.durationMin} хв`,
    `Режим часу: ${sub.adaptedMode ? 'Адаптований (без обмеження)' : 'Стандартний (45 хв)'}`,
    `Перемикань вкладок: ${sub.integrity.tabSwitches} | Спроб вставки: ${sub.integrity.pasteAttempts}`,
    `Автоперевірка (№ 1–9, 10.1, 11.1): ${sub.autoScore.toFixed(2)} / 7.00 балів`,
    '',
    '--- Завдання 10.2 (Правовий алгоритм захисту прав дитини) ---',
    sub.answers.q10_2.trim() || '(відповідь відсутня)',
    '',
    '--- Завдання 11.2 (План взаємодії громади та влади) ---',
    sub.answers.q11_2.trim() || '(відповідь відсутня)',
    '',
    `--- Завдання 12 (Міні-есе · ${topicLabel}) ---`,
    sub.answers.q12_text.trim() || '(відповідь відсутня)',
  ].join('\n');
}
