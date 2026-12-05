# Hypercerts

A React Native app (Expo, with react-native-web) that presents the
[Hypercerts lexicons](https://github.com/hypercerts-org/hypercerts-lexicon) as
an app: activity claims, and every record other accounts write about them.
It runs on web, iOS and Android from one codebase.

The app is not connected to any network. It reads demo data kept in this repo,
and every demo record validates against `@hypercerts-org/lexicon` 2.1.0. It
uses only the record type and property names that the lexicons and the
Hypercerts documentation use, and it is not tied to any one kind of work.

The previous app in this repo, Custody Lab, is archived unchanged in
[`archive/custody-lab/`](archive/custody-lab/).

## Run it

```sh
npm install
npm run web          # dev server in the browser
npm run ios          # or android: open in Expo Go or a simulator
```

```sh
npm run check        # types
npm test             # unit tests, including lexicon validation of the demo data
npm run build:web    # static export to dist/
node scripts/serve.mjs 8081   # serve dist/ with deep links
```

## What the screens show

| Screen | Route | What it presents |
| --- | --- | --- |
| Activity claims | `/` | Every `org.hypercerts.claim.activity`, newest first, with its period on a shared time scale and counts of the records written about it |
| Activity claim | `/at/{did}/org.hypercerts.claim.activity/{rkey}` | The claim's work scope, contributors, start and end dates, locations and rights, then the records that reference it, grouped by type, with the property each one references it through |
| Collection | `/at/{did}/org.hypercerts.collection/{rkey}` | Items with their weights, nested collections, and any board drawn from the collection |
| Any other record | `/at/{did}/{collection}/{rkey}` | The record's body, its properties as the lexicon defines them, and its inbound references |
| Account | `/at/{did}` | The account's profile and its records, one tab per collection |
| Lexicons | `/lexicons`, `/lexicons/{nsid}` | Each record type, grouped as the Hypercerts documentation groups them, with its records and its schema |
| New activity claim | `/new` | A form that follows the lexicon's property order, checks the record against the lexicon as it is written, and shows it exactly as it will be stored before it is created (in memory only) |

Record routes mirror AT-URIs, so any `at://` URI maps to a page by replacing
`at://` with `/at/`.

## Design system

The layout, type scale, spacing, breakpoints and primitives are Bluesky's ALF
design system, ported from
[bluesky-social/social-app](https://github.com/bluesky-social/social-app)
(MIT) into `src/alf` and `src/components`. As in Bluesky's app:

- Desktop web has a left nav, a 600px centre column and a right rail; narrower
  windows collapse the nav to icons, then move it into a bottom bar and drawer.
- The web page scrolls as a document; iOS and Android scroll inside the screen.
- Inter is the typeface on every platform.

Bluesky's icons, logos and images are not copied. Icons are
[Lucide](https://lucide.dev) (ISC). See [`NOTICE.md`](NOTICE.md).

## Demo data

`scripts/build-demo.mjs` writes `src/demo/*`: 133 records across 12 repos,
with images drawn by the script. All names, handles and URLs are made up:
handles end in `.test` and URLs use `.example` domains. To change the data,
edit the script and run `npm run demo:build`; the tests check that every
record validates and that every strong reference carries its target's CID.

## Layout

```
src/alf          tokens, themes, breakpoints, fonts
src/components   Layout, Button, Text, TextField, TabBar, Avatar, icons
src/shell        left nav, right rail, bottom bar, drawer
src/hypercert    views of records, driven by the lexicons
src/screens      screens; src/app holds their routes
src/lexicon      lexicon documents, documented names, validation
src/lib          pure functions with tests
src/state        the in-memory record store and its reference index
```
