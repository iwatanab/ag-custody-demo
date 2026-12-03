# Design

Working title: **Custody Lab**. A web app with a desktop-style workspace, served
from Render, sized for a large screen. It shows a closed AT Protocol network
live, and lets viewers act as any party on it.

Mockups: https://claude.ai/artifact/2ock44s3H62qCmoCjyMtHP (private to the
repository owner). Three artboards: Workspace, Record trace, Signing sheet.

## Who it is for and what it must do

Viewers are people learning AT Protocol and Hypercerts through a concrete case:
tracking a low-carbon grain attribute from field to claim. They should leave
able to say what a PDS, a Relay, Tap and an indexer each do, what a record and a
strong reference are, and why no single party has to hold everyone's data.

The app has one job: make cause and effect visible. Someone signs a record in
one app. Everyone watches it travel through the real services. Another app
changes because of it.

## The one idea: the screen is the loop

```
+--------------------------------------------------------------------------+
| top bar: name, network, clock (Live / Step), label lens, glossary        |
+--------------------------------------------------------------------------+
| NETWORK (always visible)                                                 |
|  PLC directory                              Jetstream                    |
|      |                                         ^                         |
|  PDS [repo][repo][repo] --firehose--> Relay ---+--> Tap --> Hyperindex   |
|      ^                                                         |         |
+------|---------------------------------------------------------|---------+
| FIREHOSE strip: events in seq order                            |         |
+------|---------------------------------------------------------|---------+
|   writes up (XRPC)                                reads down (GraphQL)   |
| APPS: [Farm A] [Aggregator] [Ledger] ...  one window per profile         |
+--------------------------------------------------------------------------+
| dock: one button per profile, plus observer apps                         |
+--------------------------------------------------------------------------+
```

Writes go up on the left, into the signer's own repo. Reads come down on the
right, out of the index. The layout is the architecture diagram, so the viewer
never has to translate between a picture of the system and the system.

The network view is never covered. App windows tile in the lower half and can
pop out into their own browser windows for a second monitor.

## Regions

**Network.** A schematic of the real services, drawn like a dispatcher's track
diagram: stations joined by straight lines. Each station shows its own state in
its own vocabulary.

| Station | Shows |
| --- | --- |
| PLC directory | DID count, last operation |
| PDS | one tile per repo (handle), its `rev`, a pulse on each commit |
| Relay | `seq` (the odometer of the network), hosts, accounts |
| Jetstream | cursor (`time_us`), subscriber count |
| Tap | tracked repos, collection filters, outbox buffer, firehose cursor |
| Hyperindex | records, Lexicons, validation status counts |

**Firehose strip.** The last events in `seq` order: `#commit`, `#identity`,
`#account`. Selecting one opens its trace.

**Apps.** One window per profile, each signed in as one DID. A window only does
what that party can truthfully do. Every action signs exactly one record, and
the signing sheet shows that record before it is signed.

| App | Signs |
| --- | --- |
| Farm | `app.certified.location`, `org.hypercerts.entity.feature`, `org.hypercerts.claim.activity`, harvest `org.hypercerts.context.measurement`, `com.marnalun.custody.transfer`, enrolment `org.hypercerts.context.acknowledgement` |
| Data agent | `org.hypercerts.collection` (program), carbon-intensity `org.hypercerts.context.measurement` |
| Clearinghouse | `app.certified.badge.definition`, `app.certified.badge.award` (exclusivity), conflict `org.hypercerts.context.evaluation` |
| Accreditor | `app.certified.badge.definition`, `app.certified.badge.award` (accreditation) |
| Verifier | `org.hypercerts.context.evaluation`, `app.certified.badge.response` |
| Registry | `com.marnalun.custody.issuance`, witness `org.hypercerts.context.acknowledgement` |
| Aggregator | receipt `org.hypercerts.context.acknowledgement`, `com.marnalun.custody.transfer` |
| Processor | receipt acknowledgement, `com.marnalun.custody.transformation`, `com.marnalun.custody.transfer`, `com.marnalun.custody.retirement` |
| Brand | receipt acknowledgement, `com.marnalun.custody.retirement` |

