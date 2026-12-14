/**
 * Client-side Google Classroom API & Google Drive API integration service.
 * Uses the in-memory OAuth access token obtained from Firebase GoogleAuthProvider.
 */

const CLASSROOM_BASE = 'https://classroom.googleapis.com/v1';
const DRIVE_FILES_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export class ClassroomApiError extends Error {
  readonly status: number;
  readonly isAuthExpired: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ClassroomApiError';
    this.status = status;
    this.isAuthExpired = status === 401;
  }
}

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  alternateLink?: string;
  courseState?: string;
}

export interface ClassroomPublishedWork {
  courseWorkId: string;
  courseId: string;
  title: string;
  alternateLink: string;
  launchUrl: string;
  maxPoints: number;
}

export interface ClassroomDriveAttachment {
  id: string;
  title: string;
  alternateLink: string;
}

export interface ClassroomStudentSubmissionSummary {
  submissionId: string;
  classroomUserId: string;
  fullName: string;
  email: string;
  state: string;
  draftGrade: number | null;
  assignedGrade: number | null;
  alternateLink: string;
  driveAttachments: ClassroomDriveAttachment[];
}

export interface TurnInProtocolResult {
  studentSubmissionId: string;
  classroomUserId: string;
  driveFileId: string;
  driveFileLink: string;
  turnedInAt: string;
}

function buildFriendlyApiError(status: number, rawMessage: string): ClassroomApiError {
  const lower = rawMessage.toLowerCase();
  if (status === 401) {
    return new ClassroomApiError(
      'Сесія доступу до Google Classroom завершилася. Натисніть «Підключити Google Classroom», щоб оновити доступ.',
      401,
    );
  }
  if (status === 403) {
    if (lower.includes('developer') || lower.includes('associated')) {
      return new ClassroomApiError(
        'Це завдання у Google Classroom було створено не через цей застосунок. Опублікуйте завдання з Панелі вчителя, щоб увімкнути синхронізацію.',
        403,
      );
    }
    return new ClassroomApiError(
      'Недостатньо прав для виконання дії в Google Classroom або Google Drive. Перепідключіть обліковий запис Google і надайте всі запитані дозволи.',
      403,
    );
  }
  if (status === 404) {
    return new ClassroomApiError(
      'Курс, завдання або роботу учня не знайдено в Google Classroom. Перевірте, чи учень приєднаний до цього курсу.',
      404,
    );
  }
  return new ClassroomApiError(
    `Помилка Google Classroom / Drive (${status}): ${rawMessage || 'спробуйте ще раз.'}`,
    status,
  );
}

async function googleJsonFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let rawMsg = '';
    try {
      const errBody = await res.json();
      rawMsg = errBody?.error?.message || JSON.stringify(errBody);
    } catch {
      rawMsg = await res.text().catch(() => '');
    }
    throw buildFriendlyApiError(res.status, rawMsg);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

export async function listTeacherCourses(accessToken: string): Promise<ClassroomCourse[]> {
  const data = await googleJsonFetch<{ courses?: ClassroomCourse[] }>(
    `${CLASSROOM_BASE}/courses?teacherId=me&courseStates=ACTIVE&pageSize=30`,
    accessToken,
  );
  return data.courses || [];
}

export async function listStudentCourses(accessToken: string): Promise<ClassroomCourse[]> {
  const data = await googleJsonFetch<{ courses?: ClassroomCourse[] }>(
    `${CLASSROOM_BASE}/courses?studentId=me&courseStates=ACTIVE&pageSize=30`,
    accessToken,
  );
  return data.courses || [];
}

