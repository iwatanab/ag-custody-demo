# Fencepost

Fencepost is a React Native app (Expo, with react-native-web) for one
signed-in account to read and write every Hypercerts record type: its own
records, and every record other accounts write about them. It runs its own
demo PDS and network from in-repo data valid against
`@hypercerts-org/lexicon` 2.1.0, and is not connected to any other network.

It is one Hypercerts app for everyone on the network: whoever did the work,
contributed, measured, assessed, gathered, funded or only reads. Every
account gets the same Home (what waits for its answer, the work it is tied
to), Explore, Chat, Notifications and profile, filled only by its records,
the records about them and the conversations it is a member of
(`docs/PRINCIPLES.md`, `docs/UX.md`).

The previous app, Custody Lab, is archived unchanged in `archive/custody-lab/`.

## Vocabulary policy (check with every change)

The app's code speaks only Hypercerts and AT Protocol. The demo data has a
subject; the app must never take it on.

- Record types and properties are named only as the lexicons and the
  Hypercerts documentation name them: type names from `src/lexicon/names.ts`,
  property labels from `propertyName()`. Other interface words are plain
  interface verbs and AT Protocol terms (repo, record, PDS, handle, DID, CID).
- No word of any subject matter, in identifiers, comments, strings or
  interface text, anywhere outside `demo/` and `src/demo/`. This holds for
  words that are also programming terms (use "property", not "field"; "key",
  not "seed").
- The app never assumes what kind of account is signed in or what work it
  does. Every account gets every record type and every action the lexicons
  allow; nothing is offered or hidden by account type.
- `npm run vocab` enforces this (`tests/vocabulary.test.ts`, also part of
  `npm test` and CI). It fails on any word in `tests/vocabulary/denied.txt`
  and on any of the demo data's own nouns that the lexicons do not use. When
  it flags a word, reword the code. Add a word to
  `tests/vocabulary/allowed.txt` only when it is a general word of software or
  the interface, with the reason on the same line.
- Run it on every change, including changes that only touch data, since new
  data words can collide with existing code.

## Rules

- Demo data lives in `demo/data.mjs`. `scripts/build-demo.mjs` is the engine
  that turns it into `src/demo/*` and holds no subject matter. Run
  `npm run demo:build`; never edit `src/demo/*` by hand.
- Profile pictures and logos are drawn by `python3 demo/images.py` into
  `demo/images/` (see `demo/README.md`); the build reads them as blobs. An
  organization's avatar is its brandmark, its organization record's `logo`
  the full logo.
- Demo accounts and organizations are invented. Handles end in `.test`; URLs
  use `.example` domains. No real organization's name appears in the data.
- Every demo record must validate against its lexicon, and every strong
  reference must carry its target's CID or the CID of a published earlier
  version (`tests/demo.test.ts`).
- One signed-in account (`src/demo/pds.json`). No screen acts as, or switches
  to, another account.
- Test as every account, not only the one that signs in.
  `tests/everyone.test.ts` builds each demo account's Home, inbox and profile
  and checks them against `demo/expected.mjs`, which must have an entry for
  every demo account: adding an account means saying there what it finds.
- Chat lives in atproto spaces: a conversation is a space of type
  `com.example.chat` (`lexicons/`, the only lexicons not from
  `@hypercerts-org/lexicon`), and each member writes messages to its own repo
  in it. Space records never enter the public store or its index
  (`src/state/spaces.tsx` keeps them apart), only spaces the signed-in
  account is a member of are exposed, and every conversation says who can
  read it and that it is not encrypted. Record types that live only in
  spaces are never offered as repo records.
- What a reference means comes from the property it sits in
  (`src/lib/relations.ts`): *about*, *names*, *answers*, *uses*, *points*.
  Only the lexicons' own cases ask for an answer (`src/lib/answers.ts`); how
  an account is tied to work comes from `src/lib/involvement.ts`. Never decide
  either from the type of account.
- The design system is Bluesky's (ported in `src/alf` and `src/components`).
  Do not copy Bluesky's icons, logos or images: see `NOTICE.md`. The app's
  mark is its own (`src/components/Logo.tsx`, `scripts/icons.py`).
- Text and solid fills use `tones(t)` (`src/alf/tones.ts`) where contrast
  matters, so they pass WCAG AA in light, dim and dark. Every colour is
  chosen in `src/alf`, and type is set only with ALF atoms.
