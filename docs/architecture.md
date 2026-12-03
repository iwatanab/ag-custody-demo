# Architecture

One SvelteKit app on Render. Its server holds a connection to every service on
the network, turns what it sees into one stream of events, and sends that
stream to each browser. Browsers never talk to the services directly, so no
secret reaches a browser and no service needs CORS changes.

```
PLC ----poll /export-----------+
PDS ----subscribeRepos (ws)----+
Relay --subscribeRepos (ws)----+--> app server --SSE /api/stream--> browsers
Jetstream --/subscribe (ws)----+      |    ^
Tap ----/stats/* (poll)--------+      |    +-- POST /api/actors/:key/records
Hyperindex --/graphql/ws ------+      +--> PDS com.atproto.repo.createRecord
```

## What each service gives us

| Service | Default address | Interface used | What it proves |
| --- | --- | --- | --- |
| PDS | `https://pds.marnalun.com` | `com.atproto.sync.subscribeRepos` (WebSocket), `com.atproto.sync.listRepos`, `com.atproto.repo.describeRepo`, `listRecords`, `getRecord`, `com.atproto.server.describeServer` | A commit happened in a repo: DID, `rev`, operations, record CIDs |
| PLC directory | `https://plc.marnalun.com` | `GET /export?after=`, `GET /{did}`, `GET /{did}/log/audit` | An identity operation happened; the current DID document |
| Relay | `https://relay.marnalun.com` | `com.atproto.sync.subscribeRepos` (WebSocket), `com.atproto.sync.listHosts`, `listRepos` | The Relay passed the commit on, and its `seq` |
| Jetstream | `wss://jetstream.marnalun.com/subscribe` | WebSocket, JSON | The JSON form of the event, and its `time_us` |
| Tap | private address on Render, port 2480 | `GET /stats/cursors`, `/stats/outbox-buffer`, `/stats/resync-buffer`, `/stats/repo-count`, `/stats/record-count`, `/info/:did` | Tap's firehose cursor has passed a given `seq`; what is waiting in its outbox |
| Hyperindex | `https://index.marnalun.com` | `/graphql`, `/graphql/ws` (`recordEvents`), `/stats`, `/health` | The record is indexed, and its validation status |

The app never connects to Tap's `/channel`. Tap delivers each event to one
consumer and waits for its ack, and that consumer is Hyperindex. A second
consumer would take events away from the index. Tap is observed through its
stats endpoints only, so the Tap hop is reported as "cursor passed seq N",
which is all that can be observed from outside.

## One event, many sightings

```ts
type Hop = 'pds' | 'relay' | 'jetstream' | 'tap' | 'hyperindex';

interface Sighting {
  at: number;        // ms since epoch, when the app server saw it
  seq?: number;      // relay or PDS sequence number
  detail?: unknown;  // the artifact as that service presented it
}

interface NetworkEvent {
  key: string;       // commit: `${did}/${rev}`
  kind: 'commit' | 'identity' | 'account' | 'plc_operation';
  did: string;
  handle?: string;
  rev?: string;
  ops?: { action: 'create' | 'update' | 'delete'; collection: string; rkey: string; cid?: string }[];
  hops: Partial<Record<Hop, Sighting>>;
}
```

A commit is matched across services by repo DID and `rev`. Hyperindex reports
records, not commits, so its sighting is matched by AT-URI and CID against the
commit's operations.

Times are when the app server observed each hop. The interface says "observed"
and never presents them as the service's own processing time.

The server keeps the last few hundred events in memory. A browser that
connects gets a snapshot (stations, repos, recent events) and then updates.
Nothing is written to disk; every fact can be re-read from the network.

## Profile apps and sessions

Phase 3 uses demo sessions. The server signs in to an account with
`com.atproto.server.createSession` using `DEMO_PASSWORD`, keeps the tokens in
memory, and exposes one write endpoint per profile. The browser never holds a
token. Before a write, the server checks the record against the bundled
Lexicons and against the list of collections that profile may sign.

Phase 5 replaces this with AT Protocol OAuth, one sign-in per profile, with
scopes limited to the collections that profile signs.

Because the deployed app can write to the network, the whole site sits behind
`ACCESS_CODE`.

## Configuration

| Variable | Example | Notes |
| --- | --- | --- |
| `PDS_URL` | `https://pds.marnalun.com` | |
| `PLC_URL` | `https://plc.marnalun.com` | |
| `RELAY_URL` | `https://relay.marnalun.com` | |
| `JETSTREAM_URL` | `wss://jetstream.marnalun.com/subscribe` | optional |
| `TAP_URL` | `http://tap:2480` | the private address inside Render |
| `TAP_ADMIN_PASSWORD` | secret | for the stats endpoints |
| `HYPERINDEX_URL` | `https://index.marnalun.com` | |
| `DEMO_PASSWORD` | secret | the password given to `demo/seed-demo.ps1` |
| `ACCESS_CODE` | secret | gate for the whole site |

Secrets live in Render environment variables. Nothing secret is committed.

## Deployment

A Render Web Service in the same region and workspace as the other services,
so it can reach Tap privately. Build `npm ci && npm run build`, start
`node build`, health check `/healthz`. Custom domain by CNAME; delete the
`www.` entry Render adds, as on the other services.

## Local development

`npm run dev:net` starts a local PDS and PLC directory and a stand-in that
derives Relay, Jetstream, Tap and Hyperindex sightings from the PDS firehose.
Stand-in sightings are marked as simulated in the interface. `demo/demo-plan.txt`
can be run against the local PDS to produce traffic.

## Layout of the repository

```
demo/        storyline, seed and ledger scripts, synthetic private files
lexicons/    the five com.marnalun.custody Lexicons
docs/        this folder
src/lib/server/sources/   one adapter per service
src/lib/server/hub.ts     merges sightings into NetworkEvents, serves SSE
src/lib/network/          the network view
src/lib/apps/             one folder per app
src/lib/terms/            glossary data used by every label
```
