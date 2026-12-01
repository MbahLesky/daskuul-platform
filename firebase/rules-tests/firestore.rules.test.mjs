import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rulesPath = path.resolve(__dirname, '..', 'firestore.rules');

const PROJECT_ID = 'demo-daskuul-rules-tests';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const SCHOOL_PENDING = 'school-pending';
const SCHOOL_SUSPENDED = 'school-suspended';

const UID_PLATFORM_ADMIN = 'uid-platform-admin';
const UID_ADMIN_A = 'uid-admin-a';
const UID_TEACHER_1 = 'uid-teacher-1';
const UID_TEACHER_2 = 'uid-teacher-2';
const UID_PARENT_1 = 'uid-parent-1';
const UID_PARENT_NEW = 'uid-parent-new';
const UID_STUDENT_1 = 'uid-student-1';
const UID_ADMIN_B = 'uid-admin-b';
const UID_ADMIN_PENDING = 'uid-admin-pending';
const UID_ADMIN_SUSPENDED = 'uid-admin-suspended';
const UID_FOUNDER = 'uid-founder';

const TEACHER_1_ID = 'teacher-1';
const TEACHER_2_ID = 'teacher-2';
const STUDENT_1_ID = 'student-1';
const STUDENT_2_ID = 'student-2';
const STUDENT_3_ID = 'student-3';

let testEnv;

function tsOffset(msFromNow) {
  return Timestamp.fromDate(new Date(Date.now() + msFromNow));
}

function makeSnapshot(studentName) {
  return {
    schoolName: 'Demo Secondary School, Bamenda',
    academicYearLabel: '2026/2027',
    studentName,
    className: 'Form 4A',
    periodLabel: 'Term 1, Sequence 1',
    subjects: [
      {
        subjectId: 'maths',
        subjectName: 'Mathematics',
        mark: 15,
        coefficient: 3,
        weighted: 45,
        remark: 'Very Good',
      },
    ],
    average: 12.43,
    classAverage: 11.52,
    rank: 2,
    classSize: 12,
    showRank: true,
    remark: 'Good',
  };
}

