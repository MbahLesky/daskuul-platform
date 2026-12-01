---
name: "Platform Name — School Platform Design System"
description: "Calm, clear, trustworthy light-first design system for Anglophone Cameroon secondary and primary school administration, teacher mobile workflows, and parent result tracking."
---

## Overview

Platform Name is built for school administrators, teachers, and parents in Anglophone Cameroon, where many users rely on entry-level Android phones and intermittent connectivity. The interface must feel calm, clear, professional, and friendly—never childish and never cold corporate.

We follow a **Minimalist, High-Clarity Functional** style: generous whitespace, crisp 1px borders, strong typographic hierarchy, and zero visual noise. Every screen has one obvious primary action, large tabular numerals for marks, and unmistakable status indicators that never rely on colour alone.

### Do's and Don'ts

- **Do** use light mode first (`#F7F9FC` background, `#FFFFFF` surface, `#DDE3EE` borders).
- **Do** use primary blue (`#1E4FD8`) exclusively for actions and active states.
- **Do** pair every status colour with a clear text label and outline icon.
- **Do** keep touch targets at least `48px` high on mobile and keep body text `16px` or larger (`14px` minimum for small chips and captions).
- **Do** show a connectivity badge (`Saved`, `Syncing`, or `Offline`) at the top of every mobile screen.
- **Don't** use stock photos, illustrations of children, gradients, neon colours, or heavy drop shadows.
- **Don't** use decorative badges, accent stripes, or multiple competing primary buttons on a screen.

## Colors

The palette anchors on a calm cool-slate canvas (`#F7F9FC`) and pure white cards (`#FFFFFF`) separated by `#DDE3EE` borders. Primary blue (`#1E4FD8`) is reserved strictly for interactive actions and active navigation states. Semantic status hues—success green (`#15803D`), warning amber (`#B45309`), and error red (`#B42318`)—communicate attendance, submission, and validation states only.

```yaml
colors:
  light:
    background: "#F7F9FC"
    on-background: "#101828"
    surface: "#FFFFFF"
    on-surface: "#101828"
    on-surface-muted: "#475467"
    border: "#DDE3EE"
    primary: "#1E4FD8"
    on-primary: "#FFFFFF"
    primary-hover: "#1A42B5"
    primary-tint: "#E8EEFD"
    on-primary-tint: "#101828"
    primary-disabled: "#A9BDF0"
    success: "#15803D"
    on-success: "#FFFFFF"
    success-tint: "#E6F4EA"
    on-success-tint: "#003916"
    warning: "#B45309"
    on-warning: "#FFFFFF"
    warning-tint: "#FFEDE5"
    on-warning-tint: "#532200"
    error: "#B42318"
    on-error: "#FFFFFF"
    error-tint: "#FFEDEA"
    on-error-tint: "#690001"
    muted-surface: "#EEF2F6"
    on-muted-surface: "#475467"
  dark:
    background: "#0B1220"
    on-background: "#E6EBF5"
    surface: "#121B2E"
    on-surface: "#E6EBF5"
    on-surface-muted: "#9AA7C0"
    border: "#24304A"
    primary: "#6C93FF"
    on-primary: "#0B1220"
```

## Typography

**Plus Jakarta Sans** (weights 600 and 700) provides clear, approachable structure for page and section headings at 32px, 24px, 20px, and 18px. **Inter** (weights 400, 500, and 600) handles all body copy, controls, and table data at 16px minimum for body text and 14px minimum for compact labels and chips. All marks, counts, and dates use tabular numerals (`tnum`) so columns and scores align cleanly at a glance.

```yaml
typography:
  headline-xl:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-medium:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  mark-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
    fontFeature: '"tnum" 1'
```

## Layout & Spacing

Mobile screens target `390px` Android viewports with `16px` horizontal page padding and a fixed bottom navigation bar for primary destinations. Web administrator screens target `1440px` desktop viewports with a fixed `260px` left sidebar housing the school switcher at the top and a fluid main content area (`32px` padding). Every element aligns to an `8px` spacing grid (with a `4px` half-step for tight chip/icon alignment).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on surface contrast (`#F7F9FC` canvas vs. `#FFFFFF` cards) and crisp `1px` borders (`#DDE3EE`). Drop shadows are omitted so low-end screens remain sharp and uncluttered. Overlays and modals use a subtle `1px` border and a clean backdrop scrim without blur.

## Shapes

Buttons, form inputs, and navigation items use `8px` corner radius (`DEFAULT`) for a disciplined, trustworthy feel. Cards and containers use `12px` radius (`md`). Status chips, connectivity badges, and initials avatars use full pill rounding (`9999px`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and immediate so the app feels responsive even on budget Android hardware. Interactive state changes complete in `100ms`, while drawers and bottom sheets enter in `200ms` with a decelerating curve. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, clear, professional, and friendly. Write direct sentences: "Sequence 2 marks due in 6 days", not "Heads up! Your deadline is approaching soon!"
- **Capitalisation:** Sentence case for headings, buttons, labels, and navigation items (e.g., "My classes", "Take attendance", "Report cards").
- **Terminology:** Use "Form" for secondary classes (Form 4A), "Class" for primary classes (Class 5A), "Sequence" and "Term" for grading periods, and "Mark" (out of 20) rather than "Grade" or "Score".
- **Empty states:** Every list includes a calm empty state that explains what to do next (e.g., "No overdue items. Everything is up to date.").
- **Numbers and dates:** Use tabular numerals for all marks, counts, and percentages (e.g., `14 / 20`, `62%`, `3 of 3`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
