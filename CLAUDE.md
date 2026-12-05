# Hypercerts app

A React Native app (Expo, with react-native-web) that presents the Hypercerts
lexicons as an app: activity claims and every record other accounts write about
them. It runs on in-repo demo data that is valid against
`@hypercerts-org/lexicon` 2.1.0. It is not connected to any network.

The previous app, Custody Lab, is archived unchanged in `archive/custody-lab/`.

## Rules

- Pure Hypercerts and AT Protocol. Record types and properties are named only
  as the lexicons and the Hypercerts documentation name them: type names come
  from `src/lexicon/names.ts`, property labels from `fieldName()`. No
  use-case or brand words in the interface.
- Topic-agnostic. Nothing in the app is specific to one kind of work.
- Synthetic data only. No real person, organization or place in the demo data.
  Handles end in `.test`; URLs use `.example` domains.
- Demo data comes from `scripts/build-demo.mjs`. Edit the script and run
  `npm run demo:build`; never edit `src/demo/*` by hand.
- Every demo record must validate against its lexicon, and every strong
  reference must carry its target's CID (`tests/demo.test.ts`).
- The design system is Bluesky's (ported in `src/alf` and `src/components`).
  Do not copy Bluesky's icons, logos or images: see `NOTICE.md`.
- Status never relies on colour alone. Only data moves.
- Work on a feature branch and open a pull request. Do not push to `main`.

## Commands

- `npm run check` types, `npm test` unit tests.
- `npm run web` starts the dev server; `npm run build:web` exports to `dist/`.
- `node scripts/serve.mjs 8081` serves `dist/` with deep links;
  `python3 scripts/screenshots.py / --full` photographs routes at phone,
  tablet and desktop widths.

## Where things go

- `src/alf`: tokens, themes, breakpoints, fonts (Bluesky's ALF).
- `src/components`: Bluesky-style primitives (Layout, Button, Text, TabBar…).
- `src/shell`: left nav, right rail, bottom bar, drawer.
- `src/hypercert`: views of records, driven by the lexicons.
- `src/screens` and `src/app`: screens and their routes. Record routes mirror
  AT-URIs: `/at/{did}/{collection}/{rkey}`.
- `src/lib`: pure functions with tests (formatting, treemap, search).