export async function publishDiagnosticAssignment(
  accessToken: string,
  params: {
    courseId: string;
    title: string;
    description: string;
    dueDateIso?: string; // YYYY-MM-DD
    appBaseUrl: string;
  },
): Promise<ClassroomPublishedWork> {
  const cleanBase = params.appBaseUrl.split('?')[0].split('#')[0];
  const initialLaunchUrl = `${cleanBase}?courseId=${encodeURIComponent(params.courseId)}`;

  const body: Record<string, unknown> = {
    title: params.title.trim(),
    description: params.description.trim(),
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED',
    maxPoints: 12,
    materials: [
      {
        link: {
          url: initialLaunchUrl,
          title: 'Громадянський компас · 7 клас (діагностична робота)',
        },
      },
    ],
  };

  if (params.dueDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.dueDateIso)) {
    const [y, m, d] = params.dueDateIso.split('-').map(Number);
    body.dueDate = { year: y, month: m, day: d };
    body.dueTime = { hours: 23, minutes: 59 };
  }

  const created = await googleJsonFetch<{
    id: string;
    title: string;
    alternateLink?: string;
    maxPoints?: number;
  }>(`${CLASSROOM_BASE}/courses/${encodeURIComponent(params.courseId)}/courseWork`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const exactLaunchUrl = `${cleanBase}?courseId=${encodeURIComponent(params.courseId)}&workId=${encodeURIComponent(created.id)}`;

  // Enrich description with the direct deep link containing both courseId and workId
  const enrichedDescription = `${params.description.trim()}\n\nПряме посилання для виконання роботи:\n${exactLaunchUrl}`;
  try {
    await googleJsonFetch(
      `${CLASSROOM_BASE}/courses/${encodeURIComponent(params.courseId)}/courseWork/${encodeURIComponent(created.id)}?updateMask=description`,
      accessToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: enrichedDescription }),
      },
    );
  } catch {
    // Non-fatal: the attached link with courseId already resolves the assignment cleanly
  }

  return {
    courseWorkId: created.id,
    courseId: params.courseId,
    title: created.title || params.title.trim(),
    alternateLink: created.alternateLink || '',
    launchUrl: exactLaunchUrl,
    maxPoints: 12,
  };
}

