# Terminology

The interface uses the official term wherever one exists. This file is the
list the labels and the glossary are built from. Definitions are short
paraphrases; follow the source for the exact wording.

## AT Protocol

Source: https://atproto.com/guides/glossary and the specs under
https://atproto.com/specs

| Term | Meaning | Where it shows in the app |
| --- | --- | --- |
| Atmosphere | The ecosystem around the AT Protocol | Glossary only. This network is closed, so the app says "network" |
| PDS (Personal Data Server) | Hosts accounts: each account's data repo and signing keys | Station; container of repo tiles |
| Data repo (repo) | The public dataset of one account: collections of records, plus blobs | Repo tile; lane in Records |
| Collection | A bucket of records in a repo, named by an NSID | Packet label, filters, signing sheet |
| Record | A JSON document in a collection; `$type` names its Lexicon | Card in Records; body in Record trace |
| Record key (rkey) | The name of a record inside its collection | Signing sheet, AT-URI |
| TID (timestamp ID) | Time-based identifier used for record keys and for `rev` | Signing sheet, repo tile |
| CID (content ID) | A hash of a record that names one exact version of it | Seals, Record trace |
| AT-URI | `at://` address of a repo, collection or record | Everywhere a record is named |
| Strong reference | A reference that carries both AT-URI and CID (`com.atproto.repo.strongRef`) | Shown as a seal: intact or broken |
| Commit | A signed update to a repo; carries the new `rev` | PDS hop in Record trace |
| `rev` | The revision of a repo after a commit | Repo tile |
| DID | Permanent identifier of an account (`did:plc`, `did:web`) | Window header, tiles |
| DID document | What a DID resolves to: keys and the PDS address | PLC station, Tap hop |
| PLC directory | The service that stores `did:plc` operations and serves DID documents | Station |
| Handle | A domain name that points at a DID | Window header, tiles |
| Lexicon | Schema language for records and APIs | Signing sheet, Hyperindex station |
| NSID | Reverse-DNS name of a Lexicon, such as `org.hypercerts.claim.activity` | Every record type label |
| XRPC | The HTTP API convention; methods are named by NSID | Write arrow (`com.atproto.repo.createRecord`) |
| Relay | Syncs repos from PDSes and produces a firehose of change events | Station |
| Firehose | The event stream `com.atproto.sync.subscribeRepos` | Lines out of the PDS and the Relay; firehose strip |
| `#commit`, `#identity`, `#account`, `#sync`, `#info` | Message types on the firehose | Packet shape; firehose strip |
| `seq` | Sequence number a service gives each firehose event | Relay station; firehose strip |
| AppView | An application that aggregates network data into its own view | Glossary; Hyperindex plays this part |
| Label | Metadata attached to accounts and records, mostly for moderation | Not used yet |
| Space | Storage for non-public records | Not used yet |
| DAG-CBOR | The canonical encoding that makes hashes and signatures stable | Record trace, wire level |

## Jetstream

Source: https://github.com/bluesky-social/jetstream

| Term | Meaning |
| --- | --- |
| Jetstream | A service that turns the firehose into JSON events |
| `kind` | `commit`, `identity` or `account` |
| `time_us` | Event time in microseconds; also the cursor |
| `operation` | `create`, `update` or `delete` inside a commit event |

## Tap

Source: https://github.com/bluesky-social/indigo/tree/main/cmd/tap

| Term | Meaning |
| --- | --- |
| Tap | Handles the firehose connection, verification, backfill and filtering, and delivers JSON events |
| Backfill | Fetching a repo's full history from its PDS when Tap starts tracking it |
| Collection filters | The NSID patterns Tap lets through |
| Outbox | Events waiting to be delivered to the consumer |
| Ack | The consumer's confirmation that an event was processed |
| `live` | True when an event came from the firehose, false when it came from backfill or resync |
| Resync | Re-fetching a repo after a commit failed to validate |
| Cursor | Tap's position on the firehose |

## Hyperindex

Source: https://github.com/GainForest/hyperindex

| Term | Meaning |
| --- | --- |
| Hyperindex | The indexer for Hypercerts records: stores them and serves GraphQL |
| Validation status | `valid`, `invalid`, `unknown_schema`, `validation_error` or `unvalidated` |
| `recordEvents` | GraphQL subscription that fires when a record is created, updated or deleted |
| Record history | Stored earlier versions of records in selected collections |

## Hypercerts

Source: the `@hypercerts-org/lexicon` package, version 2.1.0

| NSID | Used here for |
| --- | --- |
| `org.hypercerts.entity.feature` | A field |
| `app.certified.location` | A public H3 cell, or a hashed pointer to a private boundary |
| `org.hypercerts.claim.activity` | One field-season: the origin |
| `org.hypercerts.collection` | A program that enrols field-seasons |
| `org.hypercerts.context.measurement` | A number: harvested quantity, carbon intensity |
| `org.hypercerts.context.evaluation` | An opinion on evidence: verification, conflict |
| `org.hypercerts.context.acknowledgement` | Consent from a named party: enrolment, receipt, witness |
| `app.certified.badge.definition`, `.award`, `.response` | A standing fact with a validity window: accreditation, exclusivity |

## Defined by this project

These are not standard. The interface marks them as custom.

| NSID | Meaning |
| --- | --- |
| `com.marnalun.custody.issuance` | A registry witnesses that a verified quantity exists for an origin |
| `com.marnalun.custody.transfer` | A sender states that goods and allocations left its custody |
| `com.marnalun.custody.transformation` | A processor states what went in and what came out |
| `com.marnalun.custody.retirement` | An end user uses up allocations under one named rulebook |
| `com.marnalun.custody.defs` | Shared `quantity`, `allocation` and `output` shapes |

## Words this app adds

These are not protocol terms. They name things the interface needs to talk
about, and the glossary in the app marks them as this project's own.

| Word | Meaning |
| --- | --- |
| Seal | A strong reference, seen from the reader's side. Intact: the target still has the CID that was signed. Broken: the target changed afterwards |
| Origin | One field-season. Quantities are issued for it, allocated to shipments and used up by retirements |
| Journey | The services one event was seen at, in order |
| Observed, inferred, implied, simulated | How the app knows a service handled an event: the service said so; deduced from a number it publishes; a later service has it; a local stand-in |
| Stuck | An event not seen at a configured service within a few seconds |
