# Critique log

Findings from each round of docs/CRITIQUE.md, newest first. Severity: must
fix, should fix, note.

## Round 10: a collection's pictures are optional (December 2026)

A collection's `avatar` and `banner` are both optional, but its page always
drew both: an empty banner, and a type tile where the avatar goes, when
there was nothing to show. The two demo collections had generated pictures,
which are gone; neither has an avatar or a banner now. The page shows only
what a collection has. The four cases were checked in a temporary build at
phone and desktop widths in light, dim and dark, then the real data was
restored.

Automated: 870 screens at five widths and three themes, 0 failures. Smoke:
97 steps over four widths, no page or console errors. Tasks: 22 of 22
within budget. Unit tests: 199.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| A collection with neither picture | An empty banner and a type tile stood over the title, showing nothing the collection holds. | 9 | should fix | Neither is drawn: the page starts with the title, as other records' pages do. |
| A collection with a banner only | A type tile was drawn where the avatar goes. | 9 | should fix | The banner alone. |
| A collection with an avatar only | The banner was the theme's own colour behind the avatar. | 6 | note | Kept: it is Bluesky's default banner, `t.atoms.bg_contrast_25` (light #F9FAFB, dim #1C2736, dark #111822), as for a profile with no banner. |
| A collection with both | The banner, and the avatar over its edge. | 5 | note | Unchanged. |

## Round 9: a claim's image is optional (December 2026)

An activity claim's `image` is optional, and most work goes unphotographed,
yet every demo claim had a generated pattern for an image. Now only the
strip-till claim has one: a supplied photograph of the rig at work, cropped
left of the cart and below the tractor so the maker's name and marks stay
out of it. The seven other claims have none. Every screen that shows a claim
was then looked at with an image and without.

Automated: 870 screens at five widths and three themes, 0 failures. Smoke:
97 steps over four widths, no page or console errors. Tasks: 22 of 22
within budget. Unit tests: 199. iOS and Android bundles compile.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| A claim's page, Home, Explore, a profile's work | Without an image, a claim reads as a post without media: no gap where the image would be, and no placeholder. | 9 | note | None needed. |
| Collection items, record pages of other types | A record with no image was drawn as its type's icon on a colour made up from its AT-URI, so seven claims in one collection showed seven colours, which read as pictures the claims do not have. | 1 | should fix | A record shown by its type gets the type's icon on one plain tile, the same for every record. Accounts, contributors and badges, which are shown by name, keep their own colours. Principle 1 and rubric 9 now say it. |

## Round 8: every device, and a structure that explains itself (December 2026)

A tab bar drawn beside Notifications' column on wide screens and a clipped
"New chat" button were reported. Neither was caught, because no check
looked for either, so two checks were added first (`column` and `clipped`),
with a fifth width, 1920 px; then every route was swept at five widths and
three themes, every write done at four widths, and the code compared with
Bluesky's ALF and its own layers. What was found in the code is in the
second table; docs/ARCHITECTURE.md now says how the code is built, and
tests/architecture.test.ts and tests/routes.test.ts hold it.

Automated: 870 screens at five widths and three themes. The first light
sweep found 24 screens failing (the first five rows below). The first full
sweep after the fixes flagged the nav counts on 171 tablet screens: a count
placed over its icon's edge on purpose, which the check now tells from
content, while the counts moved clear of their labels. The final sweep: 870
screens, 0 failures in every check. Smoke: 97 steps over four widths (22 at
a phone, 25 at each wider one), no page or console errors. Tasks: 22 of 22
within budget. Unit tests: 199, among them the architecture and every
route. iOS and Android bundles compile.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Notifications, 820 px and wider | The tabs (All, Needs your answer) sat outside the centre column, at the window's left edge. | 7 | must fix | Inside `Layout.Content` with the rest of the screen. The new `column` check fails on anything of a screen outside its column. |
| Chat, 820 px and wider | "New chat" was squeezed into the header's one-icon slot and cut off. | 7 | must fix | `Layout.Header.Action`, a header place as wide as a button with words. The new `clipped` check fails on any control that cuts off what it shows. |
| New record, 820 px and wider | "Review" in the header was cut off the same way. | 7 | must fix | The same. |
| Entity follow, every width | The record followed showed as its raw AT-URI behind a web-link icon, cut off on phones. | 1 | must fix | An object that holds only a URI is drawn by the URI's format: an AT-URI as the record it names. |
| Attachment and rights records, phones | A file's web address was cut off at its end, hiding the file's name. | 7 | should fix | A web address shown as a value wraps whole; inside another link it keeps to one line. |
| Lists and record pages, 360 px | A long name left a bare "@" where its handle was cut, and a gap before the date. | 7 | should fix | Name and handle are one run of text that shortens from its end, as in Bluesky's post meta, drawn by one component (`NameAndHandle`) everywhere. |
| Explore, 1440 px and wider | The right rail's first heading touched the top of the window: its padding belonged to the search box the search screen hides. | 7 | should fix | The rail carries the padding. |
| Attachment and measurement pages | The body under the title repeated it. | 5 | should fix | A body under its record's title leaves out the property the title is made from. |
| Chat, record chips, contributors, work scope | Times, statuses and labels at 9.4 px. | 8 | should fix | 11.3 px (`text_xs`), as Bluesky sets the times in its conversations; 9.4 px is kept for chart ticks and protocol strings. |
| Navigation | Three counts drawn three ways; on the desktop nav a two-digit count ran into its label. | 6 | should fix | One `CountBadge`, placed as Bluesky places its counts: over the icon and clear of the label, ringed on the phone's tabs. |

| Code | Finding | Severity | Fix |
| --- | --- | --- | --- |
| Layers | Components imported the shell and the demo data; the store imported a component; a view of records imported a screen; three screens imported other screens. | must fix | Each module moved to the layer it belongs to (the shell's state and blob files to `src/state`, the collection row to `src/hypercert`, the scope line to Explore's chrome); a profile record redirects to its account instead of rendering another screen. `tests/architecture.test.ts` holds the layers. |
| Routes | Paths were written out by hand in every layer from the shell to the views, the same route's query built several ways. | must fix | `src/lib/routes.ts` builds every route; `tests/routes.test.ts` checks each builder against `src/app` and each route file against a builder. |
| One source | The store and the tests each computed what refers to an account, in two copies; four places computed what waits for an answer on every render. | should fix | `inboundTo` and `waitingFor` in `src/lib/answers.ts`, computed once in the store as `inbound()` and `waiting()`; the tests check the same function the app runs. |
| Pure functions | Record names, titles and pointer records lived among the views; a browser download lived among the pure functions. | should fix | `summary`, `title` and `social` in `src/lib` with reader types; the download with device storage. |
| Colours and type | Raw colours in five files outside `src/alf`, raw line heights in four. | should fix | `FIXED`, `scrims` and `keyColors` in `src/alf/tones.ts`; `leading_target` for a lone link's 24 px line. |
| Dead code | Nine unused exports (a whole list screen among them), six unused icons, and unused variables, props and imports. | should fix | Removed; `noUnusedLocals` and `noUnusedParameters` make it a type error. |
| Headers | Thirteen files did not say what they hold. | should fix | Every file opens with what it holds; the architecture test requires it. |
| Duplicates | Two filter chips and an Explore chip drawn by hand beside `FilterChip`. | note | `FilterChip` everywhere a filter is chosen. |

## Round 7: notifications and chat (December 2026)

A Notifications tab joined Home's inbox, and chat arrived, built on atproto
Spaces (public beta since 1 December) and shaped after Bluesky's chat: five
tabs, each counting what it means (docs/UX.md, section 6).

Automated: 696 screens at four widths and three themes; the first run found
18 failing (the two must-fix rows below), and after the fixes 696 screens
pass. Smoke: 47 of 47 steps, no page or console errors. Tasks: 22 of 22
within budget, five of them new. Unit tests: 170, among them every demo
account's conversations and the privacy of spaces. iOS and Android bundles
compile.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| New chat, every width and theme | A disabled primary button, "Choose who to chat with", put white on pale blue (1.65 to 1.95:1). | 8 | must fix | The button appears once someone is chosen; until then the line above the list says what to do. |
| Notifications, phones | A record's headline on its own line was a 17 px link. | 8 | must fix | A 24 px link line. |
| New chat, phones | "Next" in the header was squeezed into its 33 px slot and cut off. | 7 | must fix | A full-width button docked above the tab bar. |
| A new or short conversation | The composer floated under the last message, halfway up the screen. | 7 | should fix | The messages take at least a screen, so the composer sits at the bottom. |
| Conversation, on opening | The last message could sit half under the composer: the page grew after it scrolled to the end. | 7 | should fix | It scrolls to the end again once pictures and fonts settle. |
| Record types | The chat message type would have been offered as a record for your public repo. | P5 | must fix | Types that live only in spaces are kept out of the repo's types (`spaceRecordTypes`, tested). |
| Vocabulary | A comment used a demo-data noun and two demo names as an example. | – | must fix | Reworded: "A", "A and B". |
| Navigation | Three counts could blur into one. | P12, 17 | note | Home counts what waits for an answer, Chat unread conversations, Notifications what is new; each says so in words. |

## Round 6: a Hypercerts app for everyone (December 2026)

The first principles were rewritten around what Hypercerts are for, and the
app was restructured so that every account gets the same Home, Explore and
profile (docs/UX.md, section 6). Findings came from walking every job as
each demo account (through `tests/everyone.test.ts` and each account's
profile), then the automated checks, the task walk and the smoke test.

Automated: 612 screens at four widths and three themes, 0 failures; the two
views retitled afterwards rechecked (60 screens, 0 failures). Smoke: 37 of 37
steps, no page or console errors. Tasks: 17 of 17 within budget. Unit tests:
143, among them every demo account's Home, inbox and profile. iOS and Android
bundles compile.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Inbox | Every reference asked for an answer alike: a claim using a tag asked the tag's author to acknowledge it (8 asks for the clearinghouse), and an evaluation citing measurements asked their measurer (1). | P12 | must fix | What a reference means comes from its property (`src/lib/relations.ts`); only the lexicons' own cases ask (`src/lib/answers.ts`). |
| Home, every account but the doer | A timeline of followed accounts: the conservation district, which follows no one, never saw the claim it funded; evaluators saw their own work only as notifications. | P4, P9 | must fix | Home is what waits for your answer, then the work you are tied to, each card saying how (`src/lib/involvement.ts`). The same for every account. |
| Home, the doer | Contributor and contribution records showed as work, because others wrote about the claims that name them. | P7 | must fix | A record is work when it is a claim or a collection, or others wrote about it directly. |
| Home, the cooperative | Measurements the doer wrote, naming the cooperative as measurer, were tied as "Wrote about": the cooperative wrote none of them. | P6 | must fix | A tie of its own, "Named". |
| Inbox | An account named through someone else's contributor information record was never asked. | P6 | must fix | Such records are found and ask it, in the app and in the tests. |
| Inbox | Runs split by a time window: one account's evaluations of the same fields, written weeks apart, fell into separate groups below "Show all". | P12 | should fix | One account's records of one type are one group; each claim, collection and badge award asks alone (`inboxGroups`, tested). |
| Profiles | Tabs for activity claims and collections, the shape of the account that did the work; a funder's profile had only its raw records. | P4 | must fix | Work (the list that account's Home shows), About (what others wrote, by author, with answers; use counted apart), All records. Tabs can be linked (`?tab=`). |
| Work pages | Nothing said who stands behind a piece of work, or whether its contributors agreed to being named. | P6, P8 | should fix | "Who wrote about it" by account, with what each paid; each contributor's answer, in words and an icon. |
| Activity claim cards | The claim's image sat where an author's picture sits and read as one. | 5 | should fix | The author's picture leads; the claim's image is media in the card. |
| Record review | Did not say the record is public, or whom it would ask to answer. | P5, P6 | should fix | "Public" and "Asks for an answer", naming the accounts. |
| Right rail, desktop Home | Repeated Home's inbox beside it. | P16 | should fix | Not shown on Home. |
| Work cards, phone | Latest-activity and answer lines cut at one line ("wrote a f…"). | 5 | should fix | Two lines. |
| Profiles of small accounts | Tie filters over a list of one item. | P16 | should fix | Filters appear for more than three items with more than one tie. |
| Profile, About | "Uses … 8 · 8 activity claims" said the count twice. | 9 | note | The caption names the type once. |
| Explore's views | The Map chip opened a screen titled Locations, and By date one titled Records, by date. | 9 | should fix | Each view is titled as its chip names it; the subtitle counts what it holds. |
| Vocabulary | "credit", denied as a market word, named the relation and a tie. | – | must fix | The relation is *names*; the tie is "Contributed". |
| Tasks | The restructure moved two jobs one press deeper: the map is one of Explore's views, and likes are given on a record's page, since work cards carry no action bar. | P11, P13, P16 | note | Their budgets rose from 2 to 3 as a foundations decision; answering a run held at 2 once the inbox grouped by account. Five tasks are new. |

