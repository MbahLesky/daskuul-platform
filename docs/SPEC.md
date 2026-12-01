# Design Brief and Screen Prompts: School Platform Prototype

For Google Stitch or Figma. Source of truth: Specification v0.2 and the Agent Build Pack.

## 0. How to Use This

1. Create one Stitch project. Paste the master prompt (section 1) first. If your tool accepts file attachments, attach this document as well; if not, the master prompt is enough.
2. Generate two anchor screens first: **T01 Teacher home** (mobile) and **A08 Dashboard** (web). Iterate until colours, type and spacing look right. Everything else must inherit from these.
3. Then paste the screen prompts (sections 3 and 4) one at a time. Do not ask for all screens in one prompt; quality drops and styles drift.
4. Build the **Priority 1** screens first (they cover the nine-step demo). Add Priority 2 only if time allows.
5. Link the screens into clickable flows using section 6, then export screens and tokens to `/design` for the coding agent.
6. If you use Figma instead, paste the same prompts into Figma Make, then convert the result into components, text styles and variables (section 5).

Sizes: mobile 390 x 844 (Android), web 1440 x 900. Light theme first; dark variants are generated last. All data is fictional.

Honest note: AI design tools produce plausible but generic screens and often ignore exact colours or hierarchy. Check every screen against the checklist in section 7 before you accept it.

## 1. Master Prompt (paste first)

```text
Design a mobile app and a web dashboard for a school platform used by Anglophone schools in Cameroon. Users: school administrators (web), teachers and parents (Android phones). The product makes daily school tasks fast and trustworthy: taking attendance, entering marks, viewing results, and publishing report cards. Many users have low-end phones and unreliable internet.

Tone: calm, clear, professional and friendly. Not childish, not cold corporate. No stock photos, no illustrations of children, no gradients, no neon, no heavy shadows.

Theme: light first. Colours: background #F7F9FC, surface #FFFFFF, border #DDE3EE, text #101828, muted text #475467, primary blue #1E4FD8 (hover #1A42B5, soft tint #E8EEFD, disabled #A9BDF0). Status only: success green #15803D, warning amber #B45309, error red #B42318. Blue marks actions and active states only. Dark variant later: background #0B1220, surface #121B2E, border #24304A, text #E6EBF5, muted #9AA7C0, primary #6C93FF.

Typography: Plus Jakarta Sans for headings (600 and 700), Inter for body and UI (400, 500, 600), tabular numerals for every mark. Body 16px minimum, never below 14px. Heading sizes 32, 24, 20, 18.

Layout: 8px spacing grid. Radius 8 for inputs and buttons, 12 for cards. Touch targets at least 48px. One primary action per screen. Large numerals for marks. Status chips: Draft (muted), Submitted (blue), Published (green), Overdue (red), Not started (muted outline). Attendance colours: Present green, Absent red, Late amber, Excused muted. Simple outline icons, consistent stroke.

Mobile screens show a small connectivity badge at the top: Saved, Syncing or Offline. Web uses a left sidebar with the school switcher at the top. Every list has an empty state that says what to do next. Keep screens uncluttered and readable at arm's length on a cheap phone.

Content is fictional. Placeholder wordmark: 'Platform name'. School: Demo Secondary School, Bamenda. Class: Form 4A. Teacher: Mr. Tabe. Students: Bih Mercy, Achu Brandon, Fon Elvis, Nche Grace, Tabe Collins, Neba Joy. Subjects: Mathematics, English, Physics, Chemistry. Assessment: Test 1, out of 20.
```

## 2. Screen Inventory

**Priority 1 (needed for the demo):** M01, M02, M03, T01, T02, T03, T07, T08, P01, P03, P04, P06, A02, A08, A09, A11, A12, A13, A15.

**Priority 2:** T05, T06, P02, P05, A01, A10, A14, A16, A17, A18, dark variants, offline variants.

## 3. Mobile Screen Prompts (390 x 844)

**M01 Sign in (P1)**