async function seedBaseData() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();

    // Users
    await setDoc(doc(db, 'users', UID_PLATFORM_ADMIN), {
      displayName: 'Platform Admin',
      email: 'platform@daskuul.test',
      platformAdmin: true,
    });
    await setDoc(doc(db, 'users', UID_ADMIN_A), {
      displayName: 'School A Admin',
      email: 'admin.a@daskuul.test',
      platformAdmin: false,
    });

    // Active School A
    await setDoc(doc(db, 'schools', SCHOOL_A), {
      name: 'Demo Secondary School, Bamenda',
      status: 'active',
      createdAt: now,
      sections: [{ type: 'secondary', teachingModel: 'subjectTeacher' }],
      settings: {
        attendanceMode: 'required',
        markVisibility: 'onSubmit',
        showRank: true,
        countedTypes: ['test', 'exam'],
      },
    });

    // Active School B
    await setDoc(doc(db, 'schools', SCHOOL_B), {
      name: 'Demo Primary School, Bamenda',
      status: 'active',
      createdAt: now,
      sections: [{ type: 'primary', teachingModel: 'classTeacher' }],
      settings: {
        attendanceMode: 'optional',
        markVisibility: 'onSubmit',
        showRank: true,
        countedTypes: ['test', 'exam'],
      },
    });

    // Pending & Suspended schools
    await setDoc(doc(db, 'schools', SCHOOL_PENDING), {
      name: 'Pending Academy',
      status: 'pending',
      createdAt: now,
    });
    await setDoc(doc(db, 'schools', SCHOOL_SUSPENDED), {
      name: 'Suspended College',
      status: 'suspended',
      createdAt: now,
    });

    // School A Members
    await setDoc(doc(db, `schools/${SCHOOL_A}/members`, UID_ADMIN_A), {
      uid: UID_ADMIN_A,
      role: 'schoolAdmin',
      status: 'active',
      children: [],
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/members`, UID_TEACHER_1), {
      uid: UID_TEACHER_1,
      role: 'teacher',
      teacherId: TEACHER_1_ID,
      status: 'active',
      children: [],
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/members`, UID_TEACHER_2), {
      uid: UID_TEACHER_2,
      role: 'teacher',
      teacherId: TEACHER_2_ID,
      status: 'active',
      children: [],
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/members`, UID_PARENT_1), {
      uid: UID_PARENT_1,
      role: 'parent',
      status: 'active',
      children: [STUDENT_1_ID],
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/members`, UID_STUDENT_1), {
      uid: UID_STUDENT_1,
      role: 'student',
      studentId: STUDENT_1_ID,
      status: 'active',
      children: [],
    });

    // School B, Pending, Suspended members
    await setDoc(doc(db, `schools/${SCHOOL_B}/members`, UID_ADMIN_B), {
      uid: UID_ADMIN_B,
      role: 'schoolAdmin',
      status: 'active',
      children: [],
    });
    await setDoc(doc(db, `schools/${SCHOOL_PENDING}/members`, UID_ADMIN_PENDING), {
      uid: UID_ADMIN_PENDING,
      role: 'schoolAdmin',
      status: 'active',
      children: [],
    });
    await setDoc(doc(db, `schools/${SCHOOL_SUSPENDED}/members`, UID_ADMIN_SUSPENDED), {
      uid: UID_ADMIN_SUSPENDED,
      role: 'schoolAdmin',
      status: 'active',
      children: [],
    });

    // School A Teachers, Students, ClassSubjects
    await setDoc(doc(db, `schools/${SCHOOL_A}/teachers`, TEACHER_1_ID), {
      firstName: 'Emmanuel',
      lastName: 'Tabe',
      email: 'tabe@daskuul.test',
      accountUid: UID_TEACHER_1,
      status: 'active',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/students`, STUDENT_1_ID), {
      firstName: 'Mercy',
      lastName: 'Bih',
      dob: '2011-03-14',
      gender: 'F',
      matricule: 'DSS26-001',
      classId: 'form-4a',
      status: 'active',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/students`, STUDENT_2_ID), {
      firstName: 'Brandon',
      lastName: 'Achu',
      dob: '2011-05-10',
      gender: 'M',
      matricule: 'DSS26-002',
      classId: 'form-4a',
      status: 'active',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/students`, STUDENT_3_ID), {
      firstName: 'Elvis',
      lastName: 'Fon',
      dob: '2011-08-22',
      gender: 'M',
      matricule: 'DSS26-003',
      classId: 'form-4a',
      status: 'active',
    });
    await setDoc(doc(db, `schools/${SCHOOL_B}/students`, 'stu-b-1'), {
      firstName: 'Neba',
      lastName: 'Joy',
      dob: '2015-01-12',
      gender: 'F',
      classId: 'class-5a',
      status: 'active',
    });

    await setDoc(doc(db, `schools/${SCHOOL_A}/classSubjects`, 'cs-maths-4a'), {
      classId: 'form-4a',
      subjectId: 'maths',
      teacherId: TEACHER_1_ID,
      coefficient: 3,
      yearId: 'y2026',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/classSubjects`, 'cs-english-4a'), {
      classId: 'form-4a',
      subjectId: 'english',
      teacherId: TEACHER_2_ID,
      coefficient: 3,
      yearId: 'y2026',
    });

    // Attendance session & records
    await setDoc(doc(db, `schools/${SCHOOL_A}/attendanceSessions`, 'att-1'), {
      classId: 'form-4a',
      subjectId: 'maths',
      date: '2026-11-18',
      startedBy: UID_TEACHER_1,
      status: 'submitted',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/attendanceSessions/att-1/records`, STUDENT_1_ID), {
      status: 'present',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/attendanceSessions/att-1/records`, STUDENT_2_ID), {
      status: 'absent',
    });

    // Assessments: draft, submitted, unlocked
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments`, 'ass-draft'), {
      classSubjectId: 'cs-maths-4a',
      sequenceId: 'seq-2',
      type: 'test',
      title: 'Test 1',
      date: '2026-11-18',
      status: 'draft',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments`, 'ass-submitted'), {
      classSubjectId: 'cs-maths-4a',
      sequenceId: 'seq-1',
      type: 'test',
      title: 'Sequence 1 Test',
      date: '2026-10-15',
      status: 'submitted',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments`, 'ass-unlocked'), {
      classSubjectId: 'cs-maths-4a',
      sequenceId: 'seq-1',
      type: 'exam',
      title: 'Sequence 1 Exam',
      date: '2026-10-20',
      status: 'unlocked',
    });

    // Marks
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_1_ID), {
      score: 14,
      absent: false,
      enteredBy: UID_TEACHER_1,
      teacherOfRecord: TEACHER_1_ID,
      source: 'teacher',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID), {
      score: 15,
      absent: false,
      enteredBy: UID_TEACHER_1,
      teacherOfRecord: TEACHER_1_ID,
      source: 'teacher',
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_2_ID), {
      score: 17,
      absent: false,
      enteredBy: UID_TEACHER_1,
      teacherOfRecord: TEACHER_1_ID,
      source: 'teacher',
    });

    // Report cards
    await setDoc(doc(db, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-draft'), {
      studentId: STUDENT_1_ID,
      period: { type: 'sequence', id: 'seq-2' },
      version: 1,
      status: 'draft',
      snapshot: makeSnapshot('Bih Mercy'),
      publishedAt: null,
      publishedBy: null,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub'), {
      studentId: STUDENT_1_ID,
      period: { type: 'sequence', id: 'seq-1' },
      version: 1,
      status: 'published',
      snapshot: makeSnapshot('Bih Mercy'),
      publishedAt: now,
      publishedBy: UID_ADMIN_A,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/reportCards`, 'rc-stu2-pub'), {
      studentId: STUDENT_2_ID,
      period: { type: 'sequence', id: 'seq-1' },
      version: 1,
      status: 'published',
      snapshot: makeSnapshot('Achu Brandon'),
      publishedAt: now,
      publishedBy: UID_ADMIN_A,
    });

    // Link codes for Rule 7
    await setDoc(doc(db, `schools/${SCHOOL_A}/linkCodes`, 'CODE-VALID-1'), {
      studentId: STUDENT_2_ID,
      expiresAt: tsOffset(60 * 60 * 1000),
      usedBy: null,
      revoked: false,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/linkCodes`, 'CODE-VALID-2'), {
      studentId: STUDENT_3_ID,
      expiresAt: tsOffset(60 * 60 * 1000),
      usedBy: null,
      revoked: false,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/linkCodes`, 'CODE-USED'), {
      studentId: STUDENT_1_ID,
      expiresAt: tsOffset(60 * 60 * 1000),
      usedBy: UID_PARENT_1,
      revoked: false,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/linkCodes`, 'CODE-EXPIRED'), {
      studentId: STUDENT_2_ID,
      expiresAt: tsOffset(-60 * 1000),
      usedBy: null,
      revoked: false,
    });
    await setDoc(doc(db, `schools/${SCHOOL_A}/linkCodes`, 'CODE-REVOKED'), {
      studentId: STUDENT_2_ID,
      expiresAt: tsOffset(60 * 60 * 1000),
      usedBy: null,
      revoked: true,
    });
    await setDoc(doc(db, `schools/${SCHOOL_PENDING}/linkCodes`, 'CODE-PENDING'), {
      studentId: STUDENT_1_ID,
      expiresAt: tsOffset(60 * 60 * 1000),
      usedBy: null,
      revoked: false,
    });

    // Existing audit entry
    await setDoc(doc(db, `schools/${SCHOOL_A}/auditLog`, 'audit-1'), {
      actorUid: UID_ADMIN_A,
      actorRole: 'schoolAdmin',
      action: 'school.setup',
      entityPath: `schools/${SCHOOL_A}`,
      before: null,
      after: { status: 'active' },
      createdAt: now,
    });
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: fs.readFileSync(rulesPath, 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedBaseData();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Rule 1: Parent reads only students, marks, attendance, and report cards in their children list', () => {
  it('allows parent to read own child student doc, attendance, submitted mark, and published report card', async () => {
    const db = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    await assertSucceeds(getDoc(doc(db, `schools/${SCHOOL_A}/students`, STUDENT_1_ID)));
    await assertSucceeds(
      getDoc(doc(db, `schools/${SCHOOL_A}/attendanceSessions/att-1/records`, STUDENT_1_ID))
    );
    await assertSucceeds(
      getDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID))
    );
    await assertSucceeds(getDoc(doc(db, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub')));
  });

  it('denies parent from reading another student, attendance, marks, report cards, draft marks, or teachers', async () => {
    const db = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    await assertFails(getDoc(doc(db, `schools/${SCHOOL_A}/students`, STUDENT_2_ID)));
    await assertFails(
      getDoc(doc(db, `schools/${SCHOOL_A}/attendanceSessions/att-1/records`, STUDENT_2_ID))
    );
    await assertFails(
      getDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_2_ID))
    );
    await assertFails(getDoc(doc(db, `schools/${SCHOOL_A}/reportCards`, 'rc-stu2-pub')));
    // Draft assessment mark is hidden even for own child
    await assertFails(
      getDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_1_ID))
    );
    // Teachers & auditLog denied to parent
    await assertFails(getDoc(doc(db, `schools/${SCHOOL_A}/teachers`, TEACHER_1_ID)));
    await assertFails(getDoc(doc(db, `schools/${SCHOOL_A}/auditLog`, 'audit-1')));
  });

  it('blocks parent raw mark reads when school markVisibility is onPublish', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'schools', SCHOOL_A), {
        'settings.markVisibility': 'onPublish',
      });
    });
    const db = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    await assertFails(
      getDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID))
    );
  });
});

describe('Rule 2: Teacher writes marks only for own class-subject while draft or unlocked', () => {
  it('allows assigned teacher to write valid marks (including 0 and ABS) on draft and unlocked assessments', async () => {
    const db = testEnv.authenticatedContext(UID_TEACHER_1).firestore();

    await assertSucceeds(
      setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_2_ID), {
        score: 0,
        absent: false,
        enteredBy: UID_TEACHER_1,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
      })
    );
    await assertSucceeds(
      setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-unlocked/marks`, STUDENT_1_ID), {
        score: null,
        absent: true,
        enteredBy: UID_TEACHER_1,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
      })
    );
  });

  it('rejects out-of-range marks and absent-with-score contradictions', async () => {
    const db = testEnv.authenticatedContext(UID_TEACHER_1).firestore();
    await assertFails(
      setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_2_ID), {
        score: 21,
        absent: false,
        enteredBy: UID_TEACHER_1,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
      })
    );
    await assertFails(
      setDoc(doc(db, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_2_ID), {
        score: 12,
        absent: true,
        enteredBy: UID_TEACHER_1,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
      })
    );
  });

  it('denies unassigned teacher from writing marks and denies teacher writes after submit', async () => {
    const otherTeacherDb = testEnv.authenticatedContext(UID_TEACHER_2).firestore();
    await assertFails(
      setDoc(doc(otherTeacherDb, `schools/${SCHOOL_A}/assessments/ass-draft/marks`, STUDENT_2_ID), {
        score: 14,
        absent: false,
        enteredBy: UID_TEACHER_2,
        teacherOfRecord: TEACHER_2_ID,
        source: 'teacher',
      })
    );

    const assignedDb = testEnv.authenticatedContext(UID_TEACHER_1).firestore();
    await assertFails(
      setDoc(doc(assignedDb, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID), {
        score: 19,
        absent: false,
        enteredBy: UID_TEACHER_1,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
      })
    );
    // Teacher cannot unlock a submitted assessment
    await assertFails(
      updateDoc(doc(assignedDb, `schools/${SCHOOL_A}/assessments`, 'ass-submitted'), {
        status: 'unlocked',
      })
    );
  });
});

