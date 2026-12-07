# Critique and improve

How this app's interface is judged and improved. Every change to the
interface goes through this loop, and the vocabulary check runs on every
change of any kind.

This document checks that what exists is right. What should exist is decided
by docs/UX.md (jobs, lenses, social patterns, scored backlog), and both
answer to docs/PRINCIPLES.md: when a finding and a principle disagree, the
principle wins.

## The loop

1. Build and serve: `npm run build:web`, then `node scripts/serve.mjs 8081`.
2. Run the automated checks:
   `python3 scripts/critique.py` (phone and desktop, light and dark), or
   `python3 scripts/critique.py --all-widths --all-themes` before a pull
   request: 360, 390, 820, 1440 and 1920 px wide, light, dim and dark. It signs in as the account the demo PDS hosts, visits Home,
   Explore and its views, every account's profile (whose Work tab is the
   list that account's own Home shows), Notifications, Chat (the list, a
   direct and a group conversation, a new one and a draft) and the first
   record of every collection, and writes screenshots,
   one contact sheet per width and theme, and `report.md` to
   `shots/critique/`.
3. Review the contact sheets and a few full pages (`--full`) against the
   rubric below. Look at one width and theme at a time.
4. Write each finding in `docs/critique-log.md`: the screen, what is wrong,
   which rubric line it breaks, and how it was fixed.
5. Fix the highest-severity findings first, and repeat until the automated
   checks pass and no finding is left at "must fix".

`npm run check`, `npm test` and `npm run vocab` must pass at every step.
`npm test` includes the architecture and route tests (docs/ARCHITECTURE.md):
an interface change that writes a colour, a type size or a route out by
hand, or reaches across a layer, fails there before it reaches a screen.

## Automated checks (scripts/critique.py)

| Check | Passes when |
| --- | --- |
| errors | No console errors or uncaught exceptions. |
| overflow | No page scrolls sideways at any width. |
| surfaces | No surface of 8,000 px² or more is light (luminance over 0.4) in a dark theme or near-black (under 0.02) in the light theme. Record content that carries its own colours is marked `RECORD_CONTENT` and skipped. |
| contrast | Every text run meets WCAG AA against what it sits on: 4.5:1, or 3:1 for large text. |
| targets | Every control outside running text is at least 24 by 24 px at phone width (WCAG 2.5.8). |
| names | Every button and link has an accessible name. |
| column | From tablet width up, everything of a screen sits inside its centre column: nothing is placed beside it, as a tab bar outside `Layout.Content` once was. What a scroll view or a clipping box hides does not count. |
| clipped | Every button, link and tab holds what it shows: no text button squeezed into an icon's slot. Text shortened with an ellipsis on purpose is not clipped (its full text is its name), nor is a count placed over an icon's edge. |

The operating system's colour scheme is set opposite to the app's theme, so a
page that follows the system instead of the app's choice is caught.

## Tasks (scripts/tasks.py)

`python3 scripts/tasks.py` walks through what any account comes to do, at
phone width, pressing as a person would and counting presses. A task fails
if it cannot be finished or takes more presses than its budget. Records are
picked from the demo data by type, never by name, so the tasks hold for any
data set.

| Task | Budget |
| --- | --- |
| Sign in | 2 |
| Find what is waiting for an answer | 1 |
| Answer a record someone wrote about yours | 2 |
| Acknowledge every waiting record from one account | 2 |
| See everything about your records in date order | 2 |
| See who has written about a piece of work | 2 |
| Like a record | 3 |
| Show only the work of accounts you follow | 2 |
| See whether each contributor has answered | 2 |
| See what others wrote about you, by who wrote it | 2 |
| See what is recorded at one location | 3 |
| Compare a metric across locations on the map | 1 |
| See every value of one metric | 2 |
| Stop following an account, and follow it again | 3 |
| Find a record by searching | 2 |
| Write a measurement about an activity claim | 6 |
| See every notification | 1 |
| Read a new message | 2 |
| Reply in a conversation | 3 |
| Share the record you are reading in a conversation | 4 |
| Start a conversation with an account | 5 |
| Open the map of one activity claim | 3 |

Add a task when a new kind of view or action is added; lower a budget when
a shortcut is found. Never raise one to make a change pass: a budget rises
only when a foundations review (docs/UX.md, section 6) moves the job on
purpose, and the critique log says which budget rose and why. Round 6 raised
two: the map is one of Explore's views (principle 11), and liking is done
from a record's page, since work cards carry no action bar (principles 13
and 16).

## Smoke test (scripts/smoke.py)

`python3 scripts/smoke.py` does every kind of write once, in a browser at
phone (touch), tablet, desktop and wide widths: sign in (a wrong password, then the right
one), like, repost, follow another account's record, copy, answer one
record and a run, withdraw an answer from the record it answers,
notifications (new ones marked, the count cleared), send a message and
delete it, share a record in a conversation, start a group conversation,
message an account from its profile, profile tabs and filters, edit,
delete (with and without other accounts' records citing
it), drafts, values in use, Today, search and recent searches, keyboard
shortcuts, menus and the CSV download. Each write's Undo is pressed and its
result checked. Any failed step, page error or console error fails the run.
Run it before merging, and add a step when a new kind of write is added.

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

### 5a. Every level, one view
- The same map and the same charts serve every scope: one record, a
  collection with its items, an account's repo. A view of a wider scope
  links down to the records it sums; a record links up to its metric and
  its map.
- Counts add up; ratios and shares show a range, never a sum.
- A chart has one hue for one series, values in text colours, and every
  mark is a link to its record.
- Maps inside a page are still and open the full map; only the full map
  pans and zooms, and a plain scroll over it still scrolls the page.
- Nothing is added to a screen that a link to a fuller view can carry.

### 6. Theme parity
- Light, dim and dark look like the same app: no surface keeps another
  theme's colour, including the page canvas, scrollbars and form controls.
- Status never relies on colour alone: every coloured state also has a word
  or an icon.

### 7. Responsiveness
- Phone (360 and 390 px), tablet (820 px), desktop (1440 px) and wide
  (1920 px) each follow Bluesky's layout for that width: bottom bar and
  drawer, icon-only left nav, left nav and right rail; on wide screens the
  column stays 600 px and centred, and nothing of a screen sits outside it.
- Long names and handles truncate without pushing dates or actions off
  screen. A web address shown as a property's value wraps whole, so the
  file it names is never cut off.
- A header holds an icon button in a slot and a button with words in an
  action (`Layout.Header.Action`), never words in a slot.

### 8. Accessibility
- The automated checks pass.
- Focus is visible on every control; reduced motion is respected.
- Charts and maps have a text alternative that holds their values.

### 9. Empty, error and first-run states
- Every list says what it would hold and how to add to it when it is empty.
- An optional property a record leaves out is left out. A record with no
  image reads as a post without media: no gap where the image would be, and
  where a list needs a tile, its type's icon on a plain tile, never a colour
  or pattern made up for it.
- Errors say what is wrong and how to fix it, in the interface's voice, and
  wait until the person has had a chance to act.

### 10. Interaction (docs/PRINCIPLES.md, 10 to 14)
- Records that only point (like, repost, follow) take one press and are
  undone by the same press; their state shows in place, by icon and label.
- Every other write shows a short message saying what was written, with
  Undo where it can be undone. Deleting asks first only when other accounts'
  records reference what is deleted.
- Answers appear under the record they answer, wherever it is listed.
- Secondary actions live in the "⋯" menu: a sheet on phones, a panel on
  wider screens; Escape and a press outside close it.
- Links never nest: a link inside a link renders as plain content.