```text
Sign-in screen. Placeholder wordmark at top. Headline 'Sign in'. Primary button 'Continue with Google'. A divider labelled 'or', then email and password fields, a 'Sign in' button, and a text link 'Forgot password?'. At the bottom a muted section 'Demo mode' with three secondary buttons: 'Try as Admin', 'Try as Teacher', 'Try as Parent'. Light theme.
```

**M02 Onboarding (P1)**

```text
Two-step onboarding. Step 1: 'Who are you?' with three large selectable cards: Teacher, Parent or guardian, Student. Step 2: 'Enter your code' with a large 8-character code input, helper text 'Your school gave you this code', a primary 'Continue' button and a text link 'No code? Find my school'. Show a step indicator.
```

**M03 School switcher (P1)**

```text
A bottom sheet over the teacher home screen listing two schools: 'Demo Secondary School, Bamenda' with a Teacher chip and a checkmark, and 'Demo Primary School, Bamenda' with a Parent chip. A close handle at the top. Clear, large tap rows.
```

**T01 Teacher home (P1, anchor screen)**

```text
Teacher home. Top bar: school name with a switcher chevron, and the Saved badge. Greeting 'Good morning, Mr. Tabe'. A card 'Today' with the date. Section 'My classes' with three rows: Form 4A Mathematics, Form 4B Mathematics, Form 5A Mathematics; each row has two small actions: 'Attendance' and 'Marks'. Section 'To do' with an amber chip 'Sequence 2 marks due in 6 days'. Bottom navigation: Home, Attendance, Marks, Profile.
```

**T02 Start attendance (P1)**

```text
Start attendance session. Selected class and subject 'Form 4A, Mathematics'. Date and time prefilled 'Today, 08:00'. Optional text field 'Topic covered (one line)'. Large primary button 'Start session'. Also design a variant for primary school teachers: one big card 'Take today's attendance for Class 5A' with a single button.
```

**T03 Attendance marking (P1)**

```text
Attendance list for Form 4A Mathematics. Twelve students alphabetical, each row with initials avatar, name and a status chip defaulting to 'Present' in green. Tapping a chip opens options: Present, Absent, Late, Excused. Show three students changed: one Absent (red), one Late (amber), one Excused (muted). A secondary button 'Mark all present'. A sticky bottom bar with the count 'Present 9, Absent 1, Late 1, Excused 1' and a primary 'Submit attendance' button. Saved badge at top.
```

**T07 Marks entry grid (P1)**

```text
Marks entry. Header: 'Form 4A, Mathematics, Test 1, Sequence 2, out of 20' and a Draft chip. Progress 'Eight of twelve entered'. List rows: student name, a large numeric input, and an 'ABS' toggle. Show filled values like 14, 17.5, 9, one row with ABS on, and one invalid row with 23 and the error text 'Maximum is 20'. Sticky bottom: secondary 'Save draft' and primary 'Submit marks'. Large numerals, one-handed use.
```

**T08 Submit confirmation (P1)**

```text
Bottom sheet over the marks screen. Title 'Submit marks?'. Body: 'Submitting locks these marks. Parents will see them right away. Only the school admin can unlock them.' Buttons: 'Cancel' and primary 'Submit and lock'. Also design an offline variant that says 'You are offline. Your marks will sync when you are back online.'
```

**P01 Link a child (P1)**

```text
Parent screen 'Link your child'. Large code input, helper text 'Get this code from your child's school', primary 'Link', secondary text button 'Search for my child instead'. Also design the success state: a card showing 'Bih Mercy, Form 4A, Demo Secondary School' with a green 'Linked' chip and a button 'View marks'.
```

**P03 Child home (P1)**

```text
Parent view of one child. Header: child name 'Bih Mercy', 'Form 4A, Demo Secondary School', with a child switcher. Tabs: Overview, Marks, Attendance, Report card. Overview: card 'Latest marks' with rows 'Mathematics, Test 1: 14 / 20, just now' and 'English, Test 1: 12 / 20, yesterday'; card 'Attendance this term: 92% present'; an info banner 'Report card not published yet'. The parent must reach marks in three taps from opening the app.
```

**P04 Marks by subject (P1)**