describe('Rule 3: Submitted marks lock; admin on-behalf entry requires unlock, source=admin, and non-empty reason', () => {
  it('denies even school admin from writing marks while assessment is submitted', async () => {
    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertFails(
      setDoc(doc(adminDb, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID), {
        score: 16,
        absent: false,
        enteredBy: UID_ADMIN_A,
        teacherOfRecord: TEACHER_1_ID,
        source: 'admin',
        reason: 'Correction requested',
      })
    );
  });

  it('allows school admin to unlock submitted assessment then write marks with source=admin and reason', async () => {
    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertSucceeds(
      updateDoc(doc(adminDb, `schools/${SCHOOL_A}/assessments`, 'ass-submitted'), {
        status: 'unlocked',
      })
    );
    await assertSucceeds(
      setDoc(doc(adminDb, `schools/${SCHOOL_A}/assessments/ass-submitted/marks`, STUDENT_1_ID), {
        score: 16,
        absent: false,
        enteredBy: UID_ADMIN_A,
        teacherOfRecord: TEACHER_1_ID,
        source: 'admin',
        reason: 'No device or connectivity',
      })
    );
  });

  it('denies admin mark entry when reason is missing/blank or source is not admin', async () => {
    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertFails(
      setDoc(doc(adminDb, `schools/${SCHOOL_A}/assessments/ass-unlocked/marks`, STUDENT_1_ID), {
        score: 16,
        absent: false,
        enteredBy: UID_ADMIN_A,
        teacherOfRecord: TEACHER_1_ID,
        source: 'admin',
        reason: '   ',
      })
    );
    await assertFails(
      setDoc(doc(adminDb, `schools/${SCHOOL_A}/assessments/ass-unlocked/marks`, STUDENT_1_ID), {
        score: 16,
        absent: false,
        enteredBy: UID_ADMIN_A,
        teacherOfRecord: TEACHER_1_ID,
        source: 'teacher',
        reason: 'Illness',
      })
    );
  });
});

