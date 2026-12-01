# Build prompts (paste one at a time, in order)

Run the acceptance line after each prompt, commit, and only then paste the next. Never stack prompts. If the agent drifts, start a fresh session and paste P0 again; the files hold the memory, not the chat.

## P0. Kickoff (paste first, then reply 'go' if the summary is right)

```text
You are building the prototype described in platform/docs/AGENT_CONTEXT.md.

Before writing any code:
1. Read AGENTS.md, platform/docs/AGENT_CONTEXT.md and platform/design/SCREENS.md (and platform/docs/SPEC.md if it exists), then open and study every image (and/or html code file) in platform/design/mobile and platform/design/web.
2. Reply with a summary of at most 20 lines: the stack, the folder layout you will create, the nine demo steps, the screens you will build first, any conflicts you found between the screenshots and AGENT_CONTEXT.md, and any assumption you need me to confirm.
3. Do not create files or write code yet. Wait for me to reply 'go'.
```

## P1. Foundations

```text
Read AGENTS.md and platform/docs/AGENT_CONTEXT.md. Create the folders daskuul-app and admin, and set up platform/firebase. In daskuul-app run flutter create with the project name daskuul_app (Android only) and set the Android applicationId to com.daskuul.app. In admin set up Vite, React, TypeScript strict and Tailwind. Create one tokens source from platform/design/tokens.md and derive the Flutter theme and the Tailwind config from it. Bundle Plus Jakarta Sans and Inter as local assets in both projects. Add a strings file in each, light and dark theme switching, Firebase Authentication (Google and email/password), Firestore with offline persistence in the app, sign-in screens, membership discovery (collection group query on members) and the school switcher shell. Add the Firebase emulator config in platform/firebase.
Acceptance: both apps run against the emulator, sign-in works, the theme switches, fonts load with no network.
```

## P2. Data model and rules

```text
Implement section 5 of platform/docs/AGENT_CONTEXT.md as TypeScript types (admin) and Dart models (daskuul-app). Write platform/firebase/firestore.rules and firestore.indexes.json per section 6, and the rules tests in platform/firebase/rules-tests for all eight cases.
Acceptance: all rules tests pass in the emulator.
```

## P3. Grading engine

```text
Implement section 7 of platform/docs/AGENT_CONTEXT.md in admin/src/engine as pure functions with Vitest tests for every listed case, including rounding and remark boundaries.
Acceptance: all tests pass; no floating-point rounding bugs.
```

## P4. Admin web: setup and CSV

```text
Build the six-step setup wizard and the CSV import flow (students, teachers, assignments and coefficients, marks, promotion list) in admin, with templates, preview, row errors, duplicate detection and a result report. Add the exports listed in section 8. Follow the screens in platform/design/web.
Acceptance: a school can be set up from empty and loaded from a CSV; invalid rows show clear reasons.
```

## P5. Admin web: operations

```text
Build the live dashboard, users and link codes, marks list with unlock and admin entry on behalf, attendance view, report card generate/preview/publish with versioned snapshots, PDF export, settings, and the audit log in admin. Every write that changes marks, attendance, status or publication also writes an auditLog entry. Follow the screens in platform/design/web.
Acceptance: demo steps 2, 3, 7, 8 and 9 work.
```

## P6. Flutter: teacher

```text
In daskuul-app build onboarding (role and code), the school switcher, teacher home, attendance sessions for both teaching models, assessment creation and the marks grid with submit and lock, and the sync badge. Follow the screens in platform/design/mobile. Test in airplane mode.
Acceptance: demo steps 4 and 5 work online and offline.
```

## P7. Flutter: parent and student

```text
In daskuul-app build the link-code flow, the search request, the children list, child home, live marks, attendance history and the published report card, with the school switcher for multi-school parents. Follow the screens in platform/design/mobile.
Acceptance: demo step 6 works; a parent never sees another child's data or an unpublished report card.
```

## P8. Seed, demo mode, rehearsal

```text
Write the seed script from section 9 of platform/docs/AGENT_CONTEXT.md in platform/firebase/seed and the one-tap 'Try as' demo sign-in. Run the nine-step demo script end to end, fix failures, build the Android APK, and write a one-page rehearsal checklist in platform/docs/REHEARSAL.md.
Acceptance: all nine steps pass on a real phone, including an airplane-mode test.
```