```text
Marks tab for the child. A list of subjects (Mathematics, English, Physics, Chemistry), each showing the latest mark in large numerals and a small chip with the sequence. Tapping a subject expands the assessments: Test 1, Exam, with dates. Show one mark that just arrived with a 'New' chip.
```

**P06 Report card (P1)**

```text
Report card screen, published state. School header, student block (name, class, Term 1, Sequence 1). A table: Subject, Mark out of 20, Coefficient, Weighted mark, for Mathematics, English, Physics, Chemistry. Below: Average 12.43 out of 20, Remark 'Good', comments from the class teacher and the principal. Button 'Download PDF'. Also design the unpublished state: a calm empty state with a calendar icon, 'Not published yet', and 'Your school will publish report cards on 15 December'.
```

**Priority 2 (one line each)**

- **T05 Assessments list:** list of tests and exams with status chips Draft, Submitted, Unlocked and a '+ New' button.
- **T06 Create assessment:** type (Quiz, Test, Exam), title, date, sequence defaulting to current, out of 20.
- **P02 Children list:** two children, one in each school, with school names and class.
- **P05 Attendance history:** month calendar with coloured days and a summary of present, absent, late.
- **Settings:** theme switch (Light, Dark, System), language English, sign out.

## 4. Web Admin Screen Prompts (1440 x 900)

**A02 Setup wizard, academic year step (P1)**

```text
School setup wizard. Left vertical stepper with six steps: 1 School, 2 Academic year, 3 Classes, 4 Subjects, 5 Import people, 6 Assign teachers. Step 2 is active. Main form: Year label '2026/2027'; three term cards (Term 1, Term 2, Term 3) each with start and end dates and a list of sequences (Sequence 1, Sequence 2) with fields for start date, end date, mark deadline and report publish date, and a '+ Add sequence' link. Footer: 'Back' and primary 'Save and continue'. Light theme, generous spacing.
```

**A08 Dashboard (P1, anchor screen)**

```text
School admin dashboard. Left sidebar: school switcher on top, then Dashboard, Users, Classes and subjects, Marks, Report cards, Attendance, Reports, Settings, Audit log. Top bar with search and the admin's avatar. Four KPI cards: Students 36, Teachers 8, Attendance today '3 of 3 sessions submitted', Marks submitted '62%'. Main: a matrix table of classes (rows: Form 4A, Form 4B, Form 5A) by subjects (columns: Maths, English, Physics, Chemistry) with status chips Not started, Draft, Submitted, Overdue. Right panel 'Needs attention' with an overdue item and two pending parent link requests. Live-updating feel: a small 'Live' indicator.
```

**A09 Users and link codes (P1)**

```text
Students table. Toolbar: search, class filter, 'Import CSV' secondary button, 'Export link codes' secondary button. Columns: Name, Class, Matricule, Guardians (count), Status, Link code with a 'Generate' button or the code and a 'Copy' action. Row click opens a right-side drawer with student details, guardians, and 'Revoke link'. Tabs on top: Students, Teachers, Parents, Link requests.
```

**A11 Marks overview and admin entry (P1)**

```text
Marks screen: a table of assessments with columns Class, Subject, Teacher, Assessment, Status chip (Draft, Submitted, Unlocked, Overdue), Entered. Row actions: 'View', 'Unlock'. Show two modals. Modal 1 'Unlock marks': warning text and a required Reason field. Modal 2 'Enter marks on behalf of a teacher': teacher shown read-only, required reason dropdown (Illness, No device or connectivity, Workload, Other) with a note field, a marks grid, and a banner 'These marks will be labelled Entered by admin'. Primary 'Save marks'.
```

**A12 Report cards (P1)**

```text
Report cards screen. Top selectors: Class 'Form 4A', Period 'Term 1, Sequence 1', button 'Generate'. Results table: Rank, Student, Average out of 20, Remark, Status chip 'Draft', and a checkbox per row. Toolbar: 'Preview', 'Download PDF', and primary 'Approve and publish'. Show the publish confirmation modal: 'Parents will see these report cards immediately. Published report cards cannot be edited; corrections create a new version.' Buttons Cancel and Publish.
```

