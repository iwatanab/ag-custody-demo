# Design (v2)

Working title: **Custody Lab**. A web app with a desktop-style workspace, served
from Render. It shows a closed AT Protocol network live, and lets viewers work
as any party on it, in that party's own app.

This version follows the critique in `critique-v1.md`. The first mockups are at
https://claude.ai/artifact/2ock44s3H62qCmoCjyMtHP; they predate this revision.

## Who it is for and what it must do

Viewers are learning AT Protocol and Hypercerts through one concrete case:
tracking a low-carbon grain attribute from field to claim. They should leave
able to say what a PDS, a Relay, Tap and an indexer each do, what a record and a
strong reference are, and why no single party has to hold everyone's data.

The app has one job: make cause and effect visible. Someone signs a record in
their app. Everyone watches it travel through the real services. Someone
else's app changes because of it.

## Three rules

1. **Everything is real.** Every action writes to the real network. Every
   number and every movement comes from something a service reported. Nothing
   is scripted. In local development, stand-in hops are labelled "simulated".
2. **The screen is the loop.** Writes go up on the left into the signer's own
   repo. Events travel left to right through the services. Reads come back
   down on the right, out of the index.
3. **Every fact opens.** Any status, balance, flag, counter or packet can be
   opened to the records and events behind it.

## Two kinds of window

### The network window

The home screen, one per presenter.

```
+--------------------------------------------------------------------------+
| Custody Lab   network name    clock: Live / Step    Read-only   Glossary |
+--------------------------------------------------------------------------+
| MAP                                                                      |
|  PLC directory                              Jetstream                    |
|      |                                         ^                         |
|  PDS [repo][repo][repo] --firehose--> Relay ---+--> Tap --> Hyperindex   |
|      ^ writes                                           reads |          |
+------|--------------------------------------------------------|----------+
| DOCK: one button per account, grouped by user type; a mark on open apps  |
+--------------------------------------------------------------------------+
| Stream | Explorer | Ledger | Who can act | Storyline          Inspector  |
+--------------------------------------------------------------------------+
```

- **Map.** The real services as stations joined by lines. Each station shows a
  lamp (reachable or not, and since when), its key numbers and where they came
  from. A repo tile pulses on each commit and shows a mark while an app is
  open for that account.
- **Dock.** Launches a profile app in its own browser window.
- **Stream.** Every event in arrival order: `#commit`, `#identity`,
  `#account`, PLC operations. Filter by account, collection or kind.
- **Explorer.** Accounts, then collections, then records. Also DID documents
  and Lexicons. Every identifier is a link.
- **Ledger.** Status per origin, balances per holder, flags. Each line opens
  to the records that produce it.
- **Who can act.** What is waiting for each party, computed from the records.
- **Storyline.** Create the demo accounts, publish the storyline one
  statement at a time or all at once, reset.
- **Inspector.** The selected record or event: story view, exact JSON, what it
  points at, what points at it, and its trace through the services.

### Profile app windows

One per account, launched from the dock. Each is a real app for that user
type, signed in as that account.

| Part | What it holds |
| --- | --- |
| Header | User type, handle, DID, and "demo session" (the server holds the sign-in) |
| Home | What is waiting for you, with the action beside each item |
| Work | Your own lists: fields and seasons, inventory, awards, issued quantities |
| My repo | Every record this account has signed, newest first |
| Compose | Any record this profile may sign, as JSON, checked against its Lexicon |
| Journey strip | The last record you published, at every hop, live |

Every action signs exactly one record. The **signing sheet** shows what you
are saying beside what gets signed, and where it will be written, before
anything is sent.

| App | Waiting for you | Actions |
| --- | --- | --- |
| Farm | Enrolments to confirm | Start a season, declare harvest, ship grain, confirm enrolment |
| Data agent | Seasons with a harvest and no score | Publish score |
| Clearinghouse | Fields with no exclusivity decision | Award exclusivity, report conflict |
| Accreditor | Verifiers with no valid accreditation | Accredit a verifier |
| Verifier | Seasons with harvest and score, not yet verified; awards to accept | Verify, accept accreditation |
| Registry | Verified seasons to issue; retirements to witness | Issue, witness, reject |
| Aggregator | Deliveries to confirm | Confirm receipt, ship with allocations |
| Processor | Deliveries to confirm | Confirm receipt, record a run, ship product, retire |
| Brand | Deliveries to confirm | Confirm receipt, retire |

