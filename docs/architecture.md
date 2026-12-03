# Architecture

One SvelteKit app, served as one Node process. Its server holds a connection to
every service on the network, merges what they report into one picture, and
sends every change to each browser window. Browsers never talk to the services
directly, so no secret reaches a browser and no service needs CORS changes.

```
PLC ---------- /export (poll) ----------+
PDS ---------- subscribeRepos (ws) -----+
Relay -------- subscribeRepos (ws) -----+--> hub --SSE /api/stream--> network window
Jetstream ---- /subscribe (ws) ---------+     |                  \--> app windows
Tap ---------- /stats/* (poll) ---------+     ^
Hyperindex --- /graphql/ws, /graphql ---+     |
                                              +-- POST /api/write (one record, one account)
                                              +--> PDS com.atproto.repo.createRecord
```

## What each service gives us

| Service | Interface used | What it proves |
| --- | --- | --- |
| PDS | `com.atproto.sync.subscribeRepos`, `listRepos`, `getLatestCommit`, `com.atproto.repo.describeRepo`, `listRecords`, `com.atproto.server.describeServer`, `/xrpc/_health` | The records themselves. A commit happened in a repo: DID, `rev`, operation, record CID, the PDS's `seq` |
| PLC directory | `GET /export?after=`, `GET /{did}`, `GET /{did}/log/audit`, `/_health` | An identity operation was logged; the current DID document |
| Relay | `com.atproto.sync.subscribeRepos`, `com.atproto.sync.listHosts`, `/xrpc/_health` | The Relay re-emitted the event, and the `seq` it gave it |
| Jetstream | `/subscribe` | The JSON form of the event, and its `time_us` |
| Tap | `GET /stats/cursors`, `/stats/outbox-buffer`, `/stats/resync-buffer`, `/stats/repo-count`, `/stats/record-count` | Tap's firehose cursor has passed a given `seq`; what waits in its outbox |
| Hyperindex | `/graphql/ws` (`recordEvents`), `/graphql` (`records`, `recordHistory`), `/stats` | The record is in the index, and its validation status |

The PDS is the source of truth for records. Everything else is watched to learn
where an event has been seen.

The app never connects to Tap's `/channel`. Tap delivers each event to one
consumer and waits for its ack, and that consumer is Hyperindex. A second
connection would take events away from the index. So the Tap hop is reported
as "cursor passed seq N", marked as inferred, which is all that can be known
from outside.

## One event, many sightings

`src/lib/server/hub.ts` keeps one event per record operation, keyed by repo
DID, `rev`, collection and record key. Each adapter adds a sighting to it:

```ts
type How = 'observed' | 'inferred' | 'implied' | 'simulated';
interface Sighting { at: number; how: How; seq?: number; timeUs?: number; status?: string }
```