## Round 5: profile pictures and logos (December 2026)

Ken's photographs and the organizations' brandmarks, logos and banners
replaced the generated profile pictures; each organization record now holds
its full logo, its founding date and its story.

Automated: 540 screens at four widths and three themes, 0 failures. Smoke: 37 of 37 steps, no page or console
errors. Tasks: 13 of 13 within budget. iOS and Android bundles compile and
carry the JPEG pictures.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Organization record, Properties | The logo's thumbnail was a fixed 96 by 64 crop, which cut the 3:1 logo down to its middle: half a name and no mark. | 1 | should fix | Thumbnails keep the image's own shape, from 1:2 to 3:1 (`thumbnailRatio`, tested). |
| Record editor, image properties | The same crop at 56 px square. | 1 | should fix | The same rule, 56 px tall. |
| Avatars | Checked at 24, 42 and 90 px in light, dim and dark: every brandmark stays clear of the circular crop. | 7 | note | Marks keep within a circle four fifths of the image across. |
| Profiles, dim and dark | The organizations' light banners are bright against dark screens. | 6 | note | Banners are record content (`RECORD_CONTENT`) and look the same in every theme, as photographs do; theirs are light and low in saturation by design. |
| Banners | Random dither kept the soft gradients from banding but made each banner about 480 KB; as JPEG they banded. | 7 | note | A 4 by 4 ordered dither: no banding, 136 to 214 KB each. |