- The source is in layers, and each imports only the layers below it
  (`docs/ARCHITECTURE.md`, held by `tests/architecture.test.ts`): `lib` is
  pure and tested, components read no records, no screen imports another,
  and each route file only renders its screen. Every file opens with a
  comment saying what it holds.
- Every route is built by `src/lib/routes.ts` (`routes.record(uri)`,
  `routes.map({of})`…); never write a path out. `tests/routes.test.ts`
  checks the builders against `src/app`.
- Views aggregate by scope (`src/lib/scope.ts`): the same map and charts take
  a record, a collection or an account. Do not build a view for one record
  type's use; add to the scope functions instead.
- Map imagery is configured in `src/lib/tiles.ts` and always shows its
  attribution. Maps inside pages are `MapPreview`; only the Locations screen
  uses `InteractiveMap`.
- Status never relies on colour alone. Only data moves.
- Design decisions trace to `docs/PRINCIPLES.md` (first principles, lower
  number wins). New interface work is found and scored with `docs/UX.md`
  (jobs, lenses, social patterns, backlog).
- Interface changes follow `docs/CRITIQUE.md`; log findings in
  `docs/critique-log.md`.
- Use the shared interaction layer: `useToast` for what a write did (with
  Undo through `store.checkpoint()`/`store.revert()`), `MenuButton` for
  secondary actions, `ActionBar` under records, `FollowButton` for accounts.
  Pointer records (like, repost, follow) go through `src/lib/social.ts`.
  What refers to the account and what waits for its answer are read from
  `store.inbound()` and `store.waiting()`, computed once in the store.
- Work on a feature branch and open a pull request. Do not push to `main`.

## Commands

- `npm run check` types (unused code is an error), `npm test` unit tests,
  `npm run vocab` the vocabulary policy alone, `npm run structure` the
  architecture and route tests alone.
- `npm run web` starts the dev server; `npm run build:web` exports to `dist/`.
- `node scripts/serve.mjs 8081` serves `dist/` with deep links.
- `python3 scripts/critique.py` photographs every route at phone and desktop
  in light and dark and runs the automated checks (`--all-widths
  --all-themes`, five widths up to 1920 and three themes, before a pull
  request).
- `python3 scripts/tasks.py` walks the task list at phone width and counts
  presses against each task's budget.
- `python3 scripts/smoke.py` does every kind of write and its undo in a
  browser at phone, tablet, desktop and wide widths, and fails on any page
  error. Run it before merging.
- `python3 scripts/icons.py` redraws the app icons from the mark.

## Where things go

`docs/ARCHITECTURE.md` has the layers, what each holds, and recipes for the
common changes.

- `demo/`: the demo data's subject matter, and nothing else: `data.mjs`
  (records, and conversations in spaces), `images.py`, and `expected.mjs`
  (what each demo account finds).
- `lexicons/`: the app's own lexicons (the chat space type and message),
  bundled with the Hypercerts lexicons by `npm run demo:build`.
- `src/alf`: tokens, themes, breakpoints, fonts (Bluesky's ALF), `tones`
  (every colour).
- `src/components`: Bluesky-style primitives (Layout, Button, Text, Input,
  Link, Menu, Toast, Map, FilterChip, CountBadge…). They read no records.
- `src/shell`: left nav, right rail, bottom bar, drawer, nav counts, and
  Explore's views strip and scope line.
- `src/hypercert`: views of records, driven by the lexicons; `editor/` writes
  any record type from its schema.
- `src/screens` and `src/app`: one screen per route, and the routes, one
  line each. Record routes mirror AT-URIs: `/at/{did}/{collection}/{rkey}`,
  with `?cid=` for a version and `/edit` to update one; all are built by
  `src/lib/routes.ts`.
- `src/state`: the session, the store (demo records plus the account's
  writes, with what refers to the account and what waits for its answer),
  the account's conversations (`spaces.tsx`), the shell's state, blob files
  and device storage (including saved files).
- `src/lib`: pure functions, each module tested (repo index and undo,
  relations, what refers to an account and what waits for its answer,
  involvement in work, notification groups, spaces and conversations,
  pointer records, record names and titles, routes and navigation places,
  editor helpers and memory, formatting, series, treemap, search, scopes,
  location shapes, maps and imagery, image thumbnails).
