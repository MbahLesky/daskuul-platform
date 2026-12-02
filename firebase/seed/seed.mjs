import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import {
  competitionRanks,
  meanRationals,
  ratFromDecimal,
  ratMul,
  remarkForAverage,
  roundHalfUp,
  studentAverageRational,
} from './grading-helper.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const passwordsPath = resolve(__dirname, 'passwords.json');

const args = process.argv.slice(2);
const useEmulator =
  args.includes('--emulator') || Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const useGcloudAuth = args.includes('--gcloud');
const skipAuth = args.includes('--firestore-only');
const cleanBeforeSeed = args.includes('--clean');
const projectArgIdx = args.indexOf('--project');
const explicitProjectId =
  projectArgIdx !== -1 && args[projectArgIdx + 1] ? args[projectArgIdx + 1] : null;

function readDefaultProjectFromFirebaserc() {
  const rcPath = resolve(__dirname, '../.firebaserc');
  if (!existsSync(rcPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(rcPath, 'utf8'));
    return parsed?.projects?.default || null;
  } catch {
    return null;
  }
}

function getGcloudAccessToken() {
  const token =
    process.platform === 'win32'
      ? execFileSync('cmd.exe', ['/c', 'gcloud', 'auth', 'print-access-token'], {
          encoding: 'utf8',
        }).trim()
      : execFileSync('gcloud', ['auth', 'print-access-token'], {
          encoding: 'utf8',
        }).trim();
  if (!token) {
    throw new Error('gcloud auth print-access-token returned an empty token.');
  }
  return token;
}

function toFirestoreRestValue(val) {
  if (val === null) return { nullValue: null };
  if (val instanceof Timestamp) {
    return { timestampValue: val.toDate().toISOString() };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map(toFirestoreRestValue),
      },
    };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  throw new Error(`Unsupported Firestore value type: ${typeof val}`);
}

function toFirestoreRestFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreRestValue(v);
    }
  }
  return fields;
}

if (!existsSync(passwordsPath)) {
  console.error(
    `Missing ${passwordsPath}.\nRun "npm run seed:init-passwords" inside platform/firebase first.`
  );
  process.exit(1);
}

const accounts = JSON.parse(readFileSync(passwordsPath, 'utf8'));
for (const [key, acc] of Object.entries(accounts)) {
  if (!acc.password || typeof acc.password !== 'string' || acc.password.length < 6) {
    console.error(`Account "${key}" in passwords.json is missing a valid password (>=6 chars).`);
    process.exit(1);
  }
}

let projectId =
  explicitProjectId ||
  process.env.GCLOUD_PROJECT ||
  process.env.FIREBASE_PROJECT_ID ||
  (!useEmulator ? readDefaultProjectFromFirebaserc() : null) ||
  'demo-daskuul-prototype';

let auth = null;
let db = null;
let gcloudToken = null;

if (useEmulator) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST =
    process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST =
    process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  initializeApp({ projectId });
  auth = getAuth();
  db = getFirestore();
} else if (useGcloudAuth) {
  gcloudToken = getGcloudAccessToken();
  // Lightweight path handle wrapper matching db.doc(path)
  db = { doc: (path) => ({ path }) };
} else {
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credPath && existsSync(credPath)) {
    const sa = JSON.parse(readFileSync(credPath, 'utf8'));
    if (!explicitProjectId && sa.project_id) {
      projectId = sa.project_id;
    }
    initializeApp({ credential: cert(sa), projectId });
  } else {
    initializeApp({ credential: applicationDefault(), projectId });
  }
  auth = getAuth();
  db = getFirestore();
}

// Chunked batch writer (keeps every Firestore commit <= 400 ops)
class ChunkedWriter {
  constructor(firestore) {
    this.firestore = firestore;
    this.ops = [];
  }

  set(ref, data) {
    this.ops.push({ ref, data });
  }

  async commitAll() {
    const CHUNK = 400;
    const docPrefix = `projects/${projectId}/databases/(default)/documents/`;
    for (let i = 0; i < this.ops.length; i += CHUNK) {
      const slice = this.ops.slice(i, i + CHUNK);
      if (useGcloudAuth && !useEmulator) {
        const writes = slice.map((op) => ({
          update: {
            name: `${docPrefix}${op.ref.path}`,
            fields: toFirestoreRestFields(op.data),
          },
        }));
        const res = await fetch(
          `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${gcloudToken}`,
              'x-goog-user-project': projectId,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ writes }),
          },
        );
        if (!res.ok) {
          throw new Error(`Firestore REST commit failed (${res.status}): ${await res.text()}`);
        }
      } else {
        const batch = this.firestore.batch();
        for (const op of slice) {
          batch.set(op.ref, op.data);
        }
        await batch.commit();
      }
    }
    const count = this.ops.length;
    this.ops = [];
    return count;
  }
}