## Round 4: bug sweep before merging (December 2026)

A new smoke test (`scripts/smoke.py`) did every kind of write and its undo
at phone and desktop width; the rest came from reading the riskier code.

Automated: 540 screens at four widths and three themes, 0 failures. Smoke: 37 of 37 steps, no page or console
errors. Tasks: 13 of 13 within budget. iOS and Android bundles compile.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Record editor, native | A draft could be overwritten by the empty form before the device had read it back (native reads are asynchronous). | P5 | must fix | Saving starts only once the saved draft has been read. |
| Home | A run of measurements without numeric values showed a card with nothing to open. | P1 | should fix | Such a run is listed, like any other. |
| Record menu, record panel | Copying where the browser refuses the clipboard failed with an unhandled error. | 8 | should fix | A message says the browser did not allow it; the panel ignores it quietly. |
| Search | One match read "1 results". | 9 | should fix | "1 result". |
| Search, phone web | The keyboard opened over the explore page on arrival. | 7 | should fix | The box takes focus only on wider screens. |
| Menus, Android | The back button left the menu open over the previous screen. | 7 | should fix | Back closes the menu first. |
| Code | Three files had been formatted with the formatter's defaults (double quotes, semicolons), unlike the rest of the code. | – | should fix | Restored to the house style; they differ from before only where they were meant to. |
| Sign-in | The demo PDS accepted any password. | P5 | note | Each hosted account has a password; a wrong one is refused under the Password field. |

