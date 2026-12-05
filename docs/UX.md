# UX framework

How to find the changes that transform the experience, not just the defects.
docs/CRITIQUE.md checks that what exists is correct; this framework decides
what should exist. Both answer to docs/PRINCIPLES.md.

## 1. Jobs

What people come to do, in Hypercerts terms. The jobs are the same for every
account (principle 4): what differs between people is how often they do
each one, which the app learns from their records, never from a role.

| Job | Records involved | How often |
| --- | --- | --- |
| J1 Record work | activity claim, contribution, contributor information, rights, location | Weekly to seasonally |
| J2 Add evidence and data | attachment, measurement, location, feature | Daily to weekly |
| J3 Assess others' work | evaluation, measurement, badge award, attachment (audit, report) | Daily for some, rarely for others |
| J4 Answer what is said about yours | acknowledgement, badge response | Whenever someone writes |
| J5 Group and present | collection, board, display profile, work scope tag, vocabulary tag | Monthly |
| J6 Fund and record funding | funding receipt | Monthly |
| J7 Find and follow | follow, entity follow, like, repost, search | Daily |
| J8 Understand: where, when, how much | location, measurement, records by date | Daily |
| J9 Own: export, edit, version, delete | every type | Occasionally, but it must never fail |

## 2. Lenses

Walk each job end to end, on a phone first, and ask:

1. **Entry.** Where does the job start? Is that where attention already is
   (the record, the notification, the timeline), or does it need a detour?
2. **Cost.** How many presses and how many inputs? Is there a budget in
   `scripts/tasks.py`, and is the job inside it?
3. **Language.** Is every word a lexicon name, an AT Protocol term or a plain
   interface word? Would a newcomer know what each action does?
4. **Feedback.** Does the result appear in place? Is there a message, and
   can it be undone?
5. **State.** Can people see what is new, what waits for them and what they
   have already answered, without opening anything?
6. **Clutter.** What on the screen could a link carry instead? What would be
   missed if it went?
7. **Familiarity.** Which social pattern does this resemble (section 3)? Are
   we using that pattern the way people already know it?
8. **Trust.** Are author, date, validity and version visible where a
   decision is made?
9. **Scale.** Does the same view work for one record, a collection and a
   repo?
10. **Reach.** All widths, all themes, keyboard and screen reader.

Each "no" or "not yet" is an opportunity. Write it down with the job, the
lens and the screen.

## 3. Social patterns, translated

Social apps solved most of the interaction problems this app has. The
structure differs (records about records, not posts), so each pattern is
translated, not copied.

| Social pattern | Hypercerts equivalent | Where it lives |
| --- | --- | --- |
| Following timeline | Records by the accounts you follow and records about yours, newest first | Home |
| Grouped activity ("and 5 others") | Consecutive records of one type by one account, as one card with their map or ranges | Home, Notifications |
| Repost header ("Reposted by") | `app.certified.feed.repost` shows the reposted record with who reposted it | Home |
| Thread | A record, the records about it, and the answers to those | Record pages, every list |
| Reply | Write a record about this (evaluation, measurement, attachment…) | Action bar |
| Like, repost | `app.certified.feed.like`, `app.certified.feed.repost`, one press each | Action bar |
| Counts on actions | Records about it, reposts, likes | Action bar |
| Follow | `app.certified.graph.follow` for accounts, `app.certified.graph.entityFollow` for records | Profiles, collections, menus |
| Notifications with a Mentions tab | Notifications with an Unanswered tab | Notifications |
| Inbox zero, bulk actions | Acknowledge all from one account at once | Notifications |
| Profile tabs | Activity claims, Collections, All records (by type) | Profiles |
| Compose button | New record: floating on phones, in the nav on wider screens | Everywhere |
| Overflow menu | Edit, delete, copy link, follow the record, open the lexicon | Every record |
| Toast with undo | A message for every write, with Undo | Everywhere |
| Drafts | Unfinished records kept on the device and offered back | Record editor |
| Typeahead | Values already used for a property on the network | Record editor |
| Recent searches | The last searches, one press to run again | Search |
| Relative time | "now", "5m", "3h", "2d", then the date | Lists, timeline |
| Quote embed | A strong reference shown as the record it points at | Everywhere |
| Verification badges | Badge awards and their responses | Records, profiles |

Patterns with no Hypercerts analogue are not borrowed: there is no pinned
record, no private message, no algorithmic "For you" ordering.

## 4. Foundations review

How each structure of the app serves the goal (one app, any account,
everything the lexicons allow), what was found, and what was decided.

