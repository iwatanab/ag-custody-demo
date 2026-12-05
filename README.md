# Hypercerts

A React Native app (Expo, with react-native-web) for one signed-in account to
read and write every record type in the
[Hypercerts lexicons](https://github.com/hypercerts-org/hypercerts-lexicon):
its own records, and every record other accounts write about them. It runs on
web, iOS and Android from one codebase.

The app runs its own demo PDS and network from data kept in this repo. Every
demo record validates against `@hypercerts-org/lexicon` 2.1.0, and the app is
not connected to any other network. Record types and properties are named
only as the lexicons and the Hypercerts documentation name them, and the code
holds no word of any subject matter: the demo data has a subject, the app
does not (see "Vocabulary policy" in [`CLAUDE.md`](CLAUDE.md)).

The previous app in this repo, Custody Lab, is archived unchanged in
[`archive/custody-lab/`](archive/custody-lab/).

## Run it

```sh
npm install
npm run web          # dev server in the browser
npm run ios          # or android: open in Expo Go or a simulator
```

Sign in with the handle the sign-in screen lists. The demo PDS accepts any
password. Records you write are kept on the device; Settings can download
them or discard them.

```sh
npm run check        # types
npm test             # unit tests, lexicon validation of the demo data, vocabulary policy
npm run vocab        # the vocabulary policy alone
npm run build:web    # static export to dist/
node scripts/serve.mjs 8081           # serve dist/ with deep links
python3 scripts/critique.py           # screenshots and automated UI checks
```

## What the app does

| Screen | Route | What it presents |
| --- | --- | --- |
| Sign in | any, signed out | Sign in to an account the demo PDS hosts |
| Activity claims | `/` | The account's activity claims and claims naming it as a contributor, on a shared time scale, filtered by work scope tag |
| Notifications | `/notifications` | Records other accounts wrote about the account's records or account, newest first, each with the answer the lexicons provide: an acknowledgement (acknowledged or rejected, with a comment) or a badge response |
| Any record | `/at/{did}/{collection}/{rkey}` | The record, the records that reference it grouped by type with the property they reference it through, and the raw record. `?cid=` shows an earlier version that a strong reference is pinned to |
| New record | `/new`, `/new/{nsid}` | Every record type in the documentation's sections; `?about=` lists only the types that can point at a record or account. The editor is generated from the lexicon, checks the record as it is written and shows it exactly as stored before writing |
| Edit record | `/at/{did}/{collection}/{rkey}/edit` | Updates a record in place (same AT-URI, new CID) |
| Locations | `/locations` | A map with satellite imagery of every location in a scope (`?of=` a record, a collection or an account; the signed-in account by default). Shade shapes by any measurement metric; press one to see what is recorded there |
| Measurements | `/measurements` | Every metric in a scope with its values at a glance; a metric's page charts every value, maps the located ones and lists the records |
| Collections | `/collections` | Collections with their items, weights and boards |
| Profile | `/at/{did}` | An account's profile and its repo, one tab per collection |
| Lexicons | `/lexicons`, `/lexicons/{nsid}` | Each record type with its records and its schema |
| Settings | `/settings` | The account, its repo (download, discard device changes), appearance |

Record routes mirror AT-URIs: replace `at://` with `/at/`.

## Design system

The layout, type scale, spacing, breakpoints and primitives are Bluesky's ALF
design system, ported from
[bluesky-social/social-app](https://github.com/bluesky-social/social-app)
(MIT) into `src/alf` and `src/components`. As in Bluesky's app:

- Desktop web has a left nav, a 600px centre column and a right rail; narrower
  windows collapse the nav to icons, then move it into a bottom bar and drawer.
- The web page scrolls as a document; iOS and Android scroll inside the screen.
- Inter is the typeface on every platform.

Light, dim and dark themes follow Settings on every platform, including the
web page's canvas, scrollbars and form controls. Where Bluesky's palette
falls short of WCAG AA in a theme, `src/alf/tones.ts` picks the step that
passes.

The app's mark is its own: two overlapping rounded squares, a record and a
record that references it (`src/components/Logo.tsx`; icons drawn by
`scripts/icons.py`). Bluesky's icons, logos and images are not copied. Icons
are [Lucide](https://lucide.dev) (ISC). See [`NOTICE.md`](NOTICE.md).

## Maps

`src/components/Map` is a tile map built from images and SVG only, so it is
the same code on web, iOS and Android. Imagery defaults to the U.S.
Geological Survey's public orthoimagery (no key; coarse worldwide, about a
metre per pixel in the United States). Set `EXPO_PUBLIC_IMAGERY_URL`,
`EXPO_PUBLIC_IMAGERY_MAX_ZOOM` and `EXPO_PUBLIC_IMAGERY_ATTRIBUTION` to use
another provider (`src/lib/tiles.ts`).

## Critique

[`docs/CRITIQUE.md`](docs/CRITIQUE.md) is the loop every interface change
goes through: `scripts/critique.py` photographs every route at four widths
and three themes and checks errors, overflow, wrong-theme surfaces, text
contrast, target size and accessible names; a rubric covers what needs a
person's eye. Findings are logged in
[`docs/critique-log.md`](docs/critique-log.md).

## Demo data

[`demo/data.mjs`](demo/data.mjs) holds one year of records about one farm:
the signed-in account's field boundaries, work and machine data, and the
records a clearinghouse, a quantification provider, a verification body, a
soil laboratory, a conservation district, a grain cooperative and a crop
advisor wrote about them. All are invented; [`demo/README.md`](demo/README.md)
says what they model. `scripts/build-demo.mjs` builds them into `src/demo/`
(`npm run demo:build`); the tests check that every record validates and that
every strong reference carries its target's CID.

## Layout

```
demo/            the demo data's subject matter, and nothing else
src/alf          tokens, themes, breakpoints, fonts, accessible tones
src/components   Layout, Button, Text, Input, TabBar, Avatar, Logo, icons
src/shell        left nav, right rail, bottom bar, drawer
src/hypercert    views of records, driven by the lexicons; editor/ writes any record
src/screens      screens; src/app holds their routes
src/lexicon      lexicon documents, documented names, validation
src/state        session, store and device storage
src/lib          pure functions with tests
tests            unit tests, demo data validity, vocabulary policy
docs             critique rubric and log
```