## Round 3: first principles, social patterns, structure by intent (December 2026)

docs/PRINCIPLES.md and docs/UX.md were written first; this round walked each
job in docs/UX.md with its lenses and rebuilt the structures that did not
serve them (docs/UX.md, section 4).

Automated: 540 screens at four widths and three themes, 0 failures. Tasks: 13 of 13 within budget (four new: like a
record, acknowledge a run, unfollow and follow, find by search).

| Screen | Finding | Principle / rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Home | Showed only the account's own activity claims: nothing said what other accounts did, or what they wrote about yours. | P9, P13 | must fix | A timeline (`src/lib/feed.ts`, tested): followed accounts, records about yours, your own; runs grouped, reposts headed, answers threaded. |
| Navigation | Organised by record type, like a database browser; no Search on phones. | P9, P13 | must fix | Home, Search, Locations, Notifications, Profile on phones; Measurements and Collections beside them on wider screens; Lexicons in Settings, the drawer and the rail. |
| Every record | A like or repost took a type choice, a form and a review: four presses or more. | P11 | must fix | Action bar under every record: one press, undone by the same press, counts beside each. |
| Every write | Writes happened silently; deleting asked for confirmation every time. | P12 | must fix | A message for every write, with Undo (`store.checkpoint()`, `store.revert()`, tested). Deleting asks first only when other accounts' records reference the record. |
| Profiles | One tab per record type, up to 27; no way to follow an account. | P13, P14 | must fix | Follow (or Edit profile), and three tabs: activity claims, collections, all records with type chips. |
| Lists everywhere | An answer and what it answers were on different pages. | P7 | must fix | Answers are threaded under the record they answer in every row and card. |
| Notifications | Answer buttons on every record about yours, including those the lexicons do not ask an answer for; six evaluations from one account were six separate answers. | P10, P14 | must fix | Buttons only where an answer is expected; runs grouped, with "Acknowledge all" and Undo; "All answered" when the inbox is empty. |
| Record editor | Knew the schema but nothing else: no types used before, no values in use, no drafts. | P11 | should fix | Recently used types; values already in use as chips that narrow as you type (`src/lib/suggest.ts`, tested); you first among accounts; Today for dates; drafts kept and offered back. |
| Search | Records only, one long list per type, and an empty page before typing. | P9, P13 | should fix | Accounts first, three per type until asked; without a query, recent searches, metrics, accounts to follow and ways in. |
| Activity claim page, phone | The action bar sat under every fact of the claim, off the first screen. | P14 | should fix | Actions under the title and summary; facts follow. |
| Timeline | Interleaved runs of two metrics by one account were not grouped. | P14 | should fix | Runs are found by account and type, then split by metric and unit. |
| Timeline, measurement groups | A list repeated each value under the chart that shows them. | P14 | should fix | Chart and map only; the metric links to its page. |
| Rows and cards, phone | The account name was cut before the handle ("Ken Henders… @kenhenderso…"). | 7 | should fix | The name keeps up to 72% of the line; the handle gives way first. |
| Rows with account chips | Links inside links: invalid on the web and announced twice. | 8 | must fix | A link inside a link renders as plain content (`useInsideLink`). |
| Tabs, chips, toggles (web) | Selected and checked states were not exposed: react-native-web 0.21 ignores `accessibilityState`. Caught by a task. | 8 | must fix | ARIA props (`aria-selected`, `aria-checked`, `aria-expanded`, `aria-disabled`) everywhere. |
| Bottom bar and left nav | Pressing the current tab stacked a second copy of the screen. | 7 | should fix | The current tab scrolls to the top, as Bluesky's does. |
| Record editor and type list | Help text stopped at "e.g." ("…related to one or more records (e.g."). | 1 | should fix | First sentences skip abbreviations (`firstSentence`, tested). |
| Menus | The first item was painted as focused when opened by pointer. | 8 | note | Focus shows the browser's ring, which appears for keyboard use only. |
| Right rail on Search | A second search box beside the screen's own. | P14 | note | Hidden on the search screen. |
| Settings | Deleting a record written only on this device kept counting as a device change. | P5 | note | Such a record leaves no trace in the device's writes. |

