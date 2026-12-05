# Critique and improve

How this app's interface is judged and improved. Every change to the
interface goes through this loop, and the vocabulary check runs on every
change of any kind.

## The loop

1. Build and serve: `npm run build:web`, then `node scripts/serve.mjs 8081`.
2. Run the automated checks:
   `python3 scripts/critique.py` (phone and desktop, light and dark), or
   `python3 scripts/critique.py --all-widths --all-themes` before a pull
   request. It signs in as the account the demo PDS hosts, visits the home
   screens and the first record of every collection, and writes screenshots,
   one contact sheet per width and theme, and `report.md` to
   `shots/critique/`.
3. Review the contact sheets and a few full pages (`--full`) against the
   rubric below. Look at one width and theme at a time.
4. Write each finding in `docs/critique-log.md`: the screen, what is wrong,
   which rubric line it breaks, and how it was fixed.
5. Fix the highest-severity findings first, and repeat until the automated
   checks pass and no finding is left at "must fix".

`npm run check`, `npm test` and `npm run vocab` must pass at every step.

## Automated checks (scripts/critique.py)

| Check | Passes when |
| --- | --- |
| errors | No console errors or uncaught exceptions. |
| overflow | No page scrolls sideways at any width. |
| surfaces | No surface of 4,000 px² or more is light (luminance over 0.4) in a dark theme or near-black (under 0.02) in the light theme. Record content that carries its own colours is marked `RECORD_CONTENT` and skipped. |
| contrast | Every text run meets WCAG AA against what it sits on: 4.5:1, or 3:1 for large text. |
| targets | Every control outside running text is at least 24 by 24 px at phone width (WCAG 2.5.8). |
| names | Every button and link has an accessible name. |

The operating system's colour scheme is set opposite to the app's theme, so a
page that follows the system instead of the app's choice is caught.

## Rubric (reviewed by eye)

Rate each finding **must fix**, **should fix** or **note**.

### 1. Lexicon fidelity
- Every record type and property is named as the lexicons name it:
  `typeName()` and `propertyName()`, never a synonym.
- Values are shown as their schema types: datetimes as dates, strong
  references as the record they point at (with "Earlier version" when the CID
  no longer matches), DIDs as accounts, blobs as images or files.
- Nothing is shown that is not in a record, except counts and derived
  layout (time scales, maps, charts) whose source is visible beside them.

### 2. Vocabulary
- `npm run vocab` passes (see CLAUDE.md, "Vocabulary policy").
- No interface text describes what a record is about. The data supplies all
  of that; the app supplies only Hypercerts and AT Protocol words and plain
  interface verbs.

### 3. Provenance
- Every record shown says who wrote it (the repo's account) and when, before
  what it says.
- Records the signed-in account wrote are told apart from records others
  wrote about them.

### 4. One account, any record
- The app acts as the signed-in account only. No screen offers to act as
  another account.
- Any record type in the lexicons can be written, edited and deleted from the
  app, and any record can be answered with the records the lexicons provide
  for it (acknowledgement, badge response).
- No screen assumes what kind of account the user is or what work they do.

### 5. Hierarchy
- Each screen has one primary action, in the primary colour.
- A record's page reads title, then summary facts, then detail sections, then
  records about it, then the raw record.
- A property appears once on a screen.

### 6. Theme parity
- Light, dim and dark look like the same app: no surface keeps another
  theme's colour, including the page canvas, scrollbars and form controls.
- Status never relies on colour alone: every coloured state also has a word
  or an icon.

### 7. Responsiveness
- Phone (360 and 390 px), tablet (820 px) and desktop (1440 px) each follow
  Bluesky's layout for that width: bottom bar and drawer, icon-only left nav,
  left nav and right rail.
- Long names, handles and URLs truncate without pushing dates or actions off
  screen.

### 8. Accessibility
- The automated checks pass.
- Focus is visible on every control; reduced motion is respected.
- Charts and maps have a text alternative that holds their values.

### 9. Empty, error and first-run states
- Every list says what it would hold and how to add to it when it is empty.
- Errors say what is wrong and how to fix it, in the interface's voice, and
  wait until the person has had a chance to act.
