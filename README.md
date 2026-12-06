# Fencepost

A React Native app (Expo, with react-native-web) for one signed-in account to
read and write every record type in the
[Hypercerts lexicons](https://github.com/hypercerts-org/hypercerts-lexicon):
its own records, and every record other accounts write about them. It runs on
web, iOS and Android from one codebase.

It is one app for everyone on a Hypercerts network: whoever did the work,
contributed to it, measured, assessed, gathered or funded it, and whoever
only reads. Every account gets the same screens, filled by what it has done:
what waits for its answer, the work it is tied to and how, what others
wrote about it, and its conversations, held in
[atproto spaces](https://atproto.com/guides/spaces) that only their members
can read.

The app runs its own demo PDS and network from data kept in this repo. Every
demo record validates against `@hypercerts-org/lexicon` 2.1.0, and the app is
not connected to any other network. Record types and properties are named
only as the lexicons and the Hypercerts documentation name them, and the code
holds no word of any subject matter: the demo data has a subject, the app
does not (see "Vocabulary policy" in [`CLAUDE.md`](CLAUDE.md)).

New to the code? Start with
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): how data flows, the layers
and what each may use, where each decision is made, the tests that hold all
of it, and recipes for the common changes.

The previous app in this repo, Custody Lab, is archived unchanged in
[`archive/custody-lab/`](archive/custody-lab/).

## Run it

```sh
npm install
npm run web          # dev server in the browser
npm run ios          # or android: open in Expo Go or a simulator
```

Sign in as `@kenhenderson.test` with the password `password`; the sign-in
screen shows both. Passwords are set in `demo/data.mjs` and kept in
`src/demo/pds.json`. Records you write are kept on the device; Settings can
download them or discard them.

```sh
npm run check        # types; unused code is an error
npm test             # unit tests, every account, the demo data, vocabulary, architecture, routes
npm run vocab        # the vocabulary policy alone
npm run structure    # the architecture and route tests alone
npm run build:web    # static export to dist/
node scripts/serve.mjs 8081           # serve dist/ with deep links
python3 scripts/critique.py           # screenshots and automated UI checks
python3 scripts/tasks.py              # tasks, with a press budget each
python3 scripts/smoke.py              # every write and its undo at four widths, no page errors
```

## What the app does

| Screen | Route | What it presents |
| --- | --- | --- |
| Sign in | any, signed out | Sign in to an account the demo PDS hosts |
| Home | `/` | Yours. First, what waits for your answer: only the lexicons' own cases (an evaluation of your record, a collection gathering it, an activity claim naming you, a badge award), answered in place, one account's records of a kind at once; the count is on the Home tab everywhere. Then the work you are tied to (wrote, contributed, wrote about, named, gathered, funded, following), the most recently active first, each card saying how and what was last written about it |
| Notifications | `/notifications` | Everything other accounts wrote about the account or its records, likes, reposts and follows included, newest first and grouped ("and 2 others"; a run of one account's records as one). What came since the account last looked is marked "New" and counted on the bell. A second tab (`?tab=answer`) holds what waits for an answer, answered in place as on Home |
| Chat | `/messages` | The account's conversations, after Bluesky's chat: each with the last message, its time and an unread mark, the most recently active first; the Chat tab counts those with unread messages. `?share=` picks a conversation to share a record in |
| Conversation | `/messages/{authority}/{key}` | A conversation: an atproto space of type `com.example.chat` whose members each write messages to their own repo in it. Who can read it is said at its top. Messages in bubbles by day and run, yours on the right; a shared record as a card; your messages can be deleted, with Undo |
| New chat | `/messages/new`, `?to=` | Choose one account, or several for a group; a direct conversation that exists already opens instead. The first message starts the conversation. Every other account's profile has a Message button that lands here |
| Explore | `/search` | The network's. Search (accounts, then records by type), with its views beside it: Map, By date, Measurements and Collections, all taking `?of=` a record, collection or account. Without a query: the network's work, newest activity first, the metrics measured and every account |
| Any record | `/at/{did}/{collection}/{rkey}` | The record, its answer controls and action bar, the records that reference it grouped by type with their answers under them, and the raw record (folded). Activity claims and collections say who wrote about them (what and how much each funded) and each contributor's answer to being named. `?cid=` shows an earlier version that a strong reference is pinned to |
| New record | `/new`, `/new/{nsid}` | Recently used types, then every record type in the documentation's sections; `?about=` lists only the types that can point at a record or account. The editor is generated from the lexicon, suggests the values already in use for a property, keeps drafts, checks the record as it is written, and before writing shows it exactly as stored, says it is public and names the accounts it will ask to answer |
| Edit record | `/at/{did}/{collection}/{rkey}/edit` | Updates a record in place (same AT-URI, new CID) |
| Map | `/locations` | Explore's map: satellite imagery of every location in a scope (`?of=` a record, a collection or an account; the signed-in account by default). Shade shapes by any measurement metric; press one to see what is recorded there |
| Measurements | `/measurements` | Explore's numbers: every metric in a scope with its values at a glance; a metric's page charts every value, maps the located ones and lists the records |
| Collections | `/collections` | Explore's collections, with their items, weights and boards |
| Profile | `/at/{did}` | Any account as anyone sees it: profile (Follow, or Edit profile for your own), what its repo sums to, and three tabs (`?tab=`): Work, the list its own Home shows; About, what other accounts wrote about it, by who wrote it, with its answers, and what only uses its records counted apart; All records, by type |
| By date | `/timeline` | Explore's timeline: every record of a scope and every record about them, by month (`?of=` an account for everything about its records) |
| Lexicons | `/lexicons`, `/lexicons/{nsid}` | Each record type with its records and its schema |
| Settings | `/settings` | The account, its repo (download, discard device changes), appearance |

Record routes mirror AT-URIs: replace `at://` with `/at/`. Every route is
built by `src/lib/routes.ts`, checked against the route files by
`tests/routes.test.ts`.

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

## Principles and UX framework

[`docs/PRINCIPLES.md`](docs/PRINCIPLES.md) states what Hypercerts are for and
the app's first principles, each with a test. [`docs/UX.md`](docs/UX.md) is
the framework for finding what to change: who is on the network, the jobs
they come to do, the balances the structure must hold, the lenses to walk
the jobs with, the pattern each job borrows, a review of the app's
foundational structures, what every demo account finds, and a scored
backlog.

`tests/everyone.test.ts` builds every demo account's Home, inbox and
profile and checks them against [`demo/expected.mjs`](demo/expected.mjs),
which must say what each account finds: the app is tested as every account
on the network, not only the one that signs in.

## Critique

[`docs/CRITIQUE.md`](docs/CRITIQUE.md) is the loop every interface change
goes through: `scripts/critique.py` photographs every route at five widths
(360 to 1920) and three themes and checks errors, overflow, wrong-theme
surfaces, text contrast, target size, accessible names, that everything of
a screen stays in its centre column, and that no control clips what it
shows; a rubric covers what needs a person's eye. Findings are logged in
[`docs/critique-log.md`](docs/critique-log.md).

## Demo data

[`demo/data.mjs`](demo/data.mjs) holds one year of records about one farm:
the signed-in account's field boundaries, work and machine data, and the
records a clearinghouse, a quantification provider, a verification body, a
soil laboratory, a conservation district, a grain cooperative and a crop
advisor wrote about them. All are invented; [`demo/README.md`](demo/README.md)
says what they model. `scripts/build-demo.mjs` builds them into `src/demo/`
(`npm run demo:build`), with seven conversations held in spaces
(`src/demo/spaces.json`), one of which the signed-in account is not a member
of and cannot see; the tests check that every record and message validates,
that every strong reference carries its target's CID, that every blob is
bundled under the CID of its bytes, and that nothing in a space reaches the
public repos. Profile pictures and the organizations'
logos are drawn by `python3 demo/images.py`.

## Layout

Each folder of `src` is a layer that imports only the layers above it in
this list; [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) says why, and
`tests/architecture.test.ts` holds it.

```
demo/            the demo data's subject matter, and nothing else
lexicons/        the app's own lexicons (chat in spaces), with the Hypercerts lexicons bundled at build
src/demo         the demo network, built from demo/ by npm run demo:build
src/env.ts       the platform
src/alf          Bluesky's design tokens, themes, breakpoints, fonts; every colour (tones.ts)
src/lexicon      lexicon documents, documented names, validation
src/lib          pure functions, each module tested; every route (routes.ts)
src/state        session, store of records, conversations, shell state, device storage
src/components   Bluesky-style primitives: Layout, Button, Text, Link, Menu, Toast, Map…
src/hypercert    views of records, driven by the lexicons; editor/ writes any record
src/shell        left nav, right rail, bottom bar, drawer, Explore's chrome
src/screens      one screen per route
src/app          the routes, one line each
tests            every account, the demo data, vocabulary, architecture, routes, and lib
scripts          the demo build, critique, tasks, smoke, icons, a static server
docs             principles, UX framework, architecture, critique rubric and log
```
