# Security Specification — Громадянський компас · 7 клас

## 1. Data Invariants
1. **Global Default Deny:** Any unmatched collection path is strictly denied for all reads and writes.
2. **PII Isolation (`users/{uid}`):** Only the authenticated owner (`request.auth.uid == uid`) or verified teacher admin can read or write a profile; `list` on `users` is restricted strictly to admin.
3. **One-Time Student Submission (`submissions/{uid}`):** A verified student can create `submissions/{uid}` strictly once where `uid == request.auth.uid`, `status == 'submitted'`, `source == 'cloud'`, `manualScore == 0`, all rubric sub-scores are `0`, `teacherComment == ''`, `timerMinutes == 45`, and `createdAt == request.time && updatedAt == request.time`.
4. **Student Immutability:** Students can NEVER update or delete `submissions/{uid}` after submission.
5. **Verified Admin RBAC:** Only an authenticated user with `request.auth.token.email_verified == true` and `email.lower() == 'dvdaydenko@gmail.com'` can list all submissions, import JSON copies (`source == 'json-import'`), grade via rubric (`update` with strict `affectedKeys().hasOnly(...)` and mathematical total integrity), or reset an attempt (`delete`).
6. **Path & Payload Hardening:** Every document ID is checked by `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\\-]+$`); every string field has an explicit `.size()` ceiling; `q10_1` array is bounded (`<= 4` items, allowlisted values `['1','2','3','4']`); shadow keys are rejected by `.hasAll(...) && .hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read** of `/submissions/student_1`.
2. **Cross-student PII peek:** `student_A` attempts `get` on `/users/student_B`.
3. **Cross-student submission list:** `student_A` attempts `list` on `/submissions`.
4. **Shadow key injection on profile create:** `student_A` sends `{ ..., isAdmin: true }` to `/users/student_A`.
5. **Identity spoofing on submission create:** `student_A` creates `/submissions/student_A` with `uid: 'student_B'`.
6. **Self-grading bypass on create:** `student_A` creates `/submissions/student_A` with `status: 'graded'`, `manualScore: 5`, `finalGrade: 12`.
7. **Post-submission tampering:** `student_A` tries `update` on `/submissions/student_A` to alter `answers` or `autoScore`.
8. **Post-submission deletion:** `student_A` tries `delete` on `/submissions/student_A` to retry the exam.
9. **Spoofed unverified admin email:** user with `email: 'dvdaydenko@gmail.com'`, `email_verified: false` tries `list` on `/submissions`.
10. **Invalid class / oversized string DoS:** `student_A` sends `className: '11-Z'` or `fullName` of 500 characters or `q12_text` of 20000 characters.
11. **Array poisoning on `q10_1`:** `student_A` sends `answers.q10_1: ['1','2','3','4','5']` or non-allowlisted strings `['hack']`.
12. **Client-forged server timestamp:** `student_A` sends `createdAt` not equal to `request.time`.