Observer apps need no account, because they only read:

- **Ledger.** Status per origin, balances per holder, flags. The same
  computation as `demo/ledger.ps1`, live.
- **Records.** Every repo as a lane, every record as a card, every strong
  reference as a line. A broken seal shows as a broken line.
- **Glossary.** Official terms with their definitions and links.

**Record trace.** Select any record or event to see it at every hop, with the
real artifact each service produced and the measured time between hops.

## Motion

Only data moves. Nothing animates for decoration.

- A signed record leaves the app window, enters the signer's repo tile, and the
  tile's `rev` changes.
- A `#commit` packet travels PDS to Relay and picks up its `seq`.
- It fans out to Jetstream and to Tap. At Tap, an event that fails the
  collection filter visibly drops.
- At Hyperindex it is stamped valid, invalid or unknown schema.
- Windows whose queries are affected update, and the changed row is marked.

Packets carry the last segment of the collection NSID (`transfer`,
`measurement`). Shape tells the event kind: pill for `#commit`, diamond for
`#identity`, square for `#account`.

Real propagation takes well under a second, which is too fast to learn from.
The **clock** has two settings:

- **Live.** Each hop is drawn over about 0.7 s, queued when busy, with the real
  measured latency printed beside it.
- **Step.** One hop per press, with a sentence that says what that service just
  did, in official terms.

With reduced motion, travel is replaced by a highlight that moves station to
station.

**Tour.** Runs the storyline in `demo/demo-plan.txt` one statement at a time,
as the right account, with one line of narration each. It replaces the seed
script for live demos.

## Words

Every label is the official term where one exists. Sources are in
`terminology.md`.

- Domain words and protocol words always appear together: "Verification
  statement" beside `org.hypercerts.context.evaluation`.
- The **label lens** switches which of the two is prominent. Story for a first
  pass, Protocol for a second.
- Identifiers (DID, CID, AT-URI, NSID, TID) are set in the monospace face and
  never abbreviated in a way that hides their kind.
- Types defined by this project (`com.marnalun.custody.*`) are marked as custom
  wherever they appear.
- An action keeps one name everywhere: the button says "Sign and publish", the
  confirmation says "Published".

## Look

Direction: **dispatch board**. A pale enamel panel, dark graphite linework and
one signal colour for anything in motion. It borrows from railway track
diagrams and elevator control panels, which fits both a network and grain.

| Token | Value | Use |
| --- | --- | --- |
| Panel | `#E4E9E1` | workspace ground |
| Band | `#D3DBD1` | containers inside the panel (the PDS) |
| Paper | `#FBFCFA` | stations, windows, tiles |
| Graphite | `#1D2B2A` | text, primary strokes |
| Rail | `#62726B` | lines, secondary strokes |
| Muted text | `#4A5B56` | captions |
| Signal amber | `#F2A900` | data in motion, the current hop, primary action |
| Clear green | `#1E6B45` | intact, valid, acknowledged (always with words) |
| Stop red | `#B93A26` | broken, invalid, rejected (always with words) |
| Identity blue | `#2456C9` | links, the identity plane |

Type: Overpass for text, Overpass Mono for identifiers. Overpass descends from
road signage, so it reads at a distance on a shared screen.

Status never relies on colour alone. Every state also has a word.

## Phases

1. **Network, read-only.** Server adapters for each service, one event stream
   to the browser, the animated network, the firehose strip, record trace.
2. **Observer apps.** Ledger, Records, Glossary.
3. **Profile apps.** Dock, windows, demo sessions, signing sheet, the nine apps.
4. **Tour and Step.** Storyline playback, narration, pop-out windows.
5. **OAuth.** Replace demo sessions with real per-profile sign-in.
