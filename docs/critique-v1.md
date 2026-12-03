# Critique of design v1

Judged: the first version of `design.md` and the three mockup artboards
(Workspace, Record trace, Signing sheet), using `critique-framework.md`.

## Scores

| ID | Criterion | Score | Evidence |
| --- | --- | --- | --- |
| A1 gate | Real effects | 1 | The Workspace artboard runs a scripted "Next hop" stepper with fixed numbers. Profile apps were deferred to a third phase |
| A2 gate | Protocol accuracy | 2 | Stations do the right jobs. The Tap hop is correctly described as inferred |
| A3 | Provenance | 1 | Station counters carry no source or age |
| A4 gate | Terminology | 3 | Official terms throughout; custom types marked in the docs |
| A5 | Stated limits | 2 | Limits are in `architecture.md` but nowhere on screen |
| B1 | One mental model | 3 | The loop layout: writes up on the left, reads down on the right |
| B2 gate | Cause and effect | 2 | One packet at a time, and only while stepping |
| B3 | Layers of depth | 2 | Record trace and Signing sheet exist; the label lens is only described |
| B4 gate | Explore all the data | 0 | No way to browse repos, collections, records, DID documents or Lexicons |
| B5 | Derived state shows its inputs | 2 | The Ledger says it is derived but cannot be opened to its records |
| B6 | Domain story | 1 | Three roles sketched. The storyline cannot be performed by hand |
| B7 | Failure teaches | 1 | Seals are covered. A hop that never arrives is not |
| C1 gate | Real apps per user type | 0 | Small panels with one task each. Nobody would call them their app |
| C2 | Many at once | 1 | Three tiles inside one page; no separate windows |
| C3 | Hierarchy and legibility | 1 | Twelve and thirteen pixel labels; too many equal-weight boxes |
| C4 | Identity | 2 | The dispatch-board direction is specific, but stations are plain boxes |
| C5 | Motion with meaning | 2 | Only data moves. Bursts were not considered |
| C6 | Feedback and recovery | 0 | No error, empty or reset states |
| C7 | Presenter flow | 1 | A tour is described; set-up and reset still need a terminal |
| C8 gate | Accessibility | 2 | Contrast and words are fine. Keyboard use is not addressed |
| C9 | Words | 3 | Plain, consistent, sentence case |
| D1 gate | Degrades, never lies | 1 | Not designed |
| D2 gate | Security | 2 | Access code and server-held sessions. No read-only switch |
| D3 | Real time | 1 | Not specified |
| D4 | Operable | 2 | One service, variables listed |
| D5 | Extensible | 1 | Roles described in prose |
| D6 | Testable | 1 | Not specified |
| D7 | Protocol philosophy | 2 | Apps are views; one author per statement. Demo sign-in is not OAuth |

## Problems

**Blockers** (a gate fails)

1. **A1, C1.** The design read as a guided animation with small panels, when
   the point is real apps making real changes.
2. **B4.** There is no explorer. A viewer can only see what the design chose
   to show.
3. **D1.** Nothing says what happens when a service is down, which on a demo
   network is the normal case sooner or later.

**Major**

4. **B6, C7.** Set-up, the storyline and reset live in PowerShell scripts.
   The demo cannot be run from the app itself.
5. **B7.** A record that stops at a hop, for example because Tap's collection
   filters do not include its collection, would simply never arrive.
6. **C2.** Separate windows weaken the link between an app and the network
   view, because the app is no longer on the same screen as the map.
7. **C3.** Type is too small for a shared screen.
8. **C6.** No designed states for errors, emptiness or reset.
9. **A3, B5.** Facts and derived state cannot be traced to their sources.

**Minor**

10. **C4, C5.** Stations lack character; bursts of events were not planned for.
11. **D2.** No way to show the app in public without allowing writes.
12. **D5, D6.** Roles and logic need to be data and pure functions.

## Changes decided (design v2)

1. **Everything is real from the first release.** No scripted stepper. Step
   mode only slows down the drawing of events that really happened.
2. **Each user type gets a full app in its own window**: what is waiting for
   you, your work, the signing sheet, your repo, and a composer for any record
   the profile may sign. Nine apps, launched from the dock, each signed in as
   one account.
3. **The network view gains an explorer**: accounts, repos, collections,
   records, DID documents, Lexicons and events, cross-linked. Every record
   shows what it points at, what points at it, and its trace.
4. **The app runs its own demo.** It creates the demo accounts, publishes the
   storyline one statement at a time or all at once, and resets. The
   PowerShell scripts become optional.
5. **Stuck hops are reported.** If a record is not seen at the next service
   within a few seconds, the map parks it at the last station and says so.
6. **Each app window carries a journey strip** showing the last record it
   published at every hop, so the lesson survives when the map is on another
   screen. The map shows which accounts have an app open.
7. **Health is on screen.** Every station has a lamp, a last-heard time and a
   plain sentence when it is unreachable. Apps say when they fall back to
   reading from the PDS.
8. **A "who can act next" board** lists what is waiting for each party,
   computed from the records. It guides free play and a presenter alike.
9. **Larger type**: 16 px body, 14 px minimum, identifiers at 13 px.
10. **Every derived fact opens to its inputs**: status, balances and flags link
    to the records that produce them.
11. **A read-only switch** (`READ_ONLY=1`) for public showings.
12. **Roles are data.** Queues and actions are pure functions over records,
    unit tested, shared by the apps and the board.