export async function uploadJsonProtocolToDrive(
  accessToken: string,
  filename: string,
  jsonText: string,
): Promise<{ id: string; webViewLink: string }> {
  const boundary = `civic7_boundary_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const metadata = JSON.stringify({
    name: filename,
    mimeType: 'application/json',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonText,
    `--${boundary}--`,
  ].join('\r\n');

  const uploaded = await googleJsonFetch<{ id: string; webViewLink?: string }>(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );

  return {
    id: uploaded.id,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

export async function turnInStudentProtocol(
  accessToken: string,
  params: {
    courseId: string;
    courseWorkId: string;
    filename: string;
    jsonText: string;
  },
): Promise<TurnInProtocolResult> {
  const courseIdEnc = encodeURIComponent(params.courseId);
  const workIdEnc = encodeURIComponent(params.courseWorkId);

  // 1. Locate student's StudentSubmission first (fail fast if student is not enrolled)
  const listRes = await googleJsonFetch<{
    studentSubmissions?: Array<{
      id: string;
      userId: string;
      state: string;
    }>;
  }>(
    `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions?userId=me`,
    accessToken,
  );

  const sub = listRes.studentSubmissions?.[0];
  if (!sub) {
    throw new ClassroomApiError(
      'У цьому курсі Google Classroom не знайдено вашого завдання. Переконайтеся, що ви увійшли під тим самим обліковим записом Google, що й у Classroom.',
      404,
    );
  }

  const subIdEnc = encodeURIComponent(sub.id);

  // If already turned in earlier, reclaim before attaching updated file
  if (sub.state === 'TURNED_IN') {
    await googleJsonFetch(
      `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions/${subIdEnc}:reclaim`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      },
    );
  }

  // 2. Upload JSON protocol to the student's Google Drive (drive.file)
  const driveFile = await uploadJsonProtocolToDrive(accessToken, params.filename, params.jsonText);

  // 3. Attach the Drive file to the student's Classroom submission
  await googleJsonFetch(
    `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions/${subIdEnc}:modifyAttachments`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addAttachments: [{ driveFile: { id: driveFile.id } }],
      }),
    },
  );

  // 4. Turn in the assignment in Google Classroom
  await googleJsonFetch(
    `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions/${subIdEnc}:turnIn`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    },
  );

  return {
    studentSubmissionId: sub.id,
    classroomUserId: sub.userId || '',
    driveFileId: driveFile.id,
    driveFileLink: driveFile.webViewLink,
    turnedInAt: new Date().toISOString(),
  };
}

export async function listCourseRosterAndSubmissions(
  accessToken: string,
  courseId: string,
  courseWorkId: string,
): Promise<ClassroomStudentSubmissionSummary[]> {
  const courseIdEnc = encodeURIComponent(courseId);
  const workIdEnc = encodeURIComponent(courseWorkId);

  const [studentsRes, submissionsRes] = await Promise.all([
    googleJsonFetch<{
      students?: Array<{
        userId: string;
        profile?: {
          name?: { fullName?: string };
          emailAddress?: string;
        };
      }>;
    }>(`${CLASSROOM_BASE}/courses/${courseIdEnc}/students?pageSize=100`, accessToken),
    googleJsonFetch<{
      studentSubmissions?: Array<{
        id: string;
        userId: string;
        state: string;
        draftGrade?: number;
        assignedGrade?: number;
        alternateLink?: string;
        assignmentSubmission?: {
          attachments?: Array<{
            driveFile?: {
              id?: string;
              title?: string;
              alternateLink?: string;
            };
          }>;
        };
      }>;
    }>(
      `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions?pageSize=100`,
      accessToken,
    ),
  ]);

  const studentById = new Map<string, { fullName: string; email: string }>();
  for (const s of studentsRes.students || []) {
    studentById.set(s.userId, {
      fullName: s.profile?.name?.fullName || 'Учень Classroom',
      email: s.profile?.emailAddress || '',
    });
  }

  return (submissionsRes.studentSubmissions || []).map((sub) => {
    const profile = studentById.get(sub.userId);
    const driveAttachments: ClassroomDriveAttachment[] = [];
    for (const att of sub.assignmentSubmission?.attachments || []) {
      if (att.driveFile?.id) {
        driveAttachments.push({
          id: att.driveFile.id,
          title: att.driveFile.title || 'attachment.json',
          alternateLink:
            att.driveFile.alternateLink ||
            `https://drive.google.com/file/d/${att.driveFile.id}/view`,
        });
      }
    }
    return {
      submissionId: sub.id,
      classroomUserId: sub.userId,
      fullName: profile?.fullName || `Учень (${sub.userId.slice(0, 8)})`,
      email: profile?.email || '',
      state: sub.state,
      draftGrade: typeof sub.draftGrade === 'number' ? sub.draftGrade : null,
      assignedGrade: typeof sub.assignedGrade === 'number' ? sub.assignedGrade : null,
      alternateLink: sub.alternateLink || '',
      driveAttachments,
    };
  });
}

export async function downloadDriveFileText(
  accessToken: string,
  fileId: string,
): Promise<string> {
  const res = await fetch(
    `${DRIVE_FILES_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    let rawMsg = '';
    try {
      const body = await res.json();
      rawMsg = body?.error?.message || JSON.stringify(body);
    } catch {
      rawMsg = await res.text().catch(() => '');
    }
    throw buildFriendlyApiError(res.status, rawMsg);
  }
  return res.text();
}

export async function pushDraftGradeToClassroom(
  accessToken: string,
  params: {
    courseId: string;
    courseWorkId: string;
    submissionId: string;
    draftGrade: number;
  },
): Promise<{ draftGrade: number; syncedAt: string }> {
  const cleanGrade = Math.max(0, Math.min(12, Math.round(params.draftGrade)));
  const courseIdEnc = encodeURIComponent(params.courseId);
  const workIdEnc = encodeURIComponent(params.courseWorkId);
  const subIdEnc = encodeURIComponent(params.submissionId);

  await googleJsonFetch(
    `${CLASSROOM_BASE}/courses/${courseIdEnc}/courseWork/${workIdEnc}/studentSubmissions/${subIdEnc}?updateMask=draftGrade`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draftGrade: cleanGrade }),
    },
  );

  return {
    draftGrade: cleanGrade,
    syncedAt: new Date().toISOString(),
  };
}
