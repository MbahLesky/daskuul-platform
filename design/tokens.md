# Design tokens (Daskuul)

Light theme is the default. Dark theme follows the device or browser setting and can be switched in settings. Create ONE tokens source (for example tokens.json) from this file and derive both the Flutter theme and the Tailwind config from it. No hardcoded values anywhere else.

## Colour

| Token | Light | Dark |
| --- | --- | --- |
| background | #F7F9FC | #0B1220 |
| surface | #FFFFFF | #121B2E |
| border | #DDE3EE | #24304A |
| text | #101828 | #E6EBF5 |
| textMuted | #475467 | #9AA7C0 |
| primary | #1E4FD8 | #6C93FF |
| primaryHover | #1A42B5 | (derive) |
| primaryPressed | #153590 | (derive) |
| primarySoft | #E8EEFD | (derive) |
| primaryDisabled | #A9BDF0 | (derive) |

Status colours (both themes, adjust lightness for dark if contrast fails): success #15803D, warning #B45309, error #B42318.

Rules: blue marks actions and active states only. Green, amber and red are for status only. Attendance: Present = success, Absent = error, Late = warning, Excused = textMuted. Status chips: Draft (muted), Submitted (blue), Published (success), Overdue (error), Not started (muted outline).

## Typography

- Headings: Plus Jakarta Sans, weights 600 and 700.
- Body and UI: Inter, weights 400, 500, 600. Use tabular numerals for every mark.
- Bundle both fonts as local assets in both projects. No CDN at runtime.
- Body 16px minimum, never below 14px. Heading sizes 32 / 24 / 20 / 18.

## Layout

- 8px grid. Spacing scale: 4, 8, 16, 24, 32, 48.
- Radius: 8 for inputs and buttons, 12 for cards.
- Touch targets: 48px minimum.
- One primary action per screen. Large numerals for marks.
- Mobile frame 390 x 844; web 1440 x 900 with a left sidebar.
- Wordmark: the text 'Daskuul' until a logo exists.