describe('Rule 4: auditLog is create-only with actorUid == auth.uid; no update or delete', () => {
  it('allows active member to append an auditLog entry with matching actorUid and actorRole', async () => {
    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertSucceeds(
      setDoc(doc(adminDb, `schools/${SCHOOL_A}/auditLog`, 'audit-new'), {
        actorUid: UID_ADMIN_A,
        actorRole: 'schoolAdmin',
        action: 'assessment.unlock',
        entityPath: `schools/${SCHOOL_A}/assessments/ass-submitted`,
        before: { status: 'submitted' },
        after: { status: 'unlocked' },
        reason: 'Typo fix',
        createdAt: Timestamp.now(),
      })
    );
  });

  it('denies spoofed actorUid/actorRole and denies any update or delete on auditLog', async () => {
    const teacherDb = testEnv.authenticatedContext(UID_TEACHER_1).firestore();
    await assertFails(
      setDoc(doc(teacherDb, `schools/${SCHOOL_A}/auditLog`, 'audit-spoof'), {
        actorUid: UID_ADMIN_A,
        actorRole: 'teacher',
        action: 'spoof',
        entityPath: `schools/${SCHOOL_A}`,
        createdAt: Timestamp.now(),
      })
    );

    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertFails(
      updateDoc(doc(adminDb, `schools/${SCHOOL_A}/auditLog`, 'audit-1'), {
        reason: 'tampered',
      })
    );
    await assertFails(deleteDoc(doc(adminDb, `schools/${SCHOOL_A}/auditLog`, 'audit-1')));

    const platformDb = testEnv.authenticatedContext(UID_PLATFORM_ADMIN).firestore();
    await assertFails(deleteDoc(doc(platformDb, `schools/${SCHOOL_A}/auditLog`, 'audit-1')));
  });
});

