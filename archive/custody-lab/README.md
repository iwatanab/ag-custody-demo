# Custody Lab

A web app that shows a closed AT Protocol network live, and lets you work as
any party on it, in that party's own app.

The case it uses: tracking a low-carbon grain attribute from field to claim.
Eleven parties (farms, a data agent, a clearinghouse, an accreditor, a
verifier, a registry, an elevator, a processor, a brand) each sign their own
statements as Hypercerts records and five custom `com.marnalun.custody.*`
records. Nobody holds anyone else's data, and the ledger is recomputed from the
records by whoever reads them.

## What you can do in it

- **Launch apps.** One per account, grouped by user type. Each is signed in as
  that account. Every action shows the exact record before it is signed, then
  writes it to that account's repo on the PDS.
- **Watch the network.** The PLC directory, PDS, Relay, Jetstream, Tap and
  Hyperindex are drawn as stations. A signed record travels between them as
  each service reports it. Nothing moves unless a service said so.
- **Explore everything.** Every repo, collection, record, DID document, Lexicon
  and event. Each record shows what it points at, what points at it, and
  whether those seals are intact.
- **Read the ledger.** Status per field-season, who holds what, and flags for
  conflicts, over-allocation, rejected retirements and broken seals. Every line
  opens to the records behind it.
- **Run the demo.** Create the eleven accounts, publish the 46-statement
  storyline one at a time or all at once, and reset, all from the Storyline tab.

All data is synthetic. No real farm, boundary, person or company is described.

## Run it locally

Needs Node 22.17 or later.

```
npm install
npm run dev:net
```

That starts a PDS on port 2583 and a PLC directory on port 2582, in memory. In
a second terminal:

```
PDS_URL=http://localhost:2583 PLC_URL=http://localhost:2582 \
DEMO_PASSWORD=local-demo-password SIMULATE_DOWNSTREAM=1 npm run dev
```

In Windows PowerShell:

```powershell
$env:PDS_URL = 'http://localhost:2583'
$env:PLC_URL = 'http://localhost:2582'
$env:DEMO_PASSWORD = 'local-demo-password'
$env:SIMULATE_DOWNSTREAM = '1'
npm run dev
```

Open the address it prints. On the Storyline tab choose "Create the demo
accounts", then "Publish next statement".

`SIMULATE_DOWNSTREAM=1` stands in for the Relay, Jetstream, Tap and Hyperindex,
and the interface labels every such hop as simulated. To exercise the real
adapters instead, see "Local development" in `docs/architecture.md`.

## Deploy it on Render

The app deploys from the `Dockerfile` at the root of the repository.

1. In Render choose New, then Web Service, and connect this repository. Use
   the same workspace and region as the network's other services.
2. Set the Language field to Docker. Leave Dockerfile Path as it is: the file
   is at the root of the repository. There is no build command or start command
   to enter, because the image carries both.
3. Set the health check path to `/health`.
4. Set the environment variables listed in `docs/architecture.md`. At least
   `PDS_URL`, `DEMO_PASSWORD` and `ACCESS_CODE`. `TAP_URL` is the private
   address Hyperindex already uses to reach Tap.
5. If `demo/seed-demo.ps1` was run on this network before, set `DEMO_PASSWORD`
   to the password given to it. The app then opens the existing accounts and
   recognises the statements already published.

`render.yaml` describes the same service as a Blueprint, if you prefer to
create it that way.

Because the app can sign records on the network, set `ACCESS_CODE` on any copy
others can reach. `READ_ONLY=1` turns it into a viewer.

For custom records to reach the index, Tap's `TAP_COLLECTION_FILTERS` must
include `com.marnalun.*` and Hyperindex must have the Lexicons in
`demo/lexicon-bundle.zip`. If either is missing the app shows it: as a hop
where events stop, or as records marked "unknown schema".

To run the same image anywhere else:

```
docker build -t custody-lab .
docker run --rm -p 10000:10000 -e PDS_URL=https://pds.example.com -e DEMO_PASSWORD=choose-one custody-lab
```

Nothing secret is built into the image. Every setting is read from the
environment when the container starts.

## Check it

```
npm run check    # types
npm test         # 85 unit tests
npm run build
```

The tests include one per storyline statement proving that its signer can
produce the same record from a form in their own app.

## Where things are

| Path | What is in it |
| --- | --- |
| `docs/design.md` | What the app is, how the screen is laid out, how it moves |
| `docs/architecture.md` | Services, the event model, writing, security, configuration, deployment |
| `docs/terminology.md` | The official terms the interface uses, with sources |
| `docs/critique-framework.md` | How to judge the app; `critique-v1.md` and `critique-v2.md` are two runs of it |
| `demo/` | The storyline (`demo-plan.txt`), PowerShell scripts that do the same from a terminal, synthetic private files |
| `lexicons/` | The five `com.marnalun.custody` Lexicons |
| `src/` | The app |
| `tools/` | A local network, and stand-ins for the downstream services |
