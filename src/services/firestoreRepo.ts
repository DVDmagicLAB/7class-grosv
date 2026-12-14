import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { createEmptyAnswers, createZeroRubric } from '../data/examData';
import type {
  ClassName,
  ClassroomAssignmentRecord,
  ClassroomSyncInfo,
  ExamAnswers,
  RubricScores,
  StudentProfileInput,
  SubmissionRecord,
} from '../types/exam';
import {
  convertScoreToGrade,
  evaluateAutoTasks,
  getAchievementLevel,
  round2,
  sumRubric,
} from '../utils/scoring';
import { OperationType, db, handleFirestoreError } from './firebase';

const VALID_CLASSES: ClassName[] = ['7-А', '7-Б', '7-В', '7-Г', '7-Д'];

function sanitizeClass(cls: string): ClassName {
  return (VALID_CLASSES.includes(cls as ClassName) ? cls : '7-А') as ClassName;
}

export function sanitizeAnswersForFirestore(raw: Partial<ExamAnswers>): ExamAnswers {
  const base = createEmptyAnswers();
  const merged = { ...base, ...raw };
  return {
    q1: String(merged.q1 || '').slice(0, 32),
    q2: String(merged.q2 || '').slice(0, 32),
    q3: String(merged.q3 || '').slice(0, 32),
    q4: String(merged.q4 || '').slice(0, 32),
    q5: String(merged.q5 || '').slice(0, 32),
    q6: String(merged.q6 || '').slice(0, 32),
    q7_1: String(merged.q7_1 || '').slice(0, 32),
    q7_2: String(merged.q7_2 || '').slice(0, 32),
    q7_3: String(merged.q7_3 || '').slice(0, 32),
    q7_4: String(merged.q7_4 || '').slice(0, 32),
    q8_1: String(merged.q8_1 || '').slice(0, 32),
    q8_2: String(merged.q8_2 || '').slice(0, 32),
    q8_3: String(merged.q8_3 || '').slice(0, 32),
    q8_4: String(merged.q8_4 || '').slice(0, 32),
    q9_1: String(merged.q9_1 || '').slice(0, 32),
    q9_2: String(merged.q9_2 || '').slice(0, 32),
    q9_3: String(merged.q9_3 || '').slice(0, 32),
    q9_4: String(merged.q9_4 || '').slice(0, 32),
    q10_1: Array.isArray(merged.q10_1)
      ? Array.from(new Set(merged.q10_1.map(String))).filter((x) => ['1', '2', '3', '4'].includes(x)).slice(0, 4)
      : [],
    q10_2: String(merged.q10_2 || '').slice(0, 3500),
    q11_1: String(merged.q11_1 || '').slice(0, 32),
    q11_2: String(merged.q11_2 || '').slice(0, 3500),
    q12_topic: (['A', 'B'].includes(merged.q12_topic) ? merged.q12_topic : '') as '' | 'A' | 'B',
    q12_text: String(merged.q12_text || '').slice(0, 6000),
  };
}