const YEAR_2026 = {
  id: 'yr_2026',
  label: '2026/2027',
  startDate: '2026-09-07',
  endDate: '2027-06-25',
  status: 'active',
  terms: [
    { id: 't1', order: 1, startDate: '2026-09-07', endDate: '2026-12-18' },
    { id: 't2', order: 2, startDate: '2027-01-04', endDate: '2027-03-26' },
    { id: 't3', order: 3, startDate: '2027-04-12', endDate: '2027-06-25' },
  ],
  sequences: [
    {
      id: 'seq_1',
      termId: 't1',
      order: 1,
      startDate: '2026-09-07',
      endDate: '2026-10-23',
      markDeadline: '2026-10-20',
      publishDate: '2026-10-25',
    },
    {
      id: 'seq_2',
      termId: 't1',
      order: 2,
      startDate: '2026-10-26',
      endDate: '2026-12-18',
      markDeadline: '2026-12-11',
      publishDate: '2026-12-15',
    },
    {
      id: 'seq_3',
      termId: 't2',
      order: 3,
      startDate: '2027-01-04',
      endDate: '2027-02-12',
      markDeadline: '2027-02-10',
      publishDate: '2027-02-15',
    },
    {
      id: 'seq_4',
      termId: 't2',
      order: 4,
      startDate: '2027-02-15',
      endDate: '2027-03-26',
      markDeadline: '2027-03-23',
      publishDate: '2027-03-27',
    },
    {
      id: 'seq_5',
      termId: 't3',
      order: 5,
      startDate: '2027-04-12',
      endDate: '2027-05-14',
      markDeadline: '2027-05-12',
      publishDate: '2027-05-17',
    },
    {
      id: 'seq_6',
      termId: 't3',
      order: 6,
      startDate: '2027-05-17',
      endDate: '2027-06-25',
      markDeadline: '2027-06-22',
      publishDate: '2027-06-26',
    },
  ],
};

// Deterministic fictional student rosters (Cameroon Anglophone names)
const SECONDARY_ROSTERS = {
  cls_4a: [
    ['Mercy', 'Bih', '2011-05-14', 'F', 'BIHM2026'],
    ['Brandon', 'Achu', '2011-02-09', 'M', 'ACHB2026'],
    ['Elvis', 'Fon', '2011-08-19', 'M', 'FONE2026'],
    ['Nadia', 'Chuo', '2011-03-22', 'F', 'DSK-4A04'],
    ['Caleb', 'Mbah', '2011-07-03', 'M', 'DSK-4A05'],
    ['Mirabel', 'Ngum', '2011-11-12', 'F', 'DSK-4A06'],
    ['Derrick', 'Tita', '2011-01-27', 'M', 'DSK-4A07'],
    ['Cynthia', 'Lum', '2011-06-15', 'F', 'DSK-4A08'],
    ['Jude', 'Fru', '2011-09-04', 'M', 'DSK-4A09'],
    ['Aline', 'Nfor', '2011-04-18', 'F', 'DSK-4A10'],
    ['Boris', 'Sama', '2011-10-30', 'M', 'DSK-4A11'],
    ['Esther', 'Awah', '2011-12-08', 'F', 'DSK-4A12'],
  ],
  cls_4b: [
    ['Daniel', 'Bih', '2011-04-02', 'M', 'BIHD2026'],
    ['Sandrine', 'Tang', '2011-06-21', 'F', 'DSK-4B02'],
    ['Kelvin', 'Njong', '2011-08-14', 'M', 'DSK-4B03'],
    ['Precious', 'Keng', '2011-01-19', 'F', 'DSK-4B04'],
    ['Roland', 'Muma', '2011-05-07', 'M', 'DSK-4B05'],
    ['Bridget', 'Wirsiy', '2011-09-25', 'F', 'DSK-4B06'],
    ['Lionel', 'Che', '2011-03-11', 'M', 'DSK-4B07'],
    ['Delphine', 'Yuh', '2011-10-16', 'F', 'DSK-4B08'],
    ['Victor', 'Ndi', '2011-02-28', 'M', 'DSK-4B09'],
    ['Lilian', 'Manka', '2011-07-29', 'F', 'DSK-4B10'],
    ['Gaston', 'Abong', '2011-11-03', 'M', 'DSK-4B11'],
    ['Solange', 'Fomum', '2011-12-19', 'F', 'DSK-4B12'],
  ],
  cls_5a: [
    ['Patience', 'Kuma', '2010-03-08', 'F', 'DSK-5A01'],
    ['Frank', 'Neba', '2010-06-17', 'M', 'DSK-5A02'],
    ['Hilda', 'Suh', '2010-09-12', 'F', 'DSK-5A03'],
    ['Clinton', 'Tanjong', '2010-01-24', 'M', 'DSK-5A04'],
    ['Beatrice', 'Ayah', '2010-04-30', 'F', 'DSK-5A05'],
    ['Arnold', 'Nkwain', '2010-08-05', 'M', 'DSK-5A06'],
    ['Gladys', 'Fonyuy', '2010-11-14', 'F', 'DSK-5A07'],
    ['Ezekiel', 'Mbuh', '2010-02-19', 'M', 'DSK-5A08'],
    ['Rachel', 'Nchang', '2010-05-26', 'F', 'DSK-5A09'],
    ['Martin', 'Akenji', '2010-07-09', 'M', 'DSK-5A10'],
    ['Vivian', 'Mbi', '2010-10-21', 'F', 'DSK-5A11'],
    ['Stanley', 'Teke', '2010-12-03', 'M', 'DSK-5A12'],
  ],
};

