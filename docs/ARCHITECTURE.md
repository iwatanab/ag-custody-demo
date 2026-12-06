# Architecture

How the code is built, why, and how to change it. Start here if you are new
to the repo, or if you have lost the history of how it came to be: what is
written here is held by tests, so it stays true.

The app has one job (README.md): one signed-in account reads and writes every
Hypercerts record type, its own and everything others write about it. Two
rules shape all of the code:

- **The code speaks only Hypercerts and AT Protocol.** Record types and
  properties are named only by `typeName()` and `propertyName()`
  (`src/lexicon/names.ts`). The demo data has a subject; `demo/` is the only
  place it lives (CLAUDE.md, "Vocabulary policy"; `tests/vocabulary.test.ts`).
- **Every account is the same account.** Nothing is decided from the kind of
  account signed in. What a reference means comes from the property it sits
  in (`src/lib/relations.ts`), what waits for an answer from the lexicons' own
  cases (`src/lib/answers.ts`), how an account is tied to work from the
  records it wrote (`src/lib/involvement.ts`). `tests/everyone.test.ts` builds
  every demo account's Home, inbox and profile against `demo/expected.mjs`.

Design decisions trace to docs/PRINCIPLES.md (lower number wins); new
interface work is found and scored with docs/UX.md; interface changes are
checked with docs/CRITIQUE.md.

## How data flows

```
demo/data.mjs ── npm run demo:build ──▶ src/demo/  records, history, identities, pds, spaces, blobs
(the only subject matter)                  │
                                           ▼
src/state/store.tsx      the network's records, plus the account's writes on this device
                         (lib/repo: applyWrites, buildIndex: by URI, collection, repo, backlinks)
                         derived once per change: inbound() and waiting() (lib/answers)
src/state/spaces.tsx     the conversations the account is a member of (lib/spaces), kept
                         apart: space records never enter the store or its index
                                           │
                                           ▼
src/hypercert/   views of records, from their lexicons (Value, RecordChip, bodies, editor/)
src/shell/       the frame: left nav, right rail, bottom bar, drawer, Explore's chrome
src/screens/     one per route: Layout.Screen > Layout.Header > Layout.Content
src/app/         the routes (expo-router), one line each
```

Writes go one way: a view calls the store (`createRecord`, `putRecord`,
`deleteRecord`, or `togglePointer` in `src/lib/social.ts` for likes, reposts
and follows; the editor first checks the record against its lexicon with
`validateRecord`), the store keeps the write on the device, and every view
re-renders from the new index. Each write shows a toast with Undo
(`useToast`, `store.checkpoint()` / `store.revert()`). Messages go the same
way through `useChats()`.

## Layers

Each folder of `src` is a layer. A layer may import only the layers listed
for it; `tests/architecture.test.ts` fails on any other import.

| Layer | Holds | May import |
| --- | --- | --- |
| `demo` | The demo network, built by `npm run demo:build`. Never edited by hand. | nothing |
| `env` | The platform (`IS_WEB`, `IS_IOS`, `IS_ANDROID`). | nothing |
| `alf` | Bluesky's design system: atoms, themes, breakpoints, fonts, and `tones.ts`, where every colour is chosen. | env |
| `lexicon` | The lexicon documents, the documented names of types and properties, validation. | nothing |
| `lib` | Pure functions, each with tests. No React, no platform, no device. | lexicon |
| `state` | What is kept: the session, the store of records, conversations, the shell's state, device storage, blob files. | demo, env, lexicon, lib |
| `components` | Bluesky-style primitives: Layout, Button, Text, Link, Menu, Toast, Map, CountBadge. They draw; they read no records. | alf, env, lib, state (shell, storage and blobs only) |
| `hypercert` | Views of records: how any record, property or reference is drawn, and the editor that writes any type. Only `.tsx`. | alf, components, env, lexicon, lib, state |
| `shell` | The frame around the screens: navigation, its counts, Explore's views strip and scope line. | alf, components, env, hypercert, lexicon, lib, state |
| `screens` | One screen per route. No screen imports another. | alf, components, env, hypercert, lexicon, lib, shell, state |
| `app` | The routes: each file is `import {X} from '#/screens/Y'` and `export default X`. `_layout.tsx` holds the providers. | alf, components, env, screens, shell, state |

