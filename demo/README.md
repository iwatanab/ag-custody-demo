# Demo data

`data.mjs` is the demo data set: one year (2026) of records about one farm,
built by `scripts/build-demo.mjs` into `src/demo/` (146 records, 8 repos).
This folder is the only place the subject matter lives; the app's code may
not use its words (see CLAUDE.md, "Vocabulary policy").

## Who is in it

Ken Henderson is the only account that signs in. His repo is his data
wallet: field boundaries (locations and zone features), the year's work as
activity claims, and what his machines and sensors recorded (planter,
applicator and yield monitor exports, fuel logs, a rain gauge), with rights
that state the terms on which others may read it.

Every other account is invented and writes records about his:

| Account | Role | Writes |
| --- | --- | --- |
| Parcelmark Clearinghouse | claims clearinghouse | work scope tags for practices; evaluations that each boundary and period is claimed once (one found an overlap, and the boundary was corrected); a source badge; an evaluation that two programs' claims stack without double counting |
| Loamline Analytics | quantification provider | cover crop biomass from imagery; a preliminary evaluation Ken rejected and a revised one; modelled soil carbon change by field; corn carbon intensity; a report |
| Halvard Assurance | verification body | a verification evaluation of the year with the measurements it re-ran; a badge award; a signed statement |
| Loess & Lime Soil Laboratory | soil laboratory | soil organic carbon and bulk density by field; the lab report |
| Willowbend Conservation District | cost-share program | an evaluation against the practice standard; a funding receipt |
| Cardinal Valley Grain Cooperative | grain buyer | bushels delivered; a premium program collection; a funding receipt |
| Maya Ortiz | crop advisor | the nutrient management plan; an evaluation of the nitrogen claim |

Ken's answers are records too: acknowledgements (one rejection, with his
reason), badge responses, follows.

## What it is modelled on

- OpenTEAM's Ag Data Wallet research (openteamag.gitlab.io/agricultural-data-wallet):
  producers want their data in one place they control, entered once and
  reused, with provenance (who added what, when), consent terms they can read,
  and export. In this data set, the repo is the wallet. The rights record
  states the data-use terms, and acknowledgements are how Ken accepts or
  rejects what others write.
- Claims clearinghouses for agricultural supply chains, which register a
  field boundary and a period and check them against every other claim, so
  one outcome is not sold twice.
- Quantification and verification of practice outcomes from farm records,
  machine data, soil cores and imagery, then independent verification.

Numbers (yields, rates, soil carbon, payments) are plausible but made up.
Coordinates sit on a section grid and are not anyone's land.