| Structure | Finding | Decision |
| --- | --- | --- |
| Navigation | Organized by record type (Activity claims, Collections, Lexicons…): a database browser. People arrive with intents: what happened, what needs me, find, where, mine. | Home, Search, Locations, Notifications, Profile on phones; Measurements, Collections and Settings beside them on wider screens; Lexicons under Settings and the drawer. |
| Home | The signed-in account's activity claims only. Nothing showed what others did. | A timeline of the accounts you follow and of records about yours. Your claims move to your profile, as a social app's posts do. |
| Writing | Every record, even a like, went through type choice, a form and a review: four or more presses to say "I like this". | Pointing records take one press (principle 11); the form remains for records that say something. |
| Answering | Answer buttons on every notification, including records that do not wait for an answer. | Buttons only where the lexicons expect an answer; the rest are answered from the record. Answers appear under what they answer. |
| References | Shown as an inventory grouped by type. The dialogue (an evaluation, its rejection, the revised evaluation) was split across pages. | Answers are threaded under the record they answer, in every list. |
| Feedback | Writes happened silently; deleting asked for confirmation instead of offering undo. | A message with Undo for every write; deletion without a confirmation step. |
| Record pages | Edit, write, delete and raw record all on the page. | Action bar (write about, repost, like, menu); edit, delete and copy in the menu; record details collapsed. |
| Profiles | One tab per record type: up to 27 tabs. | Activity claims, Collections, All records (by type), plus records by date. |
| Editor | Knew the schema but nothing else: no memory of types used, values in use or unfinished work. | Recently used types, values in use, you first among accounts, Today for dates, drafts. |
| Aggregation | Scopes existed for maps and measurements. | The timeline groups by scope too: a group of locations shows its map, a group of measurements its ranges. |

## 5. Scoring

Score each opportunity before building it:

- **Reach** (1–3): how many jobs it touches.
- **Frequency** (1–3): how often those jobs happen.
- **Gain** (1–3): how much friction or confusion it removes.
- **Effort** (1–3): how much it costs to build and keep.

Priority = Reach × Frequency × Gain ÷ Effort. An opportunity that breaks a
principle is not scored; it is redesigned until it does not.

## 6. Process

1. **Walk** every job with every lens (section 2), on a phone.
2. **Score** the opportunities (section 5) and list them below.
3. **Sketch** the top ones against a pattern from section 3.
4. **Build** them, and add a task with a press budget to `scripts/tasks.py`
   for each job they change.
5. **Measure**: tasks within budget, `scripts/critique.py` clean.
6. **Log** what changed in docs/critique-log.md, and update this backlog.

## 7. Backlog

### Round 3 (built)

| # | Opportunity | Jobs | R | F | G | E | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| O4 | A message with Undo for every write | all | 3 | 3 | 2 | 1 | 18 |
| O6 | Follow accounts and records in one press | J7 | 3 | 2 | 3 | 1 | 18 |
| O2 | Action bar: write about, repost, like, menu, with counts | J2 J3 J7 | 3 | 3 | 3 | 2 | 13.5 |
| O7 | Answers threaded under what they answer | J4 J3 | 3 | 2 | 2 | 1 | 12 |
| O1 | Home timeline, grouped, with repost headers | J3 J4 J7 J8 | 3 | 3 | 3 | 3 | 9 |
| O3 | Notifications: answer only what waits, grouped, all at once | J4 | 2 | 3 | 3 | 2 | 9 |
| O9 | Navigation by intent, compose button on phones | all | 3 | 3 | 2 | 2 | 9 |
| O10 | Editor memory: recent types, values in use, you first, Today, drafts | J1 J2 J3 | 3 | 2 | 3 | 2 | 9 |
| O12 | Relative time in lists | all | 3 | 3 | 1 | 1 | 9 |
| O11 | Search grouped by kind, recent searches | J7 | 2 | 2 | 2 | 1 | 8 |
| O5 | Menu for secondary actions | J9 | 3 | 2 | 2 | 2 | 6 |
| O8 | Profile tabs by meaning, not by type | J5 J9 | 3 | 2 | 2 | 2 | 6 |
| O14 | Record details collapsed | J9 | 2 | 2 | 1 | 1 | 4 |

Earlier rounds built the records-by-date view, the Unanswered tab, CSV
export of measurements and keyboard shortcuts ("/" search, "n" new record).

### Next

| # | Opportunity | Jobs | R | F | G | E | Priority | Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O15 | Swipe a notification to acknowledge or reject (phones) | J4 | 2 | 3 | 2 | 3 | 4 | Needs a gesture that never fires by accident while scrolling. |
| O16 | First-run guide for an empty repo | J1 J7 | 2 | 1 | 3 | 2 | 3 | Today the empty states explain each screen; a guide would join them. |
| O17 | Quick comment: an attachment of `contentType` comment from a text box | J3 | 2 | 2 | 2 | 2 | 4 | `title` is required, so the box needs a title line. |
| O18 | Keyboard navigation of lists (j/k, enter) | J3 J4 | 1 | 2 | 1 | 1 | 2 | |
| O19 | Live data from a PDS and a relay | all | 3 | 3 | 3 | 3 | 9 | Out of scope while the app runs on demo data. |
