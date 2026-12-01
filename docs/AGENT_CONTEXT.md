# Daskuul: Agent Context

This is the single source of truth for the prototype build. If anything else (a screenshot, an old note) conflicts with this file, this file wins and you must tell the user about the conflict.

## 0. Hard rules

- TypeScript strict mode on the web, null-safe Dart in the app. No placeholder code, no TODOs, no pseudo-code. Everything must compile and run.
- No hardcoded colours, fonts or spacing: tokens only (platform/design/tokens.md).
- No Cloud Functions and no server code. All logic runs in the admin web app or the Flutter app.
- All user-facing text lives in one strings file per project (English now, French later).
- Every screen has loading, empty, error and offline states.
- Fictional data only. Never add real student data. Never commit secrets.
- Unit-test the grading engine (section 7) and the security rules (section 6) before building screens that depend on them.
- Do not add features outside the demo script (section 10).
- If two requirements conflict, stop and ask instead of guessing.

## 1. Product in five lines

- Daskuul is a multi-school platform for attendance, assessment marks and report cards, nursery to high school, Anglophone Cameroon first.
- Surfaces: a React web dashboard (School Admin, Platform Admin) and one Flutter app (Teacher, Parent, Student).
- Backend: Firebase free plan (Authentication, Firestore, Hosting). Real-time updates and offline cache are required.
- Trust: marks lock on submit, every change is audited, report cards are visible to parents only after the admin publishes.
- This is a prototype to show schools. The speed and reliability of the demo matter more than completeness. Firebase is for the prototype only; production will likely move to Postgres (Supabase), so keep the grading engine independent of Firebase.

## 2. Stack and repository layout

```text
daskuul/                      root, one git repo
  AGENTS.md                   agent rules (copies: CLAUDE.md, GEMINI.md, .github/copilot-instructions.md)
  platform/                   everything shared
    docs/                     this file, BUILD_PROMPTS.md, optional SPEC.md
    design/                   tokens.md, SCREENS.md, mobile/, web/, export/
    firebase/                 firebase.json, firestore.rules, firestore.indexes.json,
                              emulator config, rules-tests/, seed/ (seed script)
  daskuul-app/                Flutter, Android only, package daskuul_app, applicationId com.daskuul.app
  admin/                      React + TypeScript + Vite + Tailwind + React Router
    src/engine                grading engine: pure functions, Vitest tests
    src/csv                   PapaParse import and export
    src/pdf                   report card PDF (react-pdf)
    src/strings               all text
```

- Flutter packages: firebase_core, firebase_auth, cloud_firestore (offline persistence on), google_sign_in, go_router, Riverpod.
- Web: Firebase JS SDK, React Router, PapaParse, react-pdf, Vitest.
- Fonts (Plus Jakarta Sans, Inter) are bundled as local assets in both projects. No Google Fonts CDN at runtime.
- Run the Firebase CLI and the emulators from platform/firebase.

## 3. Design tokens

See platform/design/tokens.md. Create one tokens source and derive the Flutter theme and the Tailwind config from it. Light theme is the default; dark follows the system setting and can be switched in settings. The wordmark is the text 'Daskuul'.

## 4. Glossary

- **Section:** Nursery, Primary, Secondary or High School. Each has a teaching model: classTeacher (one teacher per class, all subjects, daily attendance) or subjectTeacher (a teacher per subject per class, attendance per lesson).
- **Level:** Form 4, Class 5, Lower Sixth. **Class:** one group at a level, for example Form 4A.
- **Class-subject:** a subject taught in a class by exactly one teacher, with a coefficient.
- **Year, term, sequence:** an academic year has 3 terms; each term has sequences defined by the admin.
- **Record vs account:** students and teachers exist as records; an account can be linked or merged later.
- **Membership:** a user's role in one school. A student belongs to one school. Parents and teachers can have memberships in several schools.

## 5. Data model (Firestore)

