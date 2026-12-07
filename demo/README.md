# Demo data

`data.mjs` is the demo data set: one year (2026) of records about one farm,
built by `scripts/build-demo.mjs` into `src/demo/` (147 records, 8 repos).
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

## Conversations

Seven conversations are held in atproto spaces (`src/demo/spaces.json`), each
a space of type `com.example.chat` whose members write messages to their own
repos in it. Ken talks with the laboratory about soil cores, with the
clearinghouse about the overlap on Creek bottom, with his crop advisor about
the nitrogen plan, with the verifier and the quantification provider together
about the year's verification, with the conservation district about the
cost-share and with the cooperative about the premium. Several messages
share a public record (an evaluation, a report, a receipt). The advisor's and
the cooperative's latest messages are unread. The seventh conversation is
between the verifier and the quantification provider alone: Ken is not a
member, and the app never shows it to him.

Ken last opened his notifications on 30 November (`seen` in `data.mjs`), so
what came after is new to him.

## What each account finds

Only Ken signs in, but the app is the same for every account, and
`expected.mjs` says what each one finds: what waits for its answer, how its
Home ties it to work, who wrote about it, what only uses its records, and
its conversations.
`tests/everyone.test.ts` builds every account's Home, inbox and profile and
checks them against it. Every account needs an entry, so adding one means
deciding what its experience should be; between them the accounts cover
every way of taking part (doing the work, contributing, measuring,
evaluating, gathering, funding, following). The app's code never reads the
file.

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

## Pictures

`python3 demo/images.py` draws `images/`, and `npm run demo:build` stores
each picture as a blob under the CID of its bytes. The script needs
matplotlib, numpy and Pillow, and the fonts named in its docstring.

Ken's avatar and banner are crops of two photographs supplied for the demo
(`images/source/`, with their metadata removed): his face, cropped above a
brand print on his shirt, and a cornfield at 3:1. Maya Ortiz's are crops of
two more: her head and shoulders among coffee plants, square and not close
in, with the mark on her cap painted out, since no crop of her face could
leave it out; and a soybean field from the tree line down, at 3:1.

An activity claim's `image` is optional, and most of a year's work goes
unphotographed, so only one of Ken's eight claims has one: strip-till and
plant corn, with a third supplied photograph of the rig working through
corn residue. It is cropped left of the cart and below the tractor at
1.91:1, so the maker's name on the hitch and the marks on the cart and the
tractor stay out of it. The other seven claims have no image, and every view
of a claim must read as well without one.

Neither collection has an avatar or a banner (both are optional), so each
collection's page starts with its title. A collection's page shows only the
pictures it has: both, the avatar over the banner's edge; a banner alone,
with no avatar; an avatar alone, over a banner of the theme's own colour, as
Bluesky draws a profile with no banner.

Each organization has three pictures, as the lexicons ask: its brandmark
(the symbol alone) as its profile avatar, its full logo (the symbol with its
name) in its organization record's `logo`, and a banner. Each mark comes from
a piece of invented history, told in the record's `longDescription` and in
the function that draws it:

| Organization | Founded | Mark | Story |
| --- | --- | --- | --- |
| Parcelmark Clearinghouse | 2019 | a pinwheel floor: four tiles round a small square | the lobby floor of its first office, the old land office. Every inch belongs to one tile, as every acre of every season belongs to one claim |
| Loamline Analytics | 2015 | three sight lines and the small triangle they leave | the founder's plane table. Three sightings never meet in a point; the true position lies in the "triangle of error", and every estimate is reported with its triangle |
| Halvard Assurance | 2009 | a tuning fork set in a standing stone | the founder's father, a piano tuner, checked every string against one fork. Halvard means guardian of the rock |
| Loess & Lime Soil Laboratory | 1962 | an italic ampersand that still shows its E and t | two laboratories, physical and chemical, in one building under a loess bluff, signing joint reports with an ampersand |
| Willowbend Conservation District | 1938 | a green shield crossed by a wavy band, with a rose thread | the seal the county librarian drew: in heraldry a wavy bend is a river, so a river's bend on green land |
| Cardinal Valley Grain Cooperative | 1921 | a hinge of two leaves opening from one pin | cardinal comes from the Latin cardo, a hinge: the elevator on the valley floor was the hinge between the farms of both slopes and the railroad |

Colour. Each organization has one dominant hue, spread round the wheel from
the others', and one accent opposite it on the painter's red–yellow–blue
wheel: its complement, or a hue beside the complement (split complement).

| Organization | Mark | Accent | Harmony |
| --- | --- | --- | --- |
| Parcelmark | indigo | vermilion | complements (blue, orange) |
| Loamline | deep teal | orange | complements (blue-green, red-orange) |
| Halvard | plum | chartreuse | complements (red-violet, yellow-green) |
| Loess & Lime | ochre | navy | complements (yellow-orange, blue-violet) |
| Willowbend | willow green | rose | complements (green, red) |
| Cardinal Valley | two cardinal reds | teal | split complement (red, blue-green) |

Backgrounds are pale tints of the dominant hue with a tenth of the mark's
saturation (chroma about 0.01 in OKLCH, against 0.08 to 0.2 for the marks),
so the mark carries the colour. Banners are soft gradients of the same hues,
light and low in saturation, with a faint echo of the story: the floor's
tiles, the sight lines, a struck fork's rings, the bluff's layers, wavy
bends, the valley's contours. Every mark stays inside a circle four fifths
of the image's width across, so a circular crop never cuts it.