describe('Rule 5: Membership required for every school read/write; zero cross-school access', () => {
  it('blocks unauthenticated access and blocks School A members from reading or writing School B', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, 'schools', SCHOOL_A)));
    await assertFails(getDoc(doc(unauthDb, `schools/${SCHOOL_A}/students`, STUDENT_1_ID)));

    const adminADb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertFails(getDoc(doc(adminADb, 'schools', SCHOOL_B)));
    await assertFails(getDoc(doc(adminADb, `schools/${SCHOOL_B}/students`, 'stu-b-1')));
    await assertFails(
      setDoc(doc(adminADb, `schools/${SCHOOL_B}/students`, 'stu-b-intruder'), {
        firstName: 'Bad',
        lastName: 'Actor',
        dob: '2015-01-01',
        gender: 'M',
        classId: 'class-5a',
        status: 'active',
      })
    );
  });

  it('scopes collectionGroup(members) strictly to own uid and blocks platformAdmin self-escalation', async () => {
    const adminADb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    const ownQuery = query(collectionGroup(adminADb, 'members'), where('uid', '==', UID_ADMIN_A));
    const ownSnap = await assertSucceeds(getDocs(ownQuery));
    expect(ownSnap.size).toBe(1);

    const otherQuery = query(collectionGroup(adminADb, 'members'), where('uid', '==', UID_ADMIN_B));
    await assertFails(getDocs(otherQuery));

    await assertFails(
      updateDoc(doc(adminADb, 'users', UID_ADMIN_A), {
        platformAdmin: true,
      })
    );
  });
});