export async function loadStudentProfile(uid: string): Promise<StudentProfileInput | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      fullName: String(data.fullName || ''),
      className: sanitizeClass(String(data.className || '7-А')),
      adaptedMode: Boolean(data.adaptedMode),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudentProfile(uid: string, profile: StudentProfileInput): Promise<void> {
  const path = `users/${uid}`;
  const fullName = profile.fullName.trim().slice(0, 140);
  if (fullName.length < 2) {
    throw new Error('ПІБ має містити щонайменше 2 символи.');
  }
  const className = sanitizeClass(profile.className);
  const adaptedMode = Boolean(profile.adaptedMode);

  try {
    const ref = doc(db, 'users', uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        fullName,
        className,
        adaptedMode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        fullName,
        className,
        adaptedMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadOwnSubmission(uid: string): Promise<SubmissionRecord | null> {
  const path = `submissions/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'submissions', uid));
    if (!snap.exists()) return null;
    return snap.data() as SubmissionRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createStudentSubmission(
  submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>,
): Promise<SubmissionRecord> {
  const path = `submissions/${submission.uid}`;
  const sanitizedAnswers = sanitizeAnswersForFirestore(submission.answers);
  const evalRes = evaluateAutoTasks(sanitizedAnswers);
  const zeroRubric = createZeroRubric();
  const autoScore = evalRes.autoScore;
  const finalGrade = convertScoreToGrade(autoScore, evalRes.isCompletelyEmpty);

  const payload = {
    uid: submission.uid,
    fullName: submission.fullName.trim().slice(0, 140),
    className: sanitizeClass(submission.className),
    adaptedMode: Boolean(submission.adaptedMode),
    timerMinutes: 45,
    status: 'submitted' as const,
    schemaVersion: '1.1',
    variantCode: submission.variantCode.slice(0, 24),
    source: 'cloud' as const,
    pledgeAcceptedAt: submission.pledgeAcceptedAt.slice(0, 40),
    startedAt: submission.startedAt.slice(0, 40),
    finishedAt: submission.finishedAt.slice(0, 40),
    durationMin: Math.max(0, Math.min(1440, Math.round(submission.durationMin))),
    answers: sanitizedAnswers,
    autoScore,
    manualScore: 0,
    totalScore: autoScore,
    finalGrade,
    achievementLevel: getAchievementLevel(finalGrade),
    rubric: zeroRubric,
    teacherComment: '',
    integrity: {
      tabSwitches: Math.max(0, Math.min(5000, Math.round(submission.integrity.tabSwitches))),
      awaySeconds: Math.max(0, Math.min(86400, Math.round(submission.integrity.awaySeconds))),
      pasteAttempts: Math.max(0, Math.min(5000, Math.round(submission.integrity.pasteAttempts))),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'submissions', submission.uid), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAllSubmissionsForTeacher(): Promise<SubmissionRecord[]> {
  const path = 'submissions';
  try {
    const q = query(collection(db, 'submissions'), orderBy('finishedAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SubmissionRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function gradeSubmissionAsTeacher(
  sub: SubmissionRecord,
  rubric: RubricScores,
  teacherComment: string,
): Promise<SubmissionRecord> {
  const path = `submissions/${sub.uid}`;
  const cleanRubric: RubricScores = {
    rub10_2: Math.max(0, Math.min(1, Number(rubric.rub10_2 || 0))),
    rub11_2: Math.max(0, Math.min(1, Number(rubric.rub11_2 || 0))),
    rub12_1: Math.max(0, Math.min(0.5, Number(rubric.rub12_1 || 0))),
    rub12_2: Math.max(0, Math.min(1, Number(rubric.rub12_2 || 0))),
    rub12_3: Math.max(0, Math.min(1, Number(rubric.rub12_3 || 0))),
    rub12_4: Math.max(0, Math.min(0.5, Number(rubric.rub12_4 || 0))),
  };
  const manualScore = sumRubric(cleanRubric);
  const totalScore = round2(sub.autoScore + manualScore);
  const evalRes = evaluateAutoTasks(sub.answers);
  const finalGrade = convertScoreToGrade(totalScore, evalRes.isCompletelyEmpty && manualScore === 0);
  const achievementLevel = getAchievementLevel(finalGrade);
  const cleanComment = teacherComment.trim().slice(0, 2000);

  try {
    await updateDoc(doc(db, 'submissions', sub.uid), {
      status: 'graded',
      rubric: cleanRubric,
      manualScore,
      totalScore,
      finalGrade,
      achievementLevel,
      teacherComment: cleanComment,
      updatedAt: serverTimestamp(),
    });
    return {
      ...sub,
      status: 'graded',
      rubric: cleanRubric,
      manualScore,
      totalScore,
      finalGrade,
      achievementLevel,
      teacherComment: cleanComment,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function importSubmissionAsTeacher(
  submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>,
): Promise<{ imported: boolean; skippedExisting: boolean; record: SubmissionRecord }> {
  const path = `submissions/${submission.uid}`;
  try {
    const ref = doc(db, 'submissions', submission.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return {
        imported: false,
        skippedExisting: true,
        record: existing.data() as SubmissionRecord,
      };
    }

    const sanitizedAnswers = sanitizeAnswersForFirestore(submission.answers);
    const evalRes = evaluateAutoTasks(sanitizedAnswers);
    const manualScore = sumRubric(submission.rubric);
    const totalScore = round2(evalRes.autoScore + manualScore);
    const finalGrade = convertScoreToGrade(totalScore, evalRes.isCompletelyEmpty && manualScore === 0);

    const { classroomSync, ...restSubmission } = submission;
    const payload: Record<string, unknown> = {
      ...restSubmission,
      fullName: submission.fullName.trim().slice(0, 140),
      className: sanitizeClass(submission.className),
      timerMinutes: 45,
      source: 'json-import' as const,
      schemaVersion: '1.1',
      answers: sanitizedAnswers,
      autoScore: evalRes.autoScore,
      manualScore,
      totalScore,
      finalGrade,
      achievementLevel: getAchievementLevel(finalGrade),
      teacherComment: String(submission.teacherComment || '').slice(0, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (
      classroomSync &&
      classroomSync.courseId &&
      classroomSync.courseWorkId &&
      classroomSync.studentSubmissionId
    ) {
      payload.classroomSync = sanitizeClassroomSync(classroomSync);
    }

    await setDoc(ref, payload);
    return {
      imported: true,
      skippedExisting: false,
      record: {
        ...(payload as unknown as SubmissionRecord),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSubmissionAsTeacher(uid: string): Promise<void> {
  const path = `submissions/${uid}`;
  try {
    await deleteDoc(doc(db, 'submissions', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeClassroomSync(sync: ClassroomSyncInfo): ClassroomSyncInfo {
  return {
    courseId: String(sync.courseId || '').slice(0, 128),
    courseName: String(sync.courseName || '').slice(0, 200),
    courseWorkId: String(sync.courseWorkId || '').slice(0, 128),
    courseWorkTitle: String(sync.courseWorkTitle || '').slice(0, 200),
    studentSubmissionId: String(sync.studentSubmissionId || '').slice(0, 128),
    classroomUserId: String(sync.classroomUserId || '').slice(0, 128),
    driveFileId: String(sync.driveFileId || '').slice(0, 200),
    driveFileLink: String(sync.driveFileLink || '').slice(0, 600),
    turnedInAt: String(sync.turnedInAt || '').slice(0, 40),
    draftGradeSynced:
      sync.draftGradeSynced === null || sync.draftGradeSynced === undefined
        ? null
        : Math.max(0, Math.min(12, Math.round(Number(sync.draftGradeSynced)))),
    draftGradeSyncedAt: String(sync.draftGradeSyncedAt || '').slice(0, 40),
  };
}

export async function attachStudentClassroomSync(
  uid: string,
  sync: Omit<ClassroomSyncInfo, 'draftGradeSynced' | 'draftGradeSyncedAt'>,
): Promise<ClassroomSyncInfo> {
  const path = `submissions/${uid}`;
  const clean = sanitizeClassroomSync({
    ...sync,
    draftGradeSynced: null,
    draftGradeSyncedAt: '',
  });
  try {
    await updateDoc(doc(db, 'submissions', uid), {
      classroomSync: clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTeacherClassroomSync(
  uid: string,
  sync: ClassroomSyncInfo,
): Promise<ClassroomSyncInfo> {
  const path = `submissions/${uid}`;
  const clean = sanitizeClassroomSync(sync);
  try {
    await updateDoc(doc(db, 'submissions', uid), {
      classroomSync: clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveClassroomAssignmentRecord(
  record: Omit<ClassroomAssignmentRecord, 'createdAt' | 'updatedAt'>,
): Promise<ClassroomAssignmentRecord> {
  const path = `classroomAssignments/${record.courseWorkId}`;
  const payload = {
    courseWorkId: String(record.courseWorkId).slice(0, 128),
    courseId: String(record.courseId).slice(0, 128),
    courseName: String(record.courseName).trim().slice(0, 200),
    courseSection: String(record.courseSection || '').trim().slice(0, 120),
    title: String(record.title).trim().slice(0, 200),
    alternateLink: String(record.alternateLink || '').slice(0, 500),
    launchUrl: String(record.launchUrl || '').slice(0, 600),
    maxPoints: 12,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'classroomAssignments', payload.courseWorkId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listClassroomAssignments(): Promise<ClassroomAssignmentRecord[]> {
  const path = 'classroomAssignments';
  try {
    const q = query(collection(db, 'classroomAssignments'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ClassroomAssignmentRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteClassroomAssignmentRecord(courseWorkId: string): Promise<void> {
  const path = `classroomAssignments/${courseWorkId}`;
  try {
    await deleteDoc(doc(db, 'classroomAssignments', courseWorkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