```text
users/{uid}                  displayName, email, platformAdmin (bool, never client-writable)
schools/{schoolId}           name, status (pending|active|suspended), createdAt,
                             sections [{type, teachingModel}],
                             settings {attendanceMode (off|optional|required), markVisibility (onSubmit|onPublish),
                                       showRank (bool), countedTypes [test, exam]}
  members/{uid}              uid, role (schoolAdmin|teacher|parent|student), teacherId?, studentId?,
                             children [studentId] (parents), status
  years/{yearId}             label, startDate, endDate, status (active|archived),
                             terms [{id, order, startDate, endDate}],
                             sequences [{id, termId, order, startDate, endDate, markDeadline, publishDate}]
  levels/{id}                sectionType, name, order
  classes/{id}               levelId, name, classTeacherId?
  subjects/{id}              name, parentSubjectId? (set for components)
  classSubjects/{id}         classId, subjectId, teacherId, coefficient (default 1), yearId
  students/{id}              firstName, lastName, dob, gender, matricule?, classId,
                             status (active|inactive|transferred), accountUid?
  teachers/{id}              firstName, lastName, email?, phone?, accountUid?, status
  guardianLinks/{id}         studentId, parentUid, relationship, status (active|revoked), createdBy
  linkCodes/{code}           studentId, expiresAt, usedBy?, revoked (bool)
  attendanceSessions/{id}    classId, subjectId?, date, startedBy, topic?, status (open|submitted)
    records/{studentId}      status (present|absent|late|excused)
  assessments/{id}           classSubjectId, sequenceId, type (quiz|test|exam), title, date,
                             status (draft|submitted|unlocked)
    marks/{studentId}        score (0 to 20 or null), absent (bool), enteredBy (uid),
                             teacherOfRecord (teacherId), source (teacher|admin), reason?
  reportCards/{id}           studentId, period {type (sequence|term|annual), id}, version,
                             status (draft|published|superseded), snapshot {frozen}, publishedAt, publishedBy
  auditLog/{id}              actorUid, actorRole, action, entityPath, before, after, reason?, createdAt
```

A user's schools are discovered with a collection group query on `members` where `uid` equals the signed-in uid. The app shows a school switcher when there is more than one. Marks distinguish zero from absent. A report card never recomputes after publishing.

## 6. Security rules requirements

Helpers: `member(schoolId)` reads `schools/{schoolId}/members/{auth.uid}`; `isAdmin`, `isTeacher`, `isParent`. Platform admin is read from `users/{uid}.platformAdmin`.

Write tests with the Firebase emulator and `@firebase/rules-unit-testing` in platform/firebase/rules-tests. All must pass:

1. A parent can read students, marks, attendance and report cards only for ids in their own `children` list.
2. A teacher can write marks only for assessments whose class-subject has their teacherId, and only while the assessment is draft or unlocked.
3. Nobody except a school admin can write marks after submit. Admin entry on behalf requires `source: admin`, a non-empty `reason` and an assessment that is not submitted (the admin unlocks first, which is audited).
4. `auditLog` allows create only, with `actorUid` equal to the signed-in uid. No update, no delete.
5. Every read and write requires membership in that school. No cross-school access.
6. Parents read a report card only when its status is published. Teachers cannot read report cards.
7. Link code redemption (the hardest rule): a single batch that marks the code used, creates the guardianLink and adds the student to the parent's `children`. Rules allow it only when the code exists and is not used, not revoked and not expired. Test replay and expired codes.
8. A school with status pending or suspended blocks all writes except by the platform admin.

## 7. Grading engine (admin/src/engine)

Pure functions, no Firebase imports, full precision internally. Use integer arithmetic or a decimal library, never raw float rounding.

- `subjectMark(assessments)`: average of counted-type scores in the sequence (types in `settings.countedTypes`); absent and null are skipped; no scores returns null.
- Composite subject: a parent subject mark is the equal-weight average of its components that have a mark.
- `studentAverage(subjects)`: sum of (mark x coefficient) divided by the sum of coefficients of subjects that have a mark; null if none.
- `termAverage` and `annualAverage`: mean of the non-null sequence or term averages.
- `rank(averages)`: standard competition ranking on averages rounded to 2 decimals; ties share a rank and the next rank skips (1, 1, 3); null averages are not ranked.
- `remark(avg)`: below 10 Fail; 10 to 11.99 Fair; 12 to 13.99 Good; 14 to 15.99 Very Good; 16 and above Excellent.
- Display rounding: 2 decimals, half up.

Test cases (counted types are test and exam; coefficients: Maths 3, English 2, Physics 2):

```text
Student A: Maths test 14, exam 16 | English test 12 | Physics test 10, exam 8
  subject marks 15, 12, 9 -> weighted 45 + 24 + 18 = 87 -> 87/7 = 12.43, Good
Student B: Maths test 18, exam 14 | English test 10 | Physics test ABS, exam 14
  subject marks 16, 10, 14 -> 48 + 20 + 28 = 96 -> 96/7 = 13.71, Good
Student C: Maths test 8, exam 6 | English test 9 | Physics test 11, exam 9
  subject marks 7, 9, 10 -> 21 + 18 + 20 = 59 -> 59/7 = 8.43, Fail
Ranks: B = 1, A = 2, C = 3. Class average of the three = 11.52
Tie: averages 14.00, 14.00, 12.00 -> ranks 1, 1, 3
Missing subject: Maths 12 (coef 3), English no marks, Physics 10 (coef 2) -> 56/5 = 11.20
Composite: Chemistry components 12 and 16 -> 14; with coefficient 2 -> weighted 28
Term: sequence averages 12.4286 and 14.0000 -> term average 13.21
No marks at all: average null, shown as a dash, not ranked
Rounding: 12.345 -> 12.35; remark boundaries at 9.99, 10.00, 11.99, 12.00, 13.99, 14.00, 15.99, 16.00
```