describe('Rule 6: Parents read only published report cards; teachers cannot read report cards', () => {
  it('enforces published-only reads for parents/students, denies teachers, and freezes published snapshots', async () => {
    const parentDb = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    await assertSucceeds(getDoc(doc(parentDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub')));
    await assertFails(getDoc(doc(parentDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-draft')));

    const publishedQuery = query(
      collection(parentDb, `schools/${SCHOOL_A}/reportCards`),
      where('studentId', '==', STUDENT_1_ID),
      where('status', '==', 'published')
    );
    const pubSnap = await assertSucceeds(getDocs(publishedQuery));
    expect(pubSnap.size).toBe(1);

    const teacherDb = testEnv.authenticatedContext(UID_TEACHER_1).firestore();
    await assertFails(getDoc(doc(teacherDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub')));
    await assertFails(getDoc(doc(teacherDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-draft')));
    await assertFails(getDocs(collection(teacherDb, `schools/${SCHOOL_A}/reportCards`)));

    const studentDb = testEnv.authenticatedContext(UID_STUDENT_1).firestore();
    await assertSucceeds(getDoc(doc(studentDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub')));
    await assertFails(getDoc(doc(studentDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-draft')));

    // Admin cannot edit frozen snapshot once published, only supersede status
    const adminDb = testEnv.authenticatedContext(UID_ADMIN_A).firestore();
    await assertFails(
      updateDoc(doc(adminDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub'), {
        'snapshot.average': 19.99,
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, `schools/${SCHOOL_A}/reportCards`, 'rc-stu1-pub'), {
        status: 'superseded',
      })
    );
  });
});

describe('Rule 7: Atomic link code redemption batch (valid, existing parent, replay, expired, revoked, tamper)', () => {
  it('allows a new parent to redeem a valid unused code in one 3-write batch and immediately read the child', async () => {
    const newParentDb = testEnv.authenticatedContext(UID_PARENT_NEW).firestore();
    const code = 'CODE-VALID-1';

    const batch = writeBatch(newParentDb);
    batch.update(doc(newParentDb, `schools/${SCHOOL_A}/linkCodes`, code), {
      usedBy: UID_PARENT_NEW,
    });
    batch.set(doc(newParentDb, `schools/${SCHOOL_A}/guardianLinks`, code), {
      studentId: STUDENT_2_ID,
      parentUid: UID_PARENT_NEW,
      relationship: 'Mother',
      status: 'active',
      createdBy: UID_PARENT_NEW,
      linkCode: code,
    });
    batch.set(doc(newParentDb, `schools/${SCHOOL_A}/members`, UID_PARENT_NEW), {
      uid: UID_PARENT_NEW,
      role: 'parent',
      status: 'active',
      children: [STUDENT_2_ID],
      lastRedeemedCode: code,
    });

    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(newParentDb, `schools/${SCHOOL_A}/students`, STUDENT_2_ID)));

    // Replay of the same code immediately fails
    const replayDb = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    const replayBatch = writeBatch(replayDb);
    replayBatch.update(doc(replayDb, `schools/${SCHOOL_A}/linkCodes`, code), {
      usedBy: UID_PARENT_1,
    });
    replayBatch.set(doc(replayDb, `schools/${SCHOOL_A}/guardianLinks`, code), {
      studentId: STUDENT_2_ID,
      parentUid: UID_PARENT_1,
      relationship: 'Father',
      status: 'active',
      createdBy: UID_PARENT_1,
      linkCode: code,
    });
    replayBatch.update(doc(replayDb, `schools/${SCHOOL_A}/members`, UID_PARENT_1), {
      children: [STUDENT_1_ID, STUDENT_2_ID],
      lastRedeemedCode: code,
    });
    await assertFails(replayBatch.commit());
  });

  it('allows an existing parent to redeem a second child code while blocking piggybacking extra children', async () => {
    const parentDb = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    const code = 'CODE-VALID-2';

    // Piggybacking STUDENT_2_ID alongside STUDENT_3_ID must fail
    const tamperBatch = writeBatch(parentDb);
    tamperBatch.update(doc(parentDb, `schools/${SCHOOL_A}/linkCodes`, code), {
      usedBy: UID_PARENT_1,
    });
    tamperBatch.set(doc(parentDb, `schools/${SCHOOL_A}/guardianLinks`, code), {
      studentId: STUDENT_3_ID,
      parentUid: UID_PARENT_1,
      relationship: 'Mother',
      status: 'active',
      createdBy: UID_PARENT_1,
      linkCode: code,
    });
    tamperBatch.update(doc(parentDb, `schools/${SCHOOL_A}/members`, UID_PARENT_1), {
      children: [STUDENT_1_ID, STUDENT_2_ID, STUDENT_3_ID],
      lastRedeemedCode: code,
    });
    await assertFails(tamperBatch.commit());

    // Exact valid redemption succeeds
    const validBatch = writeBatch(parentDb);
    validBatch.update(doc(parentDb, `schools/${SCHOOL_A}/linkCodes`, code), {
      usedBy: UID_PARENT_1,
    });
    validBatch.set(doc(parentDb, `schools/${SCHOOL_A}/guardianLinks`, code), {
      studentId: STUDENT_3_ID,
      parentUid: UID_PARENT_1,
      relationship: 'Mother',
      status: 'active',
      createdBy: UID_PARENT_1,
      linkCode: code,
    });
    validBatch.update(doc(parentDb, `schools/${SCHOOL_A}/members`, UID_PARENT_1), {
      children: [STUDENT_1_ID, STUDENT_3_ID],
      lastRedeemedCode: code,
    });
    await assertSucceeds(validBatch.commit());
  });

  it('denies already-used, expired, revoked, missing codes and direct children edits without a code', async () => {
    const newParentDb = testEnv.authenticatedContext(UID_PARENT_NEW).firestore();

    for (const badCode of ['CODE-USED', 'CODE-EXPIRED', 'CODE-REVOKED', 'CODE-DOES-NOT-EXIST']) {
      const batch = writeBatch(newParentDb);
      batch.update(doc(newParentDb, `schools/${SCHOOL_A}/linkCodes`, badCode), {
        usedBy: UID_PARENT_NEW,
      });
      batch.set(doc(newParentDb, `schools/${SCHOOL_A}/guardianLinks`, badCode), {
        studentId: STUDENT_2_ID,
        parentUid: UID_PARENT_NEW,
        relationship: 'Guardian',
        status: 'active',
        createdBy: UID_PARENT_NEW,
        linkCode: badCode,
      });
      batch.set(doc(newParentDb, `schools/${SCHOOL_A}/members`, UID_PARENT_NEW), {
        uid: UID_PARENT_NEW,
        role: 'parent',
        status: 'active',
        children: [STUDENT_2_ID],
        lastRedeemedCode: badCode,
      });
      await assertFails(batch.commit());
    }

    // Direct self-edit of children without a linkCode batch must fail
    const parentDb = testEnv.authenticatedContext(UID_PARENT_1).firestore();
    await assertFails(
      updateDoc(doc(parentDb, `schools/${SCHOOL_A}/members`, UID_PARENT_1), {
        children: [STUDENT_1_ID, STUDENT_2_ID],
      })
    );
  });
});

describe('Rule 8: Pending and suspended schools block all writes except by platform admin', () => {
  it('blocks writes in pending and suspended schools for school admins and link-code redemptions', async () => {
    const pendingAdminDb = testEnv.authenticatedContext(UID_ADMIN_PENDING).firestore();
    await assertFails(
      setDoc(doc(pendingAdminDb, `schools/${SCHOOL_PENDING}/students`, 's1'), {
        firstName: 'Test',
        lastName: 'Student',
        dob: '2012-01-01',
        gender: 'F',
        classId: 'c1',
        status: 'active',
      })
    );
    // School admin cannot self-approve
    await assertFails(
      updateDoc(doc(pendingAdminDb, 'schools', SCHOOL_PENDING), { status: 'active' })
    );

    const suspendedAdminDb = testEnv.authenticatedContext(UID_ADMIN_SUSPENDED).firestore();
    await assertFails(
      setDoc(doc(suspendedAdminDb, `schools/${SCHOOL_SUSPENDED}/subjects`, 'maths'), {
        name: 'Mathematics',
      })
    );
    await assertFails(
      updateDoc(doc(suspendedAdminDb, 'schools', SCHOOL_SUSPENDED), { status: 'active' })
    );

    // Link code redemption in pending school must fail
    const newParentDb = testEnv.authenticatedContext(UID_PARENT_NEW).firestore();
    const pendingBatch = writeBatch(newParentDb);
    pendingBatch.update(doc(newParentDb, `schools/${SCHOOL_PENDING}/linkCodes`, 'CODE-PENDING'), {
      usedBy: UID_PARENT_NEW,
    });
    pendingBatch.set(doc(newParentDb, `schools/${SCHOOL_PENDING}/guardianLinks`, 'CODE-PENDING'), {
      studentId: STUDENT_1_ID,
      parentUid: UID_PARENT_NEW,
      relationship: 'Mother',
      status: 'active',
      createdBy: UID_PARENT_NEW,
      linkCode: 'CODE-PENDING',
    });
    pendingBatch.set(doc(newParentDb, `schools/${SCHOOL_PENDING}/members`, UID_PARENT_NEW), {
      uid: UID_PARENT_NEW,
      role: 'parent',
      status: 'active',
      children: [STUDENT_1_ID],
      lastRedeemedCode: 'CODE-PENDING',
    });
    await assertFails(pendingBatch.commit());
  });

  it('allows platform admin to approve pending and suspend active schools, and allows founder pending registration', async () => {
    const platformDb = testEnv.authenticatedContext(UID_PLATFORM_ADMIN).firestore();
    await assertSucceeds(
      updateDoc(doc(platformDb, 'schools', SCHOOL_PENDING), { status: 'active' })
    );
    await assertSucceeds(
      updateDoc(doc(platformDb, 'schools', SCHOOL_A), { status: 'suspended' })
    );
    await assertSucceeds(
      setDoc(doc(platformDb, `schools/${SCHOOL_A}/auditLog`, 'audit-suspend'), {
        actorUid: UID_PLATFORM_ADMIN,
        actorRole: 'platformAdmin',
        action: 'school.suspend',
        entityPath: `schools/${SCHOOL_A}`,
        before: { status: 'active' },
        after: { status: 'suspended' },
        createdAt: Timestamp.now(),
      })
    );

    // Founder registers a new pending school in one atomic batch, then cannot write inside it until approved
    const founderDb = testEnv.authenticatedContext(UID_FOUNDER).firestore();
    const regBatch = writeBatch(founderDb);
    regBatch.set(doc(founderDb, 'schools', 'school-new'), {
      name: 'New Hope Secondary, Bamenda',
      status: 'pending',
      createdAt: Timestamp.now(),
    });
    regBatch.set(doc(founderDb, 'schools/school-new/members', UID_FOUNDER), {
      uid: UID_FOUNDER,
      role: 'schoolAdmin',
      status: 'active',
      children: [],
    });
    await assertSucceeds(regBatch.commit());

    await assertFails(
      setDoc(doc(founderDb, 'schools/school-new/subjects', 'maths'), {
        name: 'Mathematics',
      })
    );
  });
});