Pure functions that read the store take a small reader type
(`AnswerReader`, `WorkReader`, `PointerReader`, `TitleReader`), never the
store itself, so `lib` stays below `state` and tests can pass plain objects.

## One place for each decision

| Decision | Where | Held by |
| --- | --- | --- |
| Every route and its parameters | `src/lib/routes.ts` (`routes.record(uri)`, `routes.map({of})`, …) | tests/routes.test.ts, tests/architecture.test.ts |
| Which place a route belongs to | `src/lib/nav.ts` (`placeOf`) | tests/routes.test.ts, tests/names.test.ts |
| Every colour | `src/alf/tones.ts` (`tones(t)`, `FIXED`, `scrims`, `keyColors`) and the theme's atoms | tests/architecture.test.ts; contrast by scripts/critique.py |
| Type sizes, weights, line heights | ALF atoms (`a.text_sm`, `a.font_semi_bold`, `a.leading_snug`, `a.leading_target`) | tests/architecture.test.ts |
| A type's or property's name | `typeName()`, `propertyName()` | tests/names.test.ts, tests/vocabulary.test.ts |
| What a reference means | `src/lib/relations.ts` | tests/everyone.test.ts |
| What refers to an account, what waits for its answer | `src/lib/answers.ts` (`inboundTo`, `waitingFor`), read through `store.inbound()` and `store.waiting()` | tests/everyone.test.ts |
| A record's one-line name and screen title | `src/lib/summary.ts`, `src/lib/title.ts` | tests/store.test.ts |
| Map imagery | `src/lib/tiles.ts` | tests/scope.test.ts |

## Design system

The interface is Bluesky's ALF (`@bsky.app/alf` 0.2.2), ported in `src/alf`
and `src/components`. Use its atoms; do not set raw values.

- **Type**: Inter on every platform. Sizes `text_2xs` 9.4, `xs` 11.3, `sm`
  13.1, `md` 15, `lg` 16.9, `xl` 18.8, `2xl` 20.6, `3xl` 24.3 px. Leading
  `tight` 1.15, `snug` 1.3, `relaxed` 1.5 (multipliers; `Text` turns them
  into pixels), and `leading_target`, a 24px line for a link that stands
  alone. `Text` defaults to `text_sm` and `leading_snug`. Metadata (times,
  statuses, labels) is `text_xs`, as Bluesky sets the times in its
  conversations; `text_2xs` is kept for chart ticks and protocol strings
  (DIDs, CIDs) beside what they belong to.