## 8. Screens and behaviour

Screenshots in platform/design/ show the intended look. Behaviour below is the requirement.

### School Admin (admin)
- **Setup wizard, six steps:** (1) school info, sections and teaching model per section; (2) academic year with terms and sequences, dates, mark deadlines, publish dates; (3) levels and classes; (4) subjects and coefficients per class (with optional components); (5) import students and teachers by CSV; (6) assign teachers to class-subjects (a grid) and class teachers to classes.
- **Dashboard (live):** attendance sessions submitted today per class; a class x subject matrix of marks status (Not started, Draft, Submitted, Overdue against the sequence deadline); pending parent link requests.
- **Users:** students, teachers, guardian links; generate link codes per student and export them as CSV; link or merge an account with a record; archive a student.
- **Marks:** list assessments by status; open one to view marks; unlock with a reason; enter marks on behalf of a teacher (reason required, flagged as admin-entered).
- **Report cards:** choose class and period, generate with the engine, preview the table (subject marks, average, rank, remark), add comments, approve and publish (writes a frozen snapshot with a version number and an audit entry), download PDF for one student or the whole class.
- **Attendance:** live view by class and date; edit with a reason (audited).
- **Settings:** attendance mode, mark visibility, show rank, counted assessment types, theme.
- **Audit log:** read-only list with filters.
- **CSV:** every import follows download template, upload, preview with row errors, confirm, result report. Duplicates by matricule, otherwise name + date of birth + class. Chunk writes under the Firestore batch limit. Exports are UTF-8 with a byte-order mark.
- **Platform Admin:** schools list with approve and suspend, plus counts. Acceptable fallback: approve in the Firebase console.

### Teacher (daskuul-app)
- **Home:** school switcher, my classes and subjects, today's tasks.
- **Attendance:** classTeacher model: one tap starts today's session; subjectTeacher model: pick class and subject, date and time are automatic. Everyone starts Present; tap to change to Absent, Late or Excused; optional one-line topic; Submit. Editing later is allowed and audited.
- **Assessments:** create (type, title, date, sequence defaults to current), then the marks grid: one row per student, large numerals, ABS toggle, accepts 0 to 20 with up to 2 decimals, rejects larger values, progress count, saves locally as a draft, Submit with a confirmation that it locks the marks.
- A sync badge is always visible: Saved, Syncing or Offline. Submit while offline shows 'Will sync'.

### Parent and Student (daskuul-app)
- Sign in, then onboarding: enter a link code (or search school and child, which creates a request for the admin).
- School switcher when the user has more than one membership.
- Children list; child home with latest marks and attendance summary; marks per subject update live when the teacher submits; attendance history; report card visible only after publishing (otherwise a 'Not published yet' state).
- Students see the same screens, read-only.

## 9. Seed data (fictional)

Two demo schools, academic year 2026/2027 with 3 terms and 2 sequences each. Sequence 1 of Term 1 has all marks entered and report cards generated but not published, so publishing can be shown live. Sequence 2 is empty so marks can be entered live. The seed script lives in platform/firebase/seed.

- **Demo Secondary School, Bamenda** (subjectTeacher): Form 4A, Form 4B, Form 5A; 12 students each; subjects Maths (3), English (3), Physics (2), Chemistry (2, with components), Biology (2), History (2), French (2); 8 teachers; Maths taught by one teacher in 4A and 4B and by another in 5A.
- **Demo Primary School, Bamenda** (classTeacher): Class 5A and Class 5B; 15 pupils each; subjects English, Maths, Science, Social Studies, French; one class teacher each, with a specialist French teacher assigned as an override in 5B.
- Demo accounts with one-tap 'Try as' buttons (prototype only): school admin, three teachers, two parents (one with children in both schools, to show the switcher), one student. Passwords live in a git-ignored file (platform/firebase/seed/passwords.*), never in the repo.
- Each student has an unused link code. Two students have two guardians.

## 10. Demo script and definition of done

1. A school registers and the platform admin approves it.
2. The admin sets up the year (terms, sequences), levels, classes and subjects with coefficients.
3. The admin imports students and teachers from CSV and assigns teachers.
4. A teacher starts an attendance session on a phone and submits it; the admin dashboard updates live.
5. The teacher creates a test, enters marks and submits (locked).
6. A parent links a child with a code and sees the mark appear live.
7. The admin enters marks on behalf of a teacher with a reason.
8. The admin generates and publishes report cards; the parent sees the card only now.
9. The admin exports results and attendance as CSV and downloads a report card PDF.

Done means:
- All nine steps pass on a real Android phone and a laptop.
- Airplane-mode test: attendance and marks entered offline sync when back online.
- Rules tests and engine tests pass.
- CSV exports open correctly in Excel with accents.
- The APK installs from a shared link.
- A 3-minute backup demo video is recorded.
