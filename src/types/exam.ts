export type ClassName = '7-А' | '7-Б' | '7-В' | '7-Г' | '7-Д';

export type ThemeMode = 'light' | 'dark';
export type SheetFontScale = 'sm' | 'md' | 'lg';
export type TopTab = 'student' | 'teacher';
export type StudentStep = 'profile' | 'theory' | 'pledge' | 'exam' | 'result';

export type CompetencyGroup = 'ГР1' | 'ГР2' | 'ГР3';

export interface StudentProfileInput {
  fullName: string;
  className: ClassName;
  adaptedMode: boolean;
}

export interface ExamAnswers {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  q5: string;
  q6: string;
  q7_1: string;
  q7_2: string;
  q7_3: string;
  q7_4: string;
  q8_1: string;
  q8_2: string;
  q8_3: string;
  q8_4: string;
  q9_1: string;
  q9_2: string;
  q9_3: string;
  q9_4: string;
  q10_1: string[];
  q10_2: string;
  q11_1: string;
  q11_2: string;
  q12_topic: '' | 'A' | 'B';
  q12_text: string;
}

export interface RubricScores {
  rub10_2: number;
  rub11_2: number;
  rub12_1: number;
  rub12_2: number;
  rub12_3: number;
  rub12_4: number;
}

export interface IntegrityMetrics {
  tabSwitches: number;
  awaySeconds: number;
  pasteAttempts: number;
}

export interface AutoDetailItem {
  id: string;
  taskLabel: string;
  paragraph: string;
  groups: CompetencyGroup[];
  givenDisplay: string;
  expectedDisplay: string;
  points: number;
  maxPoints: number;
}

export interface ParagraphDiagnostic {
  paragraph: string;
  title: string;
  earned: number;
  possible: number;
  percent: number;
}

export interface GroupDiagnostic {
  group: CompetencyGroup;
  label: string;
  earned: number;
  possible: number;
  percent: number;
}

export interface AutoEvaluationResult {
  autoScore: number;
  maxAutoScore: number;
  details: AutoDetailItem[];
  answeredTaskCount: number;
  isCompletelyEmpty: boolean;
  missingTasks: string[];
}

export interface ClassroomSyncInfo {
  courseId: string;
  courseName: string;
  courseWorkId: string;
  courseWorkTitle: string;
  studentSubmissionId: string;
  classroomUserId: string;
  driveFileId: string;
  driveFileLink: string;
  turnedInAt: string;
  draftGradeSynced: number | null;
  draftGradeSyncedAt: string;
}

export interface ClassroomAssignmentRecord {
  courseWorkId: string;
  courseId: string;
  courseName: string;
  courseSection: string;
  title: string;
  alternateLink: string;
  launchUrl: string;
  maxPoints: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubmissionRecord {
  uid: string;
  fullName: string;
  className: ClassName;
  adaptedMode: boolean;
  timerMinutes: number;
  status: 'submitted' | 'graded';
  schemaVersion: string;
  variantCode: string;
  source: 'cloud' | 'json-import';
  pledgeAcceptedAt: string;
  startedAt: string;
  finishedAt: string;
  durationMin: number;
  answers: ExamAnswers;
  autoScore: number;
  manualScore: number;
  totalScore: number;
  finalGrade: number;
  achievementLevel: string;
  rubric: RubricScores;
  teacherComment: string;
  integrity: IntegrityMetrics;
  classroomSync?: ClassroomSyncInfo;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamDraftState {
  schemaVersion: string;
  ownerKey: string;
  profile: StudentProfileInput;
  autonomousMode: boolean;
  variantCode: string;
  pledgeAcceptedAt: string | null;
  startedAt: string | null;
  remainingSec: number;
  answers: ExamAnswers;
  integrity: IntegrityMetrics;
  step: StudentStep;
}

export interface JsonBackupPayload {
  schemaVersion: '1.1';
  app: 'civic7_sem1_compass';
  exportedAt: string;
  submission: Omit<SubmissionRecord, 'createdAt' | 'updatedAt'>;
  checksum: string;
}