## Round 2: maps and aggregate views (December 2026)

Automated: 492 screens at four widths and three themes, 0 failures. Tasks:
7 of 7 within budget.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Every location drawing | Shapes floated on a grid with no ground under them; several locations could not be compared. | 5a | must fix | A tile map with satellite imagery (`src/components/Map`), still inside pages, interactive on Locations. |
| Whole app | Measurements could be read only one record at a time; no view across a collection or a repo. | 5a | must fix | Scopes (`src/lib/scope.ts`): Measurements and Locations take any record, collection or account; stats link to both. |
| Locations | Pressing a shape did nothing: SVG press events did not reach shapes under the pan handler. | 4 | must fix | Presses are hit-tested against the shapes (`src/lib/hit.ts`, tested). |
| Locations | Labels of nearby points were drawn over each other. | 5 | should fix | Labels are placed largest shape first; one that would overlap is left out. |
| Measurements index | "24.81 in in all" for a unit called "in". | 5 | should fix | "24.81 in total". |
| Metric page | A metric measured at one location showed a map with only its latest value. | 1 | should fix | The map appears when values sit at two or more locations. |
| Measurement page, dark | The highlighted bar was a light surface. | 6 | should fix | Highlight uses the next step up, not the lightest. |
| Tasks | "Measurements" in the bar and "…: all measurements" on the map matched the same name. | 8 | note | Distinct by exact name; both lead to the same data. |

