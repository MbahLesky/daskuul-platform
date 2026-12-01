# Daskuul Seed Scripts

Populates the fictional demo schools, accounts, Sequence 1 marks & draft report cards, empty Sequence 2, and unused student link codes described in `platform/docs/AGENT_CONTEXT.md` §9.

## Setup (one-time per machine)

Run from `platform/firebase`:

```bash
npm run seed:init-passwords
```

This generates random local passwords into three **git-ignored** files (never committed):
- `platform/firebase/seed/passwords.json`
- `admin/.env.local` (enables web `Try as` buttons)
- `daskuul-app/dart_defines.local.json` (enables mobile `Try as` buttons via `--dart-define-from-file=dart_defines.local.json`)

## Seed Commands

From `platform/firebase`:

- **Local emulators** (requires `npm run emulators` running):
  ```bash
  npm run seed:emulator
  ```
- **Live Firebase project** (requires `GOOGLE_APPLICATION_CREDENTIALS` pointing to a git-ignored service account JSON):
  ```bash
  node seed/seed.mjs --clean --project <FIREBASE_PROJECT_ID>
  ```

Pass `--clean` to delete and recreate `schools/demo-secondary` and `schools/demo-primary` cleanly before a demo.