Anything not on this list can still be signed from Compose, so the whole
storyline can be performed by hand.

## Motion

Only data moves.

- A signed record leaves the app, enters the signer's repo tile, and the
  tile's `rev` changes.
- A packet travels PDS to Relay and picks up its `seq`, then fans out to
  Jetstream and Tap, then on to Hyperindex, where it is stamped valid, invalid
  or unknown schema.
- Packets carry the last segment of the collection NSID. Shape tells the event
  kind: pill for `#commit`, diamond for `#identity`, square for `#account`.
- A burst is drawn as a queue per line, never a pile. Above a threshold the
  map counts instead of drawing each one.
- **Stuck hops.** If an event is not seen at the next service within a few
  seconds, its packet parks at the last station with a sentence saying what
  was expected. This is how a missing Tap collection filter shows itself.

The **clock** has two settings. **Live** draws each hop over about 0.7 s and
prints the observed latency. **Step** holds each event until the presenter
advances it. Both only replay what really happened.

With reduced motion, travel becomes a highlight that moves from station to
station.

## Words

Every label is the official term where one exists (`terminology.md`).

- Domain words and protocol words appear together: "Verification statement"
  beside `org.hypercerts.context.evaluation`.
- Identifiers are set in the monospace face and are always links.
- Types defined by this project (`com.marnalun.custody.*`) are marked custom.
- An action keeps one name from button to confirmation.
- The app states its limits where they apply: the Tap hop is inferred from its
  cursor; times are when this app observed a hop; demo sign-in is not OAuth.

## States that must be designed

| State | What the screen does |
| --- | --- |
| No demo accounts yet | The dock offers "Create the demo accounts" |
| A service is unreachable | Its lamp is off, with "not reachable since 14:02" and what stops working |
| The index is behind or down | Apps say they are reading from the PDS until it returns |
| A write fails | The PDS error, verbatim, and what to change |
| Nothing is waiting | "Nothing is waiting for you", plus who you are waiting on |
| Read-only | Actions are visible but cannot be signed, with the reason |

## Look

Direction: **dispatch board**. A pale enamel panel, dark graphite linework and
one signal colour for anything in motion.

| Token | Value | Use |
| --- | --- | --- |
| Panel | `#E4E9E1` | workspace ground |
| Band | `#D3DBD1` | containers inside the panel |
| Paper | `#FBFCFA` | stations, windows, tiles |
| Graphite | `#1D2B2A` | text, primary strokes |
| Rail | `#62726B` | lines, secondary strokes |
| Muted text | `#4A5B56` | captions |
| Signal amber | `#F2A900` | data in motion, primary action |
| Clear green | `#1E6B45` | intact, valid, acknowledged (always with words) |
| Stop red | `#A3301F` | broken, invalid, rejected (always with words) |
| Identity blue | `#2456C9` | links, the identity plane |

Type: Overpass for text, Overpass Mono for identifiers. Body 16 px, nothing
below 14 px except identifiers at 13 px. Station numbers are large enough to
read across a room.

Status never relies on colour alone. Every control is reachable by keyboard
and at least 44 px tall.

## State of the build

Built and tested against a local network: the server hub and its six adapters,
demo sessions and the guarded write path, the storyline runner, the network
window (map, journey strip, launcher, stream, explorer, ledger, who can act,
storyline, inspector, glossary), the nine profile apps, Live and Step, stuck
hops, read-only mode and the access gate.

Not built yet:

- AT Protocol OAuth in place of demo sessions.
- Checking a private file against its published hash inside the app
  (`demo/ledger.ps1` does this).
- A layout for phones for the network window. Profile apps already fit a phone.

`critique-v2.md` scores this build against the framework and lists what is
still weak.