const PRIMARY_ROSTERS = {
  cls_p5a: [
    ['Blessing', 'Bih', '2015-03-10', 'F', 'BLES2026'],
    ['Kevin', 'Tita', '2015-06-12', 'M', 'DSK-P5A02'],
    ['Joy', 'Neba', '2015-01-20', 'F', 'DSK-P5A03'],
    ['Junior', 'Fru', '2015-04-15', 'M', 'DSK-P5A04'],
    ['Favor', 'Lum', '2015-07-22', 'F', 'DSK-P5A05'],
    ['Divine', 'Mbah', '2015-09-05', 'M', 'DSK-P5A06'],
    ['Angel', 'Nfor', '2015-02-18', 'F', 'DSK-P5A07'],
    ['Samuel', 'Che', '2015-05-30', 'M', 'DSK-P5A08'],
    ['Faith', 'Achu', '2015-08-14', 'F', 'DSK-P5A09'],
    ['Brian', 'Ngwa', '2015-10-09', 'M', 'DSK-P5A10'],
    ['Hannah', 'Suh', '2015-11-27', 'F', 'DSK-P5A11'],
    ['Joshua', 'Fon', '2015-12-04', 'M', 'DSK-P5A12'],
    ['Grace', 'Awah', '2015-03-25', 'F', 'DSK-P5A13'],
    ['Nathan', 'Ndi', '2015-06-08', 'M', 'DSK-P5A14'],
    ['Glory', 'Manka', '2015-09-19', 'F', 'DSK-P5A15'],
  ],
  cls_p5b: [
    ['Emmanuel', 'Tabe', '2015-02-11', 'M', 'DSK-P5B01'],
    ['Naomi', 'Chuo', '2015-05-03', 'F', 'DSK-P5B02'],
    ['Isaac', 'Sama', '2015-07-16', 'M', 'DSK-P5B03'],
    ['Deborah', 'Keng', '2015-01-29', 'F', 'DSK-P5B04'],
    ['Courage', 'Muma', '2015-04-21', 'M', 'DSK-P5B05'],
    ['Sharon', 'Yuh', '2015-08-08', 'F', 'DSK-P5B06'],
    ['David', 'Nkwain', '2015-10-14', 'M', 'DSK-P5B07'],
    ['Miracle', 'Wirsiy', '2015-03-17', 'F', 'DSK-P5B08'],
    ['Christian', 'Tang', '2015-06-28', 'M', 'DSK-P5B09'],
    ['Ruth', 'Fomum', '2015-09-02', 'F', 'DSK-P5B10'],
    ['Joseph', 'Abong', '2015-11-11', 'M', 'DSK-P5B11'],
    ['Priscilla', 'Njong', '2015-12-22', 'F', 'DSK-P5B12'],
    ['Michael', 'Akenji', '2015-04-06', 'M', 'DSK-P5B13'],
    ['Esther', 'Mbi', '2015-07-04', 'F', 'DSK-P5B14'],
    ['Joel', 'Teke', '2015-10-29', 'M', 'DSK-P5B15'],
  ],
};

// Deterministic realistic score generator in [6.5 .. 19.0] with occasional ABS & 0
function deterministicMark(seedInt, highPerformer = false) {
  if (highPerformer) {
    const base = 12 + ((seedInt * 3) % 6); // 12..17
    const half = seedInt % 2 === 0 ? 0.5 : 0;
    return { score: Math.min(18.5, base + half), absent: false };
  }
  const mod = seedInt % 37;
  if (mod === 35) return { score: null, absent: true };
  if (mod === 36) return { score: 0, absent: false };
  const base = 7 + ((seedInt * 7) % 12); // 7..18
  const half = seedInt % 3 === 0 ? 0.5 : 0;
  return { score: Math.min(20, base + half), absent: false };
}