Not verified here: real imagery. The imagery host cannot be reached from
the build environment, so screenshots use labelled stand-in tiles; tile
addresses are checked by unit tests and by the requests the map makes.

## Round 1: single-account data wallet (December 2026)

Automated: 148 screens at phone and desktop, light and dark, then 222 with
dim, then 444 at all four widths and three themes. Final run: 0 failures in
every check.

| Screen | Finding | Rubric | Severity | Fix |
| --- | --- | --- | --- | --- |
| Every screen, dark themes | React Navigation drew its default light grey (rgb 242, 242, 242) behind each screen. | 6 | must fix | The navigator takes the app's theme (`_layout.tsx`). |
| Web, any theme | The page canvas, scrollbars and form controls followed the operating system, not the app's theme. | 6 | must fix | `public/index.html` sets the theme before load; the app keeps `html` in step. |
| Native | Appearance choices were not saved between launches; Android ignored the system theme. | 6 | must fix | Stored with AsyncStorage; expo-system-ui added. |
| Dim theme | White on primary_500 is 4.27:1, primary_500 text on the background 3.97:1. | 8 | must fix | `src/alf/tones.ts` picks the passing step per theme. |
| Light theme | Positive text 4.12:1; lowest-contrast grey text 2.94:1 (DIDs, CIDs, axis years, "required"). | 8 | must fix | positive_700 in light; text never uses contrast_low. |
| Record pages, phone | One-line links 17–23 px tall. | 8 | must fix | Links are at least 24 px; URL and NSID links take a 24 px line. |
| Left nav | Items centred after the target-size change. | 7 | must fix | Links no longer set `justifyContent`. |
| Notifications | Each card repeated the record's title above a body that shows it. | 5 | should fix | Body only, for types whose body says more than the headline. |
| New record form | "Must have the property title" shown before anything was typed. | 9 | should fix | Property errors wait for an edit or a review attempt. |
| Activity claim, locations | Six cards, each printing its GeoJSON under a drawing of it. | 5 | should fix | One map with every shape labelled by `name`, then a list. |
| Measurement charts | Values in a ratio unit (bu/ac) were summed ("177.3 bu/ac across 3"); bars sharing one period were labelled by that period. | 1 | must fix | Ratios and shares show their range; bars sharing a period are labelled by location. |
| Notifications | A funding receipt to the account and for its claim read "about you". | 5 | should fix | The account's records are preferred over its DID as what a record is about. |
| New record form, phone | The header's "Review" button was cut off by the 33px header slot. | 7 | must fix | Shown from tablet width up; the form ends with "Review record". |
| Board preview, dark themes | Flagged as a light surface. | 6 | note | It draws the board record's own `backgroundColor`: marked as record content. |
