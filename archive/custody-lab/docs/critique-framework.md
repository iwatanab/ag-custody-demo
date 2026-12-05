# Critique framework

How to judge this app, in any state: a sketch, a mockup or running code. Use
it before each release and whenever the direction is questioned.

## How to run it

1. Walk three people through the app.
   - **The newcomer.** Has five minutes and no notes. Should be able to redraw
     the system afterwards.
   - **The presenter.** Runs a ten-minute demo for a room: set up, show, hand
     the keyboard to others, reset.
   - **The skeptic.** Unplugs things, edits records, tries to cheat. Wants to
     know whether what is on screen is true.
2. Score every criterion from 0 to 3, with one line of evidence each.
   0 absent, 1 weak, 2 adequate, 3 strong.
3. Criteria marked **gate** must score 2 or more before a release.
4. List each problem with a severity: **blocker** (a gate fails), **major**
   (a viewer would be misled or stuck), **minor** (polish).
5. Decide a change for every blocker and major. Change the design first, then
   the code. Score again.

A score without evidence does not count. "Looks fine" is not evidence. "With
Hyperindex stopped, the station shows 'not reachable since 14:02' and the apps
say they are reading from the PDS" is.

## A. Truth: is what is on screen real?

| ID | Criterion | Passes when | Typical failure |
| --- | --- | --- | --- |
| A1 **gate** | Real effects | Every action changes the real network. Every number and every movement is caused by something that happened there | A scripted sequence, canned numbers, an animation that plays whether or not the service answered |
| A2 **gate** | Protocol accuracy | An AT Protocol engineer agrees with every label, arrow and sentence. Each station does on screen only what the real service does | The Relay shown validating schemas; the index shown as the source of truth |
| A3 | Provenance | For any fact, the viewer can tell which service said it and how fresh it is | A counter with no source or age |
| A4 **gate** | Terminology | The official term is used wherever one exists. Domain and protocol words appear together. Custom types are marked | Invented names for standard things; a custom Lexicon passed off as standard |
| A5 | Stated limits | The app says what it cannot observe or has simplified | An inferred hop shown as observed; a demo sign-in presented as OAuth |

## B. Understanding: does a viewer learn?

| ID | Criterion | Passes when | Typical failure |
| --- | --- | --- | --- |
| B1 | One mental model | After five minutes a newcomer can redraw who writes where and who reads from where | Several diagrams that do not agree |
| B2 **gate** | Cause and effect | After any action, the viewer can follow that one record to every consequence without being told where to look | An action in one window and an unrelated flicker in another |
| B3 | Layers of depth | Story, protocol and wire level are each one step away, and none is forced on the viewer | Raw JSON first; or no way to reach it |
| B4 **gate** | Explore all the data | Any account, repo, collection, record, DID document, Lexicon and event can be reached. From a record: what it points at, what points at it, and its history | A curated view with no way out of the curation |
| B5 | Derived state shows its inputs | Every status, balance and flag can be opened to the records that produce it | A "verified" badge with nothing behind it |
| B6 | Domain story | Roles, tasks and their order match how the trade works. The whole storyline can be performed by hand through the apps | Roles that cannot do their own job; steps only a script can take |
| B7 | Failure teaches | A broken seal, a rejection, a conflict or a stuck hop explains what happened and why | A red mark with no explanation; a hop that silently never arrives |

## C. Experience: is it good to use and to watch?

| ID | Criterion | Passes when | Typical failure |
| --- | --- | --- | --- |
| C1 **gate** | Real apps per user type | Each user type gets an app they would recognise as theirs: what is waiting, their own lists, their forms, their history | One generic panel with a role label |
| C2 | Many at once | Several apps run side by side, each as its own account, and the network view stays visible | One app at a time; windows that cover the network |
| C3 | Hierarchy and legibility | Readable from three metres on a shared screen. One focal point per moment | Twelve-pixel labels; everything equally loud |
| C4 | Identity | It looks like this subject and no other | A stock dashboard |
| C5 | Motion with meaning | Only data moves. A burst of fifty events stays legible. Reduced motion still tells the story | Decorative loops; a pile-up of packets |
| C6 | Feedback and recovery | Every action confirms. Errors say what happened and what to do. Empty screens invite an action. Reset is one step | Silent failure; a dead end after a mistake |
| C7 | Presenter flow | One person can set up, show, hand over and reset without notes. The app shows who can act next | A demo that needs a terminal |
| C8 **gate** | Accessibility | Text contrast 4.5:1 or better. No state by colour alone. Everything reachable by keyboard. Targets at least 44 px | Red and green dots; mouse-only controls |
| C9 | Words | Plain verbs, sentence case, one name per action from button to confirmation | "Submit"; three names for one thing |

## D. Engineering: will it hold up?

| ID | Criterion | Passes when | Typical failure |
| --- | --- | --- | --- |
| D1 **gate** | Degrades, never lies | With any one service down the rest still works, and the screen says which one is down and since when | A blank page; stale data shown as live |
| D2 **gate** | Security | No secret in the browser or the repository. Writes only as demo accounts and only to allowed collections. The site sits behind a gate. A read-only switch exists | Tokens in local storage; an open write endpoint |
| D3 | Real time | An event reaches the screen in under a second. Fifty events in five seconds stay smooth | Polling every ten seconds; dropped frames |
| D4 | Operable | One Render service, documented variables, a health check, logs that name the failing service | Works on one laptop |
| D5 | Extensible | A new role, action or record type is mostly data | A rewrite per role |
| D6 | Testable | Ledger, tasks and storyline logic are pure and unit tested. A local network runs end to end | Logic buried in components |
| D7 | Protocol philosophy | One author per statement. Apps are views over records. No private database of truth. A path to OAuth | The app server quietly becomes the system of record |

## Reporting

For each run, add a file `critique-<name>.md` with: what was judged, the score
table with evidence, the problems by severity, and the changes decided.