async function upsertDemoAuthUsers() {
  if (useGcloudAuth && !useEmulator) {
    const headers = {
      Authorization: `Bearer ${gcloudToken}`,
      'x-goog-user-project': projectId,
      'Content-Type': 'application/json',
    };
    const base = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}`;
    for (const [key, acc] of Object.entries(accounts)) {
      const lookupRes = await fetch(`${base}/accounts:lookup`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ localId: [acc.uid] }),
      });
      if (!lookupRes.ok) {
        throw new Error(`Auth lookup failed for "${key}" (${lookupRes.status}): ${await lookupRes.text()}`);
      }
      const lookupData = await lookupRes.json();
      const exists = Array.isArray(lookupData.users) && lookupData.users.length > 0;
      const endpoint = exists ? `${base}/accounts:update` : `${base}/accounts`;
      const upsertRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          localId: acc.uid,
          email: acc.email,
          password: acc.password,
          displayName: acc.displayName,
          emailVerified: true,
        }),
      });
      if (!upsertRes.ok) {
        throw new Error(`Auth upsert failed for "${key}" (${upsertRes.status}): ${await upsertRes.text()}`);
      }
    }
    console.log(`Upserted ${Object.keys(accounts).length} demo Firebase Auth accounts (gcloud REST).`);
    return;
  }

  for (const [key, acc] of Object.entries(accounts)) {
    try {
      await auth.getUser(acc.uid);
      await auth.updateUser(acc.uid, {
        email: acc.email,
        password: acc.password,
        displayName: acc.displayName,
        emailVerified: true,
      });
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        await auth.createUser({
          uid: acc.uid,
          email: acc.email,
          password: acc.password,
          displayName: acc.displayName,
          emailVerified: true,
        });
      } else {
        throw new Error(`Failed upserting Auth user "${key}": ${err.message}`);
      }
    }
  }
  console.log(`Upserted ${Object.keys(accounts).length} demo Firebase Auth accounts.`);
}

async function seedUsersCollection(writer) {
  for (const [key, acc] of Object.entries(accounts)) {
    writer.set(db.doc(`users/${acc.uid}`), {
      uid: acc.uid,
      displayName: acc.displayName,
      email: acc.email,
      platformAdmin: key === 'platformAdmin',
    });
  }
}

function generateSeq1DraftReportCards({
  writer,
  schoolId,
  schoolName,
  classDoc,
  students,
  subjectGroups,
  marksLookup,
}) {
  const perStudent = students.map((stu) => {
    const subjectSnapshots = [];
    const avgInputs = [];

    for (const grp of subjectGroups) {
      let markRat = null;
      if (grp.componentCsIds && grp.componentCsIds.length > 0) {
        const compRats = grp.componentCsIds.map((csId) => {
          const scores = marksLookup.get(`${csId}:${stu.id}`) || [];
          return meanRationals(scores.map(ratFromDecimal));
        });
        markRat = meanRationals(compRats);
      } else {
        const scores = marksLookup.get(`${grp.csId}:${stu.id}`) || [];
        markRat = meanRationals(scores.map(ratFromDecimal));
      }

      const markRounded = markRat ? roundHalfUp(markRat, 2) : null;
      const weightedRat = markRat ? ratMul(markRat, ratFromDecimal(grp.coefficient)) : null;
      const weightedRounded = weightedRat ? roundHalfUp(weightedRat, 2) : null;

      subjectSnapshots.push({
        subjectId: grp.subjectId,
        subjectName: grp.subjectName,
        mark: markRounded,
        coefficient: grp.coefficient,
        weighted: weightedRounded,
        remark: remarkForAverage(markRat),
      });
      avgInputs.push({ markRational: markRat, coefficient: grp.coefficient });
    }

    const avgRat = studentAverageRational(avgInputs);
    return { stu, subjectSnapshots, avgRat };
  });

  const ranks = competitionRanks(perStudent.map((p) => p.avgRat));
  const clsAvgRat = meanRationals(perStudent.map((p) => p.avgRat));
  const clsAvgRounded = clsAvgRat ? roundHalfUp(clsAvgRat, 2) : null;

  perStudent.forEach((item, idx) => {
    const rcId = `rc_seq1_${item.stu.id}_v1`;
    writer.set(db.doc(`schools/${schoolId}/reportCards/${rcId}`), {
      studentId: item.stu.id,
      period: { type: 'sequence', id: 'seq_1' },
      version: 1,
      status: 'draft',
      snapshot: {
        schoolName,
        academicYearLabel: YEAR_2026.label,
        studentName: `${item.stu.firstName} ${item.stu.lastName}`,
        matricule: item.stu.matricule,
        className: classDoc.name,
        periodLabel: 'Term 1 · Sequence 1',
        subjects: item.subjectSnapshots,
        average: item.avgRat ? roundHalfUp(item.avgRat, 2) : null,
        classAverage: clsAvgRounded,
        rank: ranks[idx],
        classSize: students.length,
        showRank: true,
        remark: remarkForAverage(item.avgRat),
      },
      publishedAt: null,
      publishedBy: null,
    });
  });
}

async function seedDemoSecondary(writer, nowTs, expiresAt) {
  const sid = 'demo-secondary';
  const schoolName = 'Demo Secondary School, Bamenda';

  writer.set(db.doc(`schools/${sid}`), {
    name: schoolName,
    status: 'active',
    createdAt: nowTs,
    sections: [{ type: 'secondary', teachingModel: 'subjectTeacher' }],
    settings: {
      attendanceMode: 'optional',
      markVisibility: 'onSubmit',
      showRank: true,
      countedTypes: ['test', 'exam'],
    },
  });

  writer.set(db.doc(`schools/${sid}/years/${YEAR_2026.id}`), {
    label: YEAR_2026.label,
    startDate: YEAR_2026.startDate,
    endDate: YEAR_2026.endDate,
    status: YEAR_2026.status,
    terms: YEAR_2026.terms,
    sequences: YEAR_2026.sequences,
  });

  const levels = [
    { id: 'lvl_f4', sectionType: 'secondary', name: 'Form 4', order: 4 },
    { id: 'lvl_f5', sectionType: 'secondary', name: 'Form 5', order: 5 },
  ];
  for (const lvl of levels) {
    writer.set(db.doc(`schools/${sid}/levels/${lvl.id}`), {
      sectionType: lvl.sectionType,
      name: lvl.name,
      order: lvl.order,
    });
  }

  const classes = [
    { id: 'cls_4a', levelId: 'lvl_f4', name: 'Form 4A' },
    { id: 'cls_4b', levelId: 'lvl_f4', name: 'Form 4B' },
    { id: 'cls_5a', levelId: 'lvl_f5', name: 'Form 5A' },
  ];
  for (const cls of classes) {
    writer.set(db.doc(`schools/${sid}/classes/${cls.id}`), {
      levelId: cls.levelId,
      name: cls.name,
    });
  }

  // 7 subjects; Chemistry has 2 components (Theory + Practical)
  const subjects = [
    { id: 'sub_math', name: 'Mathematics', coef: 3 },
    { id: 'sub_eng', name: 'English', coef: 3 },
    { id: 'sub_phy', name: 'Physics', coef: 2 },
    { id: 'sub_chem', name: 'Chemistry', coef: 2, isCompositeParent: true },
    { id: 'sub_chem_th', name: 'Chemistry Theory', coef: 2, parentSubjectId: 'sub_chem' },
    { id: 'sub_chem_pr', name: 'Chemistry Practical', coef: 2, parentSubjectId: 'sub_chem' },
    { id: 'sub_bio', name: 'Biology', coef: 2 },
    { id: 'sub_hist', name: 'History', coef: 2 },
    { id: 'sub_fr', name: 'French', coef: 2 },
  ];
  for (const s of subjects) {
    writer.set(db.doc(`schools/${sid}/subjects/${s.id}`), {
      name: s.name,
      ...(s.parentSubjectId ? { parentSubjectId: s.parentSubjectId } : {}),
    });
  }

  // 8 teachers: Maths taught by tch_sec_1 in 4A & 4B and by tch_sec_2 in 5A
  const teachers = [
    { id: 'tch_sec_1', firstName: 'Emmanuel', lastName: 'Tabe', email: accounts.teacherMaths.email, accountUid: accounts.teacherMaths.uid },
    { id: 'tch_sec_2', firstName: 'Florence', lastName: 'Ndi', email: accounts.teacherForm5.email, accountUid: accounts.teacherForm5.uid },
    { id: 'tch_sec_3', firstName: 'Rose', lastName: 'Nfor', email: 'rose.nfor@daskuul.demo' },
    { id: 'tch_sec_4', firstName: 'Patrick', lastName: 'Fru', email: 'patrick.fru@daskuul.demo' },
    { id: 'tch_sec_5', firstName: 'Agnes', lastName: 'Mbah', email: 'agnes.mbah@daskuul.demo' },
    { id: 'tch_sec_6', firstName: 'Victor', lastName: 'Suh', email: 'victor.suh@daskuul.demo' },
    { id: 'tch_sec_7', firstName: 'Helen', lastName: 'Awah', email: 'helen.awah@daskuul.demo' },
    { id: 'tch_sec_8', firstName: 'Michel', lastName: 'Ndong', email: 'michel.ndong@daskuul.demo' },
  ];
  for (const t of teachers) {
    writer.set(db.doc(`schools/${sid}/teachers/${t.id}`), {
      firstName: t.firstName,
      lastName: t.lastName,
      email: t.email,
      ...(t.accountUid ? { accountUid: t.accountUid } : {}),
      status: 'active',
    });
  }

  const teacherForSubject = (classId, subjectId) => {
    if (subjectId === 'sub_math') return classId === 'cls_5a' ? 'tch_sec_2' : 'tch_sec_1';
    if (subjectId === 'sub_eng') return 'tch_sec_3';
    if (subjectId === 'sub_phy') return 'tch_sec_4';
    if (subjectId.startsWith('sub_chem')) return 'tch_sec_5';
    if (subjectId === 'sub_bio') return 'tch_sec_6';
    if (subjectId === 'sub_hist') return 'tch_sec_7';
    return 'tch_sec_8';
  };

  // Students (12 per class = 36) + unused link code for every student
  const studentsByClass = {};
  for (const cls of classes) {
    const roster = SECONDARY_ROSTERS[cls.id];
    const tag = cls.id.replace('cls_', '').toUpperCase();
    studentsByClass[cls.id] = roster.map(([firstName, lastName, dob, gender, code], i) => {
      const idx = String(i + 1).padStart(2, '0');
      const id = `stu_sec_${cls.id.replace('cls_', '')}_${idx}`;
      const matricule = `DSS26-${tag}${idx}`;
      const isMercy = id === 'stu_sec_4a_01';
      writer.set(db.doc(`schools/${sid}/students/${id}`), {
        firstName,
        lastName,
        dob,
        gender,
        matricule,
        classId: cls.id,
        status: 'active',
        ...(isMercy ? { accountUid: accounts.student.uid } : {}),
      });
      writer.set(db.doc(`schools/${sid}/linkCodes/${code}`), {
        code,
        studentId: id,
        expiresAt,
        usedBy: null,
        revoked: false,
      });
      return { id, firstName, lastName, dob, gender, matricule, classId: cls.id };
    });
  }

  // Class-subjects, Sequence 1 assessments & marks, and Sequence 1 draft report cards
  // Sequence 2 stays completely empty!
  let seedCounter = 11;
  for (const cls of classes) {
    const marksLookup = new Map();
    const subjectGroups = [];

    for (const s of subjects) {
      const csId = `cs_${cls.id}_${s.id}`;
      const teacherId = teacherForSubject(cls.id, s.id);
      writer.set(db.doc(`schools/${sid}/classSubjects/${csId}`), {
        classId: cls.id,
        subjectId: s.id,
        teacherId,
        coefficient: s.coef,
        yearId: YEAR_2026.id,
      });

      // Only create assessments on leaf subjects (standalone + chemistry components)
      if (!s.isCompositeParent) {
        const testId = `asm_s1_${cls.id}_${s.id}_test`;
        const examId = `asm_s1_${cls.id}_${s.id}_exam`;
        const enteredByUid =
          teacherId === 'tch_sec_1'
            ? accounts.teacherMaths.uid
            : teacherId === 'tch_sec_2'
              ? accounts.teacherForm5.uid
              : accounts.schoolAdmin.uid;

        writer.set(db.doc(`schools/${sid}/assessments/${testId}`), {
          classSubjectId: csId,
          sequenceId: 'seq_1',
          type: 'test',
          title: 'Sequence 1 Test',
          date: '2026-10-08',
          status: 'submitted',
        });
        writer.set(db.doc(`schools/${sid}/assessments/${examId}`), {
          classSubjectId: csId,
          sequenceId: 'seq_1',
          type: 'exam',
          title: 'Sequence 1 Exam',
          date: '2026-10-16',
          status: 'submitted',
        });

        for (const stu of studentsByClass[cls.id]) {
          const isHero = stu.id === 'stu_sec_4a_01';
          seedCounter += 1;
          const mTest = deterministicMark(seedCounter, isHero);
          seedCounter += 1;
          const mExam = deterministicMark(seedCounter, isHero);

          writer.set(db.doc(`schools/${sid}/assessments/${testId}/marks/${stu.id}`), {
            studentId: stu.id,
            score: mTest.score,
            absent: mTest.absent,
            enteredBy: enteredByUid,
            teacherOfRecord: teacherId,
            source: 'teacher',
          });
          writer.set(db.doc(`schools/${sid}/assessments/${examId}/marks/${stu.id}`), {
            studentId: stu.id,
            score: mExam.score,
            absent: mExam.absent,
            enteredBy: enteredByUid,
            teacherOfRecord: teacherId,
            source: 'teacher',
          });

          const scores = [];
          if (!mTest.absent && mTest.score !== null) scores.push(mTest.score);
          if (!mExam.absent && mExam.score !== null) scores.push(mExam.score);
          marksLookup.set(`${csId}:${stu.id}`, scores);
        }
      }
    }

    // Build subject groups for Sequence 1 draft report card generation
    for (const s of subjects) {
      if (s.parentSubjectId) continue;
      if (s.isCompositeParent) {
        subjectGroups.push({
          subjectId: s.id,
          subjectName: s.name,
          coefficient: s.coef,
          componentCsIds: [`cs_${cls.id}_sub_chem_th`, `cs_${cls.id}_sub_chem_pr`],
        });
      } else {
        subjectGroups.push({
          subjectId: s.id,
          subjectName: s.name,
          coefficient: s.coef,
          csId: `cs_${cls.id}_${s.id}`,
        });
      }
    }

    generateSeq1DraftReportCards({
      writer,
      schoolId: sid,
      schoolName,
      classDoc: cls,
      students: studentsByClass[cls.id],
      subjectGroups,
      marksLookup,
    });
  }

  // Realistic submitted attendance sessions (subjectTeacher model)
  const attSessions = [
    { id: 'att_sec_1', classId: 'cls_4a', subjectId: 'sub_math', date: '2026-10-14', startedBy: accounts.teacherMaths.uid, topic: 'Linear equations' },
    { id: 'att_sec_2', classId: 'cls_4a', subjectId: 'sub_eng', date: '2026-10-15', startedBy: accounts.schoolAdmin.uid, topic: 'Essay structure' },
    { id: 'att_sec_3', classId: 'cls_4b', subjectId: 'sub_math', date: '2026-10-15', startedBy: accounts.teacherMaths.uid, topic: 'Fractions and ratios' },
    { id: 'att_sec_4', classId: 'cls_5a', subjectId: 'sub_math', date: '2026-10-15', startedBy: accounts.teacherForm5.uid, topic: 'Quadratic graphs' },
  ];
  for (const sess of attSessions) {
    writer.set(db.doc(`schools/${sid}/attendanceSessions/${sess.id}`), {
      classId: sess.classId,
      subjectId: sess.subjectId,
      date: sess.date,
      startedBy: sess.startedBy,
      topic: sess.topic,
      status: 'submitted',
    });
    const roster = studentsByClass[sess.classId];
    roster.forEach((stu, idx) => {
      const status = idx === 2 ? 'absent' : idx === 5 ? 'late' : 'present';
      writer.set(db.doc(`schools/${sid}/attendanceSessions/${sess.id}/records/${stu.id}`), {
        studentId: stu.id,
        status,
      });
    });
  }

  // Guardian links (two students have TWO guardians: Brandon Achu & Daniel Bih)
  // Note: Mercy Bih is linked to parentMulti only, leaving her unused code BIHM2026 ready
  // for parentSecondary to redeem live in Demo Step 6!
  const guardianLinks = [
    { id: 'gl_sec_1', studentId: 'stu_sec_4a_01', parentUid: accounts.parentMulti.uid, relationship: 'Mother' },
    { id: 'gl_sec_2', studentId: 'stu_sec_4a_02', parentUid: accounts.parentSecondary.uid, relationship: 'Father' },
    { id: 'gl_sec_3', studentId: 'stu_sec_4a_02', parentUid: accounts.parentMulti.uid, relationship: 'Aunt' },
    { id: 'gl_sec_4', studentId: 'stu_sec_4b_01', parentUid: accounts.parentMulti.uid, relationship: 'Mother' },
    { id: 'gl_sec_5', studentId: 'stu_sec_4b_01', parentUid: accounts.parentSecondary.uid, relationship: 'Uncle' },
  ];
  for (const gl of guardianLinks) {
    writer.set(db.doc(`schools/${sid}/guardianLinks/${gl.id}`), {
      studentId: gl.studentId,
      parentUid: gl.parentUid,
      relationship: gl.relationship,
      status: 'active',
      createdBy: accounts.schoolAdmin.uid,
    });
  }

  // Memberships
  writer.set(db.doc(`schools/${sid}/members/${accounts.schoolAdmin.uid}`), {
    uid: accounts.schoolAdmin.uid,
    role: 'schoolAdmin',
    status: 'active',
    children: [],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.teacherMaths.uid}`), {
    uid: accounts.teacherMaths.uid,
    role: 'teacher',
    teacherId: 'tch_sec_1',
    status: 'active',
    children: [],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.teacherForm5.uid}`), {
    uid: accounts.teacherForm5.uid,
    role: 'teacher',
    teacherId: 'tch_sec_2',
    status: 'active',
    children: [],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.parentMulti.uid}`), {
    uid: accounts.parentMulti.uid,
    role: 'parent',
    status: 'active',
    children: ['stu_sec_4a_01', 'stu_sec_4a_02', 'stu_sec_4b_01'],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.parentSecondary.uid}`), {
    uid: accounts.parentSecondary.uid,
    role: 'parent',
    status: 'active',
    children: ['stu_sec_4a_02', 'stu_sec_4b_01'],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.student.uid}`), {
    uid: accounts.student.uid,
    role: 'student',
    studentId: 'stu_sec_4a_01',
    status: 'active',
    children: [],
  });

  // One pending parent search request for the Admin Dashboard
  writer.set(db.doc(`schools/${sid}/linkRequests/req_demo_1`), {
    parentUid: accounts.parentSecondary.uid,
    parentName: accounts.parentSecondary.displayName,
    studentName: 'Elvis Fon',
    classId: 'cls_4a',
    relationship: 'Guardian',
    status: 'pending',
    createdAt: nowTs,
  });

  // Seed audit log entry
  writer.set(db.doc(`schools/${sid}/auditLog/aud_seed_1`), {
    actorUid: accounts.schoolAdmin.uid,
    actorRole: 'schoolAdmin',
    action: 'reportCard.generateDrafts',
    entityPath: `schools/${sid}/reportCards`,
    after: { period: 'seq_1', count: 36, status: 'draft' },
    reason: 'Sequence 1 draft report cards generated awaiting publication',
    createdAt: nowTs,
  });
}

