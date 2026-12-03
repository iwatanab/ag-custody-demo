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

SvelteKit with TypeScript and the Node adapter, deployed as a Render Web
Service. Colours and type are in `docs/design.md`.