- **observed**: the service reported it itself.
- **inferred**: deduced from a number the service publishes (Tap's cursor).
- **implied**: a service further down the line has it. Hyperindex hears only
  from Tap, so an index sighting implies the Tap and Relay hops. This is worked
  out in the browser (`src/lib/client/trace.ts`) and drawn with a dashed mark.
- **simulated**: a local stand-in. See "Local development".

Hyperindex reports records, not commits, so its sighting is matched by AT-URI
and CID. `#identity` and `#account` events are matched across services by the
time they carry.

Times are when this app's server observed each hop. The interface says so and
never presents them as a service's own processing time.

If a commit is not seen at a configured service within eight seconds, the
browser reports it as stuck at that hop and says what to check. That is how a
Tap collection filter that leaves out a collection shows itself.

The hub keeps the last 600 events in memory. Nothing is written to disk. A
browser gets a snapshot when it connects, then updates over server-sent events.

## What applications read

The principle is "applications are views": apps read what the index holds, not
the PDS. A record becomes visible in other parties' apps once Hyperindex has
reported that exact version (same AT-URI, same CID). Because the CID is a hash
of the record, showing the PDS's copy of a version the index has confirmed is
showing what the index holds.

If Hyperindex is unreachable or not configured, apps fall back to the PDS and
say so in a banner. "My repo" in each app always reads from the PDS, because a
repo belongs to its account.

## Derived state

Nothing derived is stored. `src/lib/shared/` holds pure functions over the
records:

| File | Gives |
| --- | --- |
| `world.ts` | Origins, fields, awards, transfers, balances, flags, seals: the ledger |
| `tasks.ts` | Who can act next, and what each party is waiting on |
| `actions.ts` | The 23 things user types can sign, each building exactly one record |
| `work.ts` | Each user type's own lists |
| `story.ts` | Plain words for any record |
| `plan.ts` | The storyline file, and which of its statements are on the network |

The server and the browsers run the same code, and so do the tests.

## Writing

`src/lib/server/writer.ts` is the only place the app writes to the network.

1. The browser sends the exact record shown on the signing sheet.
2. The server checks: not read-only; the account is a demo account with an open
   session; that user type may sign that collection; the record follows its
   Lexicon (`@atproto/lexicon`, with the published Hypercerts schemas and the
   five custom ones); size and rate limits.
3. It calls `com.atproto.repo.createRecord` (or `putRecord`, `deleteRecord`) on
   the PDS as that account.

Sessions are demo sessions: the server signs in to each demo account with one
shared password from `DEMO_PASSWORD` and keeps the tokens in memory. No token
reaches a browser. This stands in for AT Protocol OAuth, and the signing sheet
says so. Moving to OAuth changes `sessions.ts` and nothing else.

The storyline runner (`storyline.ts`) publishes through the same writer. After
a restart it recognises published statements by their content, so the server
needs no memory of its own.

## Security

- `ACCESS_CODE` gates every page and endpoint except `/health`. The cookie
  holds a keyed hash of the code, is HttpOnly, and is Secure over HTTPS.
- `READ_ONLY=1` refuses every write.
- Secrets live in environment variables only.
- A content security policy allows the page to talk to its own origin only.
- Writes are limited to demo accounts, to the collections their role signs,
  to 30 kB a record and 90 a minute.

## Configuration

| Variable | Example | Notes |
| --- | --- | --- |
| `PDS_URL` | `https://pds.marnalun.com` | Required |
| `PLC_URL` | `https://plc.marnalun.com` | |
| `RELAY_URL` | `https://relay.marnalun.com` | |
| `JETSTREAM_URL` | `wss://jetstream.marnalun.com/subscribe` | Optional |
| `TAP_URL` | `http://tap:2480` | The private address inside Render |
| `TAP_ADMIN_PASSWORD` | secret | For the stats endpoints |
| `HYPERINDEX_URL` | `https://index.marnalun.com` | |
| `DEMO_PASSWORD` | secret | Shared by the demo accounts. Use the password given to `demo/seed-demo.ps1` if that was run |
| `ACCESS_CODE` | secret | Set it on any deployed copy |
| `READ_ONLY` | `1` | Optional |
| `NETWORK_NAME` | `marnalun.com` | Optional label |
| `SIMULATE_DOWNSTREAM` | `1` | Local development only |

A service whose variable is not set is drawn as "not configured".

## Deployment on Render

The service is built from the `Dockerfile` at the root of the repository, and
`render.yaml` describes it: a Docker web service in the same workspace and
region as the other services, health check `/health`. Add a custom domain by
CNAME as for the other services.

The image is built in three stages. The first installs everything and compiles
the app; the storyline and the custom Lexicons are compiled in. The second
installs only the packages the built server imports at run time. The third
holds those packages, the `build` folder and `package.json`, and runs
`node build` as an ordinary user. Render sets `PORT`; the server listens on it
on every interface. Nothing secret is built into the image.

Without Docker the same app runs on Render's Node runtime: build
`npm ci --include=dev && npm run build`, start `node build`.

Two things the network itself needs before custom records flow end to end:

- Tap's `TAP_COLLECTION_FILTERS` must include `com.marnalun.*`.
- Hyperindex must have the Lexicons from `demo/lexicon-bundle.zip`.

The app reports either gap on screen: a missing filter as a stuck hop, a
missing Lexicon as "unknown schema".

## Local development

```
npm run dev:net          # a PDS on :2583 and a PLC directory on :2582, in memory
PDS_URL=http://localhost:2583 PLC_URL=http://localhost:2582 \
DEMO_PASSWORD=local-demo-password SIMULATE_DOWNSTREAM=1 npm run dev
```

With `SIMULATE_DOWNSTREAM=1` the server derives Relay, Jetstream, Tap and
Hyperindex sightings from the PDS's own event stream. Every one is marked
simulated in the interface.

To exercise the real adapters without a deployed network, run the stand-ins in
`tools/standins` instead (`npm run dev:standins`). They speak the same wire
formats as the real services, as read from their source, and can be told to
filter collections or to lack Lexicons. They are not the real services.

## Layout of the repository

```
demo/                 storyline, PowerShell scripts, synthetic private files
lexicons/             the five com.marnalun.custody Lexicons
docs/                 design, this file, terminology, the critique framework and its runs
src/lib/shared/       pure logic shared by server, browser and tests
src/lib/server/       hub, adapters (sources/), sessions, writer, storyline, gate
src/lib/client/       the browser's store and journey reading
src/lib/ui/           components
src/routes/           the network window, /app/[key], /login, /api/*
tests/                unit tests
tools/                local network and stand-ins
```