**A13 Report card layout, A4 print preview (P1)**

```text
A4 report card preview inside the dashboard. School header with logo placeholder, name 'Demo Secondary School, Bamenda', title 'Report Card', student block (name, class, Term 1, Sequence 1, academic year 2026/2027). Table: Subject, Mark /20, Coefficient, Weighted mark, Remark. Below: Average 12.43 /20, Class rank 2 of 12, Class average 11.52. Comments from class teacher and principal. Signature lines. Footer: Version 1, published date. Clean, printable, black text on white, blue only for headings and the table header line.
```

**A15 CSV import (P1)**

```text
CSV import wizard for students. Four steps shown at the top: 1 Download template, 2 Upload, 3 Preview, 4 Result. Show step 3: a table preview of 12 rows with three rows highlighted red and error text in a 'Problem' column such as 'Class not found' and 'Missing date of birth', a summary 'Nine valid rows, three with problems', buttons 'Back', secondary 'Download error report', primary 'Import valid rows'.
```

**Priority 2 (one line each)**

- **A01 Register school:** short form (school name, sections, contact) and a pending-approval confirmation state.
- **A10 Classes and subjects:** grid of class-subjects with teacher select and coefficient input.
- **A14 Attendance live:** class and date filters, list of sessions with submitted counts, drill-in to the register.
- **A16 Settings:** attendance mode (Off, Optional, Required), mark visibility (On submit, On publish), show rank toggle, counted assessment types.
- **A17 Audit log:** read-only table with actor, action, entity, before and after, reason, time; filters.
- **A18 Platform admin schools:** table of schools with status chips Pending, Active, Suspended and Approve or Suspend actions.

## 5. Figma Setup (if you build there)

- Create colour styles and variables from the master prompt, named by role (Background, Surface, Border, Text, Primary, Success, Warning, Error), with light and dark modes.
- Text styles: Heading 32, 24, 20, 18 (Plus Jakarta Sans), Body L, M, S and Caption (Inter). Turn on tabular numbers for marks.
- Spacing variables: 4, 8, 16, 24, 32, 48. Apply auto layout everywhere.
- Components: Button (primary, secondary, ghost; default, pressed, disabled), Input, Status chip, List row, Card, Bottom sheet, Modal, Table row, Sync badge, Bottom navigation, Sidebar.
- Never use raw hex values on screens; use styles and variables only.

## 6. Clickable Flows (link these)

1. **Teacher attendance:** M01 (Try as Teacher) to T01 to T02 to T03 to a success toast and back to T01.
2. **Teacher marks:** T01 to marks entry T07 to T08 to a Submitted state of T07 with a Submitted chip and a lock icon.
3. **Parent:** M01 (Try as Parent) to M02 or P01 to P03 to P04, showing a new mark arriving.
4. **Parent report card:** P03 to the Report card tab, both states of P06.
5. **Admin setup:** A02 steps leading to A15 and then A08.
6. **Admin marks and publishing:** A08 to A11 (unlock and admin entry modals) to A12 to A13, then to P06 published state.

## 7. Review Checklist (before accepting a screen)

- Colours match the tokens; blue is used only for actions and active states.
- Body text is 16px or larger; marks use large tabular numerals.
- Touch targets are at least 48px; the primary action is obvious and there is only one.
- Status is never shown by colour alone (chips carry labels).
- Offline or Saved badge appears on every mobile screen; empty states say what to do next.
- A parent reaches a child's marks in three taps.
- Text still fits when it grows by about 20% (French later).
- No stock photos, no children illustrations, no gradients, no real names or data.
- Dark variants keep the same hierarchy and contrast.

## 8. Export and Handoff

- Save the final screens as images and, if the tool allows, the generated code or the Figma file link in `/design`.
- Save the tokens (section 1 of this document and section 3 of the Agent Build Pack) as one source of truth.
- Give the coding agent the screen images together with the Agent Build Pack; tell it that the pack wins if a screen conflicts with a rule.