- **Space**: `2xs` 2, `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 20, `2xl` 24,
  `3xl` 28, `4xl` 32, `5xl` 40. Screens use `useGutters` for their sides.
- **Layout**: every screen is `Layout.Screen`, then `Layout.Header.Outer`,
  then `Layout.Content` holding everything else, so all of it sits in the
  600px centre column at every width. A header `Slot` is one icon button
  wide; a button with words goes in `Layout.Header.Action`.
- **Colour**: `t.atoms` and `t.palette` from the theme; for text and solid
  fills where contrast matters, `tones(t)`, which picks the step that passes
  WCAG AA in light, dim and dark. Status never relies on colour alone.
- **Shared interaction**: `useToast` for what a write did, `MenuButton` for
  secondary actions, `ActionBar` under records, `FollowButton` for accounts,
  `FilterChip` for one-of-many filters, `CountBadge` for counts on navigation.

## Invariants and what holds them

| Invariant | Held by |
| --- | --- |
| Every demo record validates against its lexicon; every strong reference carries a CID it can point to; every blob is bundled under the CID of its bytes | tests/demo.test.ts |
| No subject-matter word outside `demo/` and `src/demo/` | tests/vocabulary.test.ts (`npm run vocab`) |
| Layers, pure lib, views as views, thin routes, a header on every file, every lib module tested, routes, colours and type each in one place | tests/architecture.test.ts |
| Every route builder opens a route file, and every route file is reached | tests/routes.test.ts |
| Every account finds what `demo/expected.mjs` says: Home, inbox, profile, conversations | tests/everyone.test.ts |
| Space records never reach the public store; only members see a space | tests/spaces.test.ts |
| No unused code | `npm run check` (`noUnusedLocals`, `noUnusedParameters`) |
| Every route at five widths (360, 390, 820, 1440, 1920) and three themes: no errors, no sideways scroll, no wrong-theme surface, AA contrast, 24px targets, accessible names, nothing outside the centre column, no control clipping its content | scripts/critique.py |
| Every kind of write and its Undo, at phone, tablet, desktop and wide | scripts/smoke.py |
| What each account comes to do, within a press budget | scripts/tasks.py |
| The iOS and Android bundles compile | `npx expo export -p ios -p android` |

## Recipes

**Draw a record type differently.** `src/screens/Record.tsx` picks the layout
by collection: `ActivityClaimView`, `CollectionView`, or `GenericRecordView`
for every other type. A type's body in lists is in `src/hypercert/bodies.tsx`;
its one-line name in `src/lib/summary.ts`. Any property is drawn by
`Value` from its lexicon definition, so a new format or reference kind is
added there, once, for every type.

**Add a screen.** Write `src/screens/Name.tsx` with a header comment saying
what it shows. Add the route file in `src/app/` (one import, one export), a
builder to `src/lib/routes.ts`, and calls of it to `CALLS` in
tests/routes.test.ts. If it is a place in the navigation, add it to
`placeOf` (`src/lib/nav.ts`) and `navItems` (`src/shell/nav.ts`). Add the
route to `scripts/critique.py` if it is not found from the data, and a task
to `scripts/tasks.py` for what a person comes to it to do.

**Add a pure function.** Put it in the `src/lib` module it belongs to, or a
new one whose header says what it holds and ends "Pure, with tests.", with
its tests in `tests/`. If it reads the store, give it a reader type.

**Add a write.** Call the store; show a toast with Undo from a checkpoint;
add a step to `scripts/smoke.py` that writes, checks, undoes and checks
again.

**Add demo data or an account.** Edit `demo/data.mjs`, run
`npm run demo:build`, say what each account now finds in `demo/expected.mjs`,
draw any picture with `python3 demo/images.py`, and run `npm test` and
`npm run vocab`: new data words can collide with code.

**Add a lexicon or a space type.** Put the app's own lexicons in
`lexicons/` (only the chat space type and message are the app's own); run
`npm run demo:build` to bundle them; name the type in `src/lexicon/names.ts`.
Record types that live only in spaces go in `spaceRecordTypes`, so they are
never offered as repo records.

**Add a primitive.** Port it from Bluesky's `src/components` where one
exists (see NOTICE.md: never its icons, logos or images), with ALF atoms
and `tones(t)`.

## The optimal state

What "done" looks like, measurably, and where the app stands.

1. **The structure explains itself.** Every rule in this document is a
   failing test when broken, and every file opens with what it holds.
   Reached: architecture, routes, vocabulary, demo and everyone tests.
2. **One source for every fact.** Routes, colours, type, names, relations,
   what refers to an account and what waits for an answer are each computed
   in one place and read everywhere else. Reached for all of these.
3. **No dead code.** The type checker rejects unused locals and parameters.
   Reached.
4. **Every screen, every device, every theme.** 0 failures from
   scripts/critique.py at five widths and three themes; smoke passes at four
   widths and every task within its budget at phone width. Reached in Round
   8 (docs/critique-log.md).
5. **Every account.** Each demo account's experience is specified in
   `demo/expected.mjs` and tested. Reached.

Beyond this round, in order of value:

- Pixel baselines per route and theme, so a visual change is seen in review
  and not only by its effect on the checks.
- Focus order and keyboard paths in scripts/critique.py, beside target size.
- A render budget: count renders per write on Home and a record page, and
  fail on regressions.
- An end-to-end run on iOS and Android, not only bundle compilation.
- Interface strings in one module, so a second language is a file, not a
  search.
