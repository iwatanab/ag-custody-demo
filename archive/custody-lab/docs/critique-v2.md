# Critique of the first build

Judged: the running app at the commit that adds this file, using
`critique-framework.md`. It was run against a local PDS and PLC directory, with
the app's real adapters pointed at protocol stand-ins for the Relay, Jetstream,
Tap and Hyperindex (`tools/standins`), and driven in a real browser.

Read the scores with two limits in mind. The judge is also the builder. And no
part of this was run against the deployed network: the only live check was one
read of Hyperindex's public `/stats`, whose shape matched the adapter.

## Scores

| ID | Criterion | v1 | Now | Evidence |
| --- | --- | --- | --- | --- |
| A1 gate | Real effects | 1 | 3 | A farm shipped grain in its docked app; the elevator's app showed "Confirm receipt" without a reload. Every write is `createRecord`, `putRecord` or `deleteRecord` on the PDS. The map draws a hop only when a sighting arrives |
| A2 gate | Protocol accuracy | 2 | 2 | Station texts follow the published docs; the Tap hop is shown as inferred. Not yet reviewed by an AT Protocol engineer, and not yet run against the real services |
| A3 | Provenance | 1 | 3 | Each station number carries its endpoint and age. When a station is down its numbers are relabelled "last known" |
| A4 gate | Terminology | 3 | 3 | Official terms throughout; the five custom types carry a "custom" tag wherever they are named |
| A5 | Stated limits | 2 | 3 | "inferred" and "implied" hops are drawn dashed and explained; times are labelled as observed by this app; the signing sheet says the session is a demo session, not OAuth |
| B1 | One mental model | 3 | 3 | One map: writes rise on the left, events run right, reads come down on the right |
| B2 gate | Cause and effect | 2 | 3 | Journey strip, map, stream row and the app's own "where it has been seen" list all follow the same event. Any event can be replayed |
| B3 | Layers of depth | 2 | 2 | Story sentence, exact record, decoded firehose fields. The raw DAG-CBOR frame is not shown |
| B4 gate | Explore all the data | 0 | 3 | Explorer by repo, by record type, Lexicons, search; DID document and PLC log per account; index history on request |
| B5 | Derived state shows its inputs | 2 | 2 | Ledger steps and flags open their records. A balance does not yet open the transfers that add up to it |
| B6 | Domain story | 1 | 3 | A test builds each of the 46 storyline records from a form in its signer's app and compares it with the storyline's record |
| B7 | Failure teaches | 1 | 3 | A filtered collection shows as "1 not seen at Hyperindex" with what to check; a broken seal shows both CIDs; a missing Lexicon shows as unknown schema with the remedy |
| C1 gate | Real apps per user type | 0 | 2 | Nine apps with their own waiting list, work lists, repo and composer. They share one shell, so they differ in content more than in feel |
| C2 | Many at once | 1 | 2 | Three apps dock beside the observer and any can pop out; open apps are marked on the map. On a 900 px tall screen the desk is about 350 px high |
| C3 | Hierarchy and legibility | 1 | 2 | 16 px body, 14 px minimum. Map text scales to about 13 px on a 1440 px screen. Not tried on a projector |
| C4 | Identity | 2 | 2 | Stations have their own pictograms and the palette is consistent. Judged by its maker |
| C5 | Motion with meaning | 2 | 3 | Only data moves. A reset of 46 records drew four packets and a "+35 more" counter. With reduced motion no packet travels and the strip still tells the journey |
| C6 | Feedback and recovery | 0 | 3 | Each action confirms under its own name. PDS and Lexicon errors are shown verbatim with what to do. Empty lists say why. Reset is one confirmed step |
| C7 | Presenter flow | 1 | 3 | Accounts, next, all, pause, reset and step are on screen. "Who can act" lists what is waiting for whom |
| C8 gate | Accessibility | 2 | 2 | 22 text and background pairs computed, all 4.5:1 or better after the stop red was darkened. Every state has a glyph and a word. Tab reaches every control and Enter launches an app. Secondary buttons are 40 px, not 44. Not tried with a screen reader |
| C9 | Words | 3 | 3 | One name per action from button to confirmation |
| D1 gate | Degrades, never lies | 1 | 3 | With the stand-ins stopped: four stations red with "not reachable since", apps said they were reading from the PDS, a write made meanwhile was reported as stopped at the Relay. All recovered when the stand-ins returned |
| D2 gate | Security | 2 | 2 | Gate, read-only switch, server-held tokens, per-role allowlist, Lexicon check and a content security policy were each exercised. One shared demo password stands in for per-user sign-in |
| D3 | Real time | 1 | 3 | Server-sent events; hops appeared within a second locally. Not measured on Render |
| D4 | Operable | 2 | 2 | One service, `render.yaml`, `/health`, logs that name the unreachable service. Not deployed yet |
| D5 | Extensible | 1 | 3 | Roles, actions, prompts and lists are data and pure functions |
| D6 | Testable | 1 | 3 | 85 unit tests; a local network; stand-ins that can filter collections or lack Lexicons |
| D7 | Protocol philosophy | 2 | 2 | One author per statement, no stored ledger, the server recovers the storyline from the network. Sessions are still held by the server |

Every gate is at 2 or more.

## Problems that remain

**Major**

1. **Not run against the deployed network.** The adapters were tested against
   stand-ins written from the services' source. The first run on Render is the
   real test of Relay, Jetstream, Tap and Hyperindex.
2. **No OAuth.** Demo sessions make the demo easy to run and are honest about
   what they are, but they are not how a real app signs in (D2, D7).
3. **Nobody outside the build has used it.** The framework calls for a
   newcomer, a presenter and a skeptic. None has sat down with it yet.
4. **The desk is short on small screens** (C2). "Hide map" helps; the journey
   strip keeps narrating.

**Minor**

5. A balance should open the transfers behind it (B5).
6. The apps could differ more by user type: a cell map for the clearinghouse,
   a mass-balance view for the processor (C1).
7. The raw firehose frame is not shown (B3).
8. Private files cannot yet be checked against their hashes in the app.
9. The PowerShell scripts in `demo/` have still not been executed anywhere.

## Changes made because of this run

- The stop red was darkened from `#B93A26` to `#A3301F`: red text on its tinted
  background measured 4.36:1.
- Inactive hop marks used a 1.6:1 grey for text; they now use the muted text
  colour with a dashed border.
- Station numbers are relabelled "last known" while the station is unreachable.
- The wrong-code message on the access page was being replaced by a redirect.
- Secondary buttons grew from 36 px to 40 px.
