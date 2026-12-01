import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');
const templatePath = resolve(__dirname, 'accounts.template.json');
const passwordsPath = resolve(__dirname, 'passwords.json');
const adminEnvPath = resolve(repoRoot, 'admin/.env.local');
const flutterDefinesPath = resolve(repoRoot, 'daskuul-app/dart_defines.local.json');

const force = process.argv.includes('--force');

function generatePassword() {
  // 16+ char URL-safe alphanumeric secret, generated locally only
  return `Dk!${randomBytes(10).toString('base64url')}`;
}

const template = JSON.parse(readFileSync(templatePath, 'utf8'));
let accounts;

if (existsSync(passwordsPath) && !force) {
  accounts = JSON.parse(readFileSync(passwordsPath, 'utf8'));
  // Fill any missing keys or blank passwords without overwriting existing ones
  for (const [key, entry] of Object.entries(template)) {
    if (!accounts[key]) {
      accounts[key] = { ...entry, password: generatePassword() };
    } else if (!accounts[key].password) {
      accounts[key].password = generatePassword();
    }
  }
} else {
  accounts = {};
  for (const [key, entry] of Object.entries(template)) {
    accounts[key] = { ...entry, password: generatePassword() };
  }
}

// 1. Write git-ignored platform/firebase/seed/passwords.json
writeFileSync(passwordsPath, `${JSON.stringify(accounts, null, 2)}\n`, 'utf8');

// 2. Sync demo credentials into git-ignored admin/.env.local (preserving existing VITE_FIREBASE_* vars)
const existingEnv = existsSync(adminEnvPath) ? readFileSync(adminEnvPath, 'utf8') : '';
const keptLines = existingEnv
  .split(/\r?\n/)
  .filter((line) => line.trim().length > 0 && !line.startsWith('VITE_DEMO_'));

const adminDemoCreds = {
  schoolAdmin: accounts.schoolAdmin.password,
  platformAdmin: accounts.platformAdmin.password,
};

const envLines = [
  ...keptLines,
  'VITE_DEMO_TRY_AS_ENABLED=true',
  `VITE_DEMO_PASSWORDS_JSON=${JSON.stringify(adminDemoCreds)}`,
];
writeFileSync(adminEnvPath, `${envLines.join('\n')}\n`, 'utf8');

// 3. Sync mobile demo credentials into git-ignored daskuul-app/dart_defines.local.json
const existingDefines = existsSync(flutterDefinesPath)
  ? JSON.parse(readFileSync(flutterDefinesPath, 'utf8'))
  : {};

const flutterDefines = {
  ...existingDefines,
  DEMO_TRY_AS_ENABLED: 'true',
  DEMO_PW_TEACHER_MATHS: accounts.teacherMaths.password,
  DEMO_PW_TEACHER_FORM5: accounts.teacherForm5.password,
  DEMO_PW_TEACHER_PRIMARY: accounts.teacherPrimary.password,
  DEMO_PW_PARENT_MULTI: accounts.parentMulti.password,
  DEMO_PW_PARENT_SECONDARY: accounts.parentSecondary.password,
  DEMO_PW_STUDENT: accounts.student.password,
};
writeFileSync(flutterDefinesPath, `${JSON.stringify(flutterDefines, null, 2)}\n`, 'utf8');

console.log('Initialized local git-ignored demo password files:');
console.log(`  - ${passwordsPath}`);
console.log(`  - ${adminEnvPath}`);
console.log(`  - ${flutterDefinesPath}`);
console.log('None of these files are tracked by git.');
