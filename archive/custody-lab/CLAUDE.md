# ag-custody-demo

A demo app for a closed AT Protocol network that tracks a low-carbon grain
attribute from field to claim, using Hypercerts record types plus five custom
`com.marnalun.custody.*` Lexicons. Read `docs/design.md` first, then
`docs/architecture.md` and `docs/terminology.md`.

## Rules

- Synthetic data only. No real farm, boundary, person or company in code, docs
  or fixtures. Accounts use role names (`willow-farm`, `parcel-clearing`).
- No secrets in the repository. Passwords, admin keys and access codes come
  from environment variables.
- No confidential third-party material, and nothing quoted from it.
- Labels use the official term where one exists (`docs/terminology.md`).
  Domain words and protocol words appear together. Custom types are marked.
- Only data moves. No decorative animation. Status never relies on colour
  alone.
- Every profile action signs exactly one record, and shows it before signing.
- The app never connects to Tap's `/channel`. Hyperindex is its consumer.
- `demo/private/*` is hashed byte for byte. Never reformat those files.
- Work on a feature branch and open a pull request. Do not push to `main`.

## Stack

SvelteKit 3 with Svelte 5 and TypeScript, the Node adapter, deployed as a
Render Web Service built from the `Dockerfile`. Colours and type are in
`docs/design.md`.

SvelteKit 3 differs from older versions: configuration lives in
`vite.config.ts`, the alias is `#lib/` with the file extension written out, and
`$app/state` replaces `$app/stores`.

## Commands

- `npm run check` types, `npm test` unit tests, `npm run build` production build.
- `npm run dev:net` starts a local PDS and PLC directory. Then run `npm run dev`
  with `PDS_URL`, `PLC_URL`, `DEMO_PASSWORD` and `SIMULATE_DOWNSTREAM=1`.
- `npm run dev:standins` starts protocol stand-ins for Relay, Jetstream, Tap
  and Hyperindex, to exercise the real adapters.
- `docker build -t custody-lab .` builds the image Render deploys. The
  Dockerfile copies only what the build reads; a new top-level folder the build
  needs must be added to it.

## Where logic goes

- Anything derived from records is a pure function in `src/lib/shared/` with a
  test. The server, the browser and the tests share it.
- `src/lib/server/writer.ts` is the only code that writes to the network.
- A new thing a user type can sign is one entry in `ACTIONS`
  (`src/lib/shared/actions.ts`), plus a prompt in `tasks.ts` if it answers
  something.
- Judge changes with `docs/critique-framework.md`.
