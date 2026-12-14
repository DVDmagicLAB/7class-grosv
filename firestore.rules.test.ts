import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('Dirty Dozen Static Rule Audit: default deny, verified admin, PII isolation & schema guards', () => {
  // 1. Global default deny catch-all
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);

  // 2. Email spoofing prevention: requires email_verified == true
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /request\.auth\.token\.email\.lower\(\) == 'dvdaydenko@gmail\.com'/);

  // 3. Path variable hardening
  assert.match(rulesSource, /function isValidId\(id\)/);
  assert.match(rulesSource, /isValidId\(uid\)/);

  // 4. Shadow-field protection (.hasAll + .hasOnly) on all entities
  assert.match(rulesSource, /isValidStudentProfile\(incoming\(\), uid\)/);
  assert.match(rulesSource, /isValidSubmission\(incoming\(\), uid\)/);
  assert.match(rulesSource, /affectedKeys\(\)\.hasOnly\(/);

  // 5. Total array guarding on q10_1
  assert.match(rulesSource, /ans\.q10_1 is list && ans\.q10_1\.size\(\) <= 4 && ans\.q10_1\.hasOnly\(\['1', '2', '3', '4'\]\)/);

  // 6. Strict server timestamps & immutability
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);

  // 7. Student cannot update or delete submissions (admin-only)
  assert.match(rulesSource, /allow delete: if isValidId\(uid\) && isAdmin\(\);/);

  // 8. PII isolation: users/{uid} list is admin-only
  assert.match(rulesSource, /match \/users\/\{uid\}[\s\S]*allow list: if isAdmin\(\);/);

  // 9. Rubric sum integrity on teacher grading update
  assert.match(rulesSource, /rubricSum\(incoming\(\)\.rubric\)/);

  // 10. ClassroomAssignment & classroomSync hardening
  assert.match(rulesSource, /function isValidClassroomSync\(cs\)/);
  assert.match(rulesSource, /function isValidClassroomAssignment\(data, pathWorkId\)/);
  assert.match(rulesSource, /match \/classroomAssignments\/\{courseWorkId\}[\s\S]*request\.query\.limit <= 50/);
  assert.match(rulesSource, /incoming\(\)\.classroomSync\.draftGradeSynced == null/);
});
