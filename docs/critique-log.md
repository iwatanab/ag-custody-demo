# Critique log

Findings from each round of docs/CRITIQUE.md, newest first. Severity: must
fix, should fix, note.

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
