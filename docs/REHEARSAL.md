# Daskuul Prototype: One-Page Demo Rehearsal Checklist

A 10-minute pre-flight and live walkthrough for showing Daskuul to schools on a **laptop (Web Admin)** and a **real Android phone (`daskuul-app`)**.

---

## 1. Pre-Demo Setup (5 minutes before)

1. **Generate local demo passwords (git-ignored, never committed):**
   ```powershell
   cd platform/firebase
   npm run seed:init-passwords
   ```
   Creates `platform/firebase/seed/passwords.json`, `admin/.env.local`, and `daskuul-app/dart_defines.local.json`.
2. **Reset & seed demo data** (use `--clean` to wipe previous rehearsal edits):
   - **Live Firebase project (real phone over mobile data/Wi-Fi):**
     ```powershell
     $env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\serviceAccount.json"
     node seed/seed.mjs --clean --project <YOUR_FIREBASE_PROJECT_ID>
     ```
   - **Local emulators (offline / laptop-only rehearsal):**
     Start `npm run emulators` in one terminal, then run `npm run seed:emulator` in another.
3. **Verify the web admin dashboard** (`admin`): `npm run dev` (or deployed Firebase Hosting URL). Confirm **`Demo mode`** shows **Try as School Admin** and **Try as Platform Admin**.
4. **Install the Android APK on the demo phone** (`daskuul-app/build/app/outputs/flutter-apk/app-release.apk`, built with `--dart-define-from-file=dart_defines.local.json`). Open once online so fonts & Firestore cache warm up.
5. **Keep handy:**
   - Featured student: **Mercy Bih** (`Form 4A`, `Demo Secondary School, Bamenda`), unused link code **`BIHM2026`**.
   - Sample CSV files ready on laptop Desktop (exportable templates from `Import & Export`, including accented names like `Élodie Mbah`).

---

## 2. Live 9-Step Demo Script

| Step | Surface & Account | Action to Perform | What to Point Out (Live Proof) |
|---|---|---|---|
| **1. Register & Approve** | **Laptop** (`Try as School Admin` -> `Try as Platform Admin`) | Register a new school (`pending`). Switch to Platform Admin (`All schools`) and click **Approve**. | Pending schools block writes until approved (`status: active`). |
| **2. Academic Setup** | **Laptop** (`School Admin` -> `Classes & setup`) | Walk through the 6-step wizard: teaching model per section, `2026/2027` year (3 terms, 6 sequences, deadlines), levels, classes, subjects + coefficients. | Supports both Primary (`classTeacher`) and Secondary (`subjectTeacher`) in one platform. |
| **3. CSV Import & Assign** | **Laptop** (`Import & Export` / Wizard Step 5–6) | Download template, upload CSV (include 1 intentional bad row to show row-level errors), confirm valid rows, assign teachers to class-subjects. | Duplicates caught automatically; clear row errors before anything writes. |
| **4. Live Attendance** | **Phone** (`Try as Teacher · Secondary Maths`) + **Laptop** (`Dashboard`) | Start `Form 4A · Mathematics` attendance, add topic (`Simultaneous equations`), mark 1 student `Absent`, tap **Submit**. *(Bonus: switch to `Try as Teacher · Primary Class 5A` to show 1-tap daily register.)* | Laptop Dashboard updates **live**; status badge turns green `Saved`. |
| **5. Marks & Lock** | **Phone** (`Try as Teacher · Secondary Maths`) | Open `Marks` -> `+ New` (`Test 1`, Sequence 2). Try typing `23` (rejected: `Maximum is 20`). Enter `14` for **Mercy Bih**, `0` for Brandon, tap `ABS` on Elvis. Tap **Submit marks** -> **Submit and lock**. | `0` vs `ABS` distinct; after lock, inputs become read-only (`Only your school admin can unlock`). |
| **6. Parent Code & Live Marks** | **Phone** (`Try as Parent · Link with code`) | Open `Link your child`, enter `demo-secondary` + **`BIHM2026`** -> **Link** -> **View marks**. *(Bonus: `Try as Parent · Both schools` -> open school switcher for Secondary & Primary.)* | `Child linked` card shows Mercy Bih (`Form 4A`); her **`14 / 20`** mark appears **live**; unpublished report card says `Not published yet`. |
| **7. Admin Entry on Behalf** | **Laptop** (`Marks`) | Open `Test 1` -> **Unlock** (enter reason) -> enter a missing student's mark with a reason -> re-submit. Check `Audit log`. | Marked with `Admin` badge; teacher of record preserved; full before/after entry in immutable `Audit log`. |
| **8. Publish Report Cards** | **Laptop** (`Report cards`) + **Phone** (`Parent` -> `Report card`) | Select `Form 4A` · `Sequence 1` (pre-seeded draft). Preview table, add comment, click **Approve & Publish**. Watch phone update. | Report card appears on parent phone **only after publish**; frozen versioned snapshot never recomputes. |
| **9. Excel CSV & A4 PDF** | **Laptop** (`Import & Export`, `Report cards`) | Export `Results` and `Attendance` CSVs and open in Excel (verify accented names render cleanly). Download single-student and class A4 PDF report cards. | UTF-8 BOM opens cleanly in Excel; crisp A4 report card ready to print or share. |

---

## 3. Airplane-Mode Test (Offline Proof)

1. Sign into the phone as **`Try as Teacher · Secondary Maths`** while online so classes and rosters cache locally.
2. Turn **Airplane Mode ON** on the phone. Confirm top badge switches to **`Offline`**.
3. Take an attendance session for `Form 4B` and submit; create a Sequence 2 `Quiz 1` in `Form 4B`, enter marks, and tap **Submit marks** -> **Submit when online**. Confirm badge shows **`Will sync`**.
4. Turn **Airplane Mode OFF**. Watch the badge change **`Syncing` -> `Saved`** and confirm both the attendance session and locked marks appear live on the laptop Dashboard.

---

## 4. Quick Recovery Tips

- **Wrong click / dirty state between demos:** Run `node seed/seed.mjs --clean` (takes ~5 seconds) to restore Sequence 1 drafts, empty Sequence 2, and unused `BIHM2026`.
- **Venue Wi-Fi drops completely:** Switch to local hotspot or fall back to the 3-minute backup demo recording.
- **Remember:** Never share `passwords.json`, `.env.local`, `dart_defines.local.json`, or `serviceAccount*.json`.