async function seedDemoPrimary(writer, nowTs, expiresAt) {
  const sid = 'demo-primary';
  const schoolName = 'Demo Primary School, Bamenda';

  writer.set(db.doc(`schools/${sid}`), {
    name: schoolName,
    status: 'active',
    createdAt: nowTs,
    sections: [{ type: 'primary', teachingModel: 'classTeacher' }],
    settings: {
      attendanceMode: 'optional',
      markVisibility: 'onSubmit',
      showRank: true,
      countedTypes: ['test', 'exam'],
    },
  });

  writer.set(db.doc(`schools/${sid}/years/${YEAR_2026.id}`), {
    label: YEAR_2026.label,
    startDate: YEAR_2026.startDate,
    endDate: YEAR_2026.endDate,
    status: YEAR_2026.status,
    terms: YEAR_2026.terms,
    sequences: YEAR_2026.sequences,
  });

  writer.set(db.doc(`schools/${sid}/levels/lvl_c5`), {
    sectionType: 'primary',
    name: 'Class 5',
    order: 5,
  });

  const classes = [
    { id: 'cls_p5a', levelId: 'lvl_c5', name: 'Class 5A', classTeacherId: 'tch_pri_1' },
    { id: 'cls_p5b', levelId: 'lvl_c5', name: 'Class 5B', classTeacherId: 'tch_pri_2' },
  ];
  for (const cls of classes) {
    writer.set(db.doc(`schools/${sid}/classes/${cls.id}`), {
      levelId: cls.levelId,
      name: cls.name,
      classTeacherId: cls.classTeacherId,
    });
  }

  const subjects = [
    { id: 'sub_p_eng', name: 'English', coef: 2 },
    { id: 'sub_p_math', name: 'Maths', coef: 2 },
    { id: 'sub_p_sci', name: 'Science', coef: 1 },
    { id: 'sub_p_soc', name: 'Social Studies', coef: 1 },
    { id: 'sub_p_fr', name: 'French', coef: 1 },
  ];
  for (const s of subjects) {
    writer.set(db.doc(`schools/${sid}/subjects/${s.id}`), { name: s.name });
  }

  // Class teachers for 5A and 5B + specialist French teacher override in 5B
  const teachers = [
    { id: 'tch_pri_1', firstName: 'Grace', lastName: 'Neba', email: accounts.teacherPrimary.email, accountUid: accounts.teacherPrimary.uid },
    { id: 'tch_pri_2', firstName: 'Peter', lastName: 'Fru', email: 'peter.fru@daskuul.demo' },
    { id: 'tch_pri_3', firstName: 'Claire', lastName: 'Ndong', email: 'claire.ndong@daskuul.demo' },
  ];
  for (const t of teachers) {
    writer.set(db.doc(`schools/${sid}/teachers/${t.id}`), {
      firstName: t.firstName,
      lastName: t.lastName,
      email: t.email,
      ...(t.accountUid ? { accountUid: t.accountUid } : {}),
      status: 'active',
    });
  }

  // 15 pupils per class = 30 + unused link code per pupil
  const studentsByClass = {};
  for (const cls of classes) {
    const roster = PRIMARY_ROSTERS[cls.id];
    const tag = cls.id === 'cls_p5a' ? '5A' : '5B';
    studentsByClass[cls.id] = roster.map(([firstName, lastName, dob, gender, code], i) => {
      const idx = String(i + 1).padStart(2, '0');
      const id = `stu_pri_${tag.toLowerCase()}_${idx}`;
      const matricule = `DPS26-${tag}${idx}`;
      writer.set(db.doc(`schools/${sid}/students/${id}`), {
        firstName,
        lastName,
        dob,
        gender,
        matricule,
        classId: cls.id,
        status: 'active',
      });
      writer.set(db.doc(`schools/${sid}/linkCodes/${code}`), {
        code,
        studentId: id,
        expiresAt,
        usedBy: null,
        revoked: false,
      });
      return { id, firstName, lastName, dob, gender, matricule, classId: cls.id };
    });
  }

  // Class-subjects (specialist French override in Class 5B) + Sequence 1 marks & draft report cards
  let seedCounter = 211;
  for (const cls of classes) {
    const marksLookup = new Map();
    const subjectGroups = [];

    for (const s of subjects) {
      const csId = `cs_${cls.id}_${s.id}`;
      const teacherId =
        cls.id === 'cls_p5b' && s.id === 'sub_p_fr' ? 'tch_pri_3' : cls.classTeacherId;
      writer.set(db.doc(`schools/${sid}/classSubjects/${csId}`), {
        classId: cls.id,
        subjectId: s.id,
        teacherId,
        coefficient: s.coef,
        yearId: YEAR_2026.id,
      });

      const testId = `asm_s1_${cls.id}_${s.id}_test`;
      const examId = `asm_s1_${cls.id}_${s.id}_exam`;
      const enteredByUid =
        teacherId === 'tch_pri_1' ? accounts.teacherPrimary.uid : accounts.schoolAdmin.uid;

      writer.set(db.doc(`schools/${sid}/assessments/${testId}`), {
        classSubjectId: csId,
        sequenceId: 'seq_1',
        type: 'test',
        title: 'Sequence 1 Test',
        date: '2026-10-09',
        status: 'submitted',
      });
      writer.set(db.doc(`schools/${sid}/assessments/${examId}`), {
        classSubjectId: csId,
        sequenceId: 'seq_1',
        type: 'exam',
        title: 'Sequence 1 Exam',
        date: '2026-10-16',
        status: 'submitted',
      });

      for (const stu of studentsByClass[cls.id]) {
        seedCounter += 1;
        const mTest = deterministicMark(seedCounter);
        seedCounter += 1;
        const mExam = deterministicMark(seedCounter);

        writer.set(db.doc(`schools/${sid}/assessments/${testId}/marks/${stu.id}`), {
          studentId: stu.id,
          score: mTest.score,
          absent: mTest.absent,
          enteredBy: enteredByUid,
          teacherOfRecord: teacherId,
          source: 'teacher',
        });
        writer.set(db.doc(`schools/${sid}/assessments/${examId}/marks/${stu.id}`), {
          studentId: stu.id,
          score: mExam.score,
          absent: mExam.absent,
          enteredBy: enteredByUid,
          teacherOfRecord: teacherId,
          source: 'teacher',
        });

        const scores = [];
        if (!mTest.absent && mTest.score !== null) scores.push(mTest.score);
        if (!mExam.absent && mExam.score !== null) scores.push(mExam.score);
        marksLookup.set(`${csId}:${stu.id}`, scores);
      }

      subjectGroups.push({
        subjectId: s.id,
        subjectName: s.name,
        coefficient: s.coef,
        csId,
      });
    }

    generateSeq1DraftReportCards({
      writer,
      schoolId: sid,
      schoolName,
      classDoc: cls,
      students: studentsByClass[cls.id],
      subjectGroups,
      marksLookup,
    });
  }

  // Daily classTeacher attendance sessions (no subjectId)
  for (const [sessId, clsId, startedBy] of [
    ['att_pri_1', 'cls_p5a', accounts.teacherPrimary.uid],
    ['att_pri_2', 'cls_p5b', accounts.schoolAdmin.uid],
  ]) {
    writer.set(db.doc(`schools/${sid}/attendanceSessions/${sessId}`), {
      classId: clsId,
      date: '2026-10-15',
      startedBy,
      status: 'submitted',
    });
    studentsByClass[clsId].forEach((stu, idx) => {
      writer.set(db.doc(`schools/${sid}/attendanceSessions/${sessId}/records/${stu.id}`), {
        studentId: stu.id,
        status: idx === 3 ? 'absent' : 'present',
      });
    });
  }

  // Multi-school parent guardian link in Primary (Blessing Bih, Class 5A)
  writer.set(db.doc(`schools/${sid}/guardianLinks/gl_pri_1`), {
    studentId: 'stu_pri_5a_01',
    parentUid: accounts.parentMulti.uid,
    relationship: 'Mother',
    status: 'active',
    createdBy: accounts.schoolAdmin.uid,
  });

  // Memberships
  writer.set(db.doc(`schools/${sid}/members/${accounts.schoolAdmin.uid}`), {
    uid: accounts.schoolAdmin.uid,
    role: 'schoolAdmin',
    status: 'active',
    children: [],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.teacherPrimary.uid}`), {
    uid: accounts.teacherPrimary.uid,
    role: 'teacher',
    teacherId: 'tch_pri_1',
    status: 'active',
    children: [],
  });
  writer.set(db.doc(`schools/${sid}/members/${accounts.parentMulti.uid}`), {
    uid: accounts.parentMulti.uid,
    role: 'parent',
    status: 'active',
    children: ['stu_pri_5a_01'],
  });

  writer.set(db.doc(`schools/${sid}/auditLog/aud_seed_1`), {
    actorUid: accounts.schoolAdmin.uid,
    actorRole: 'schoolAdmin',
    action: 'reportCard.generateDrafts',
    entityPath: `schools/${sid}/reportCards`,
    after: { period: 'seq_1', count: 30, status: 'draft' },
    reason: 'Sequence 1 draft report cards generated awaiting publication',
    createdAt: nowTs,
  });
}

async function main() {
  console.log(`Seeding Daskuul prototype (${useEmulator ? 'EMULATOR' : 'LIVE'}) project="${projectId}"...`);

  if (cleanBeforeSeed) {
    console.log('Cleaning existing demo-secondary and demo-primary trees...');
    await db.recursiveDelete(db.doc('schools/demo-secondary'));
    await db.recursiveDelete(db.doc('schools/demo-primary'));
  }

  if (skipAuth) {
    console.log('Skipping Firebase Auth user upsert (--firestore-only).');
  } else {
    try {
      await upsertDemoAuthUsers();
    } catch (err) {
      const msg = String(err?.message || err);
      if (
        msg.includes('CONFIGURATION_NOT_FOUND') ||
        msg.includes('identitytoolkit') ||
        msg.includes('auth/configuration-not-found')
      ) {
        console.warn(
          'WARN: Firebase Auth is not initialized on this project yet; continuing to seed Firestore data. Re-run seed after enabling Auth providers in the Firebase Console to create the 8 Auth logins.'
        );
      } else {
        throw err;
      }
    }
  }

  const nowTs = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const writer = new ChunkedWriter(db);

  await seedUsersCollection(writer);
  await seedDemoSecondary(writer, nowTs, expiresAt);
  await seedDemoPrimary(writer, nowTs, expiresAt);

  const totalWrites = await writer.commitAll();
  console.log(`Seed complete: ${totalWrites} Firestore documents written across 2 schools.`);
  console.log('  - demo-secondary: 3 classes (36 students), 8 teachers, 7 subjects (Chemistry composite), Seq 1 marks + 36 draft report cards, Seq 2 empty.');
  console.log('  - demo-primary:   2 classes (30 pupils), 3 teachers (French override in 5B), 5 subjects, Seq 1 marks + 30 draft report cards, Seq 2 empty.');
  console.log('  - Unused link codes generated for all 66 students (e.g. BIHM2026 for Mercy Bih, BLES2026 for Blessing Bih).');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
