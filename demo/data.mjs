// The demo data set: one year (2026) of records about one farm.
//
// Ken Henderson is the only account that signs in to the app. His repo is his
// data wallet: field boundaries, the work done on them, and what his machines
// and sensors recorded. Every other account here is someone who wrote records
// about his: a claims clearinghouse, a quantification provider, a verification
// body, a soil laboratory, a conservation district, a grain cooperative and a
// crop advisor. All of them are invented. Handles end in `.test` and URLs use
// `.example` domains.
//
// This is the only place the subject matter lives. The app's code must not use
// any of these words; tests/vocabulary.test.ts checks that on every change.
// See demo/README.md for what the records model and why.

import {createHash} from 'node:crypto'

const CRS84 = 'http://www.opengis.net/def/crs/OGC/1.3/CRS84'

// Four-tone palettes for the images the build generates (record images and
// icons). Profile pictures and logos are drawn by demo/images.py.
const SOIL = ['#F4EEE6', '#D9C3A5', '#8C6A43', '#4A3520']
const LEAF = ['#EDF6E4', '#A9D58B', '#4E8F2C', '#24461A']
const STRAW = ['#FBF4DC', '#EBD28A', '#C79A2E', '#6E5212']
const RUST = ['#FBEAE2', '#EFA889', '#C0532A', '#5E2512']
const SLATE = ['#F1F3F6', '#C6CFDB', '#5D6C82', '#252F3D']
const PLUM = ['#F4ECF7', '#CDA9DC', '#7E4A99', '#3D2049']

export default function data({actor, put, sref, didObj, text, link, image, smallImage, largeImage, smallFile, largeFile, earlier, space}) {
  // ------------------------------------------------------------- accounts
  const ken = actor('ken', 'kenhenderson.test')
  const clearing = actor('clearing', 'parcelmark.test')
  const quant = actor('quant', 'loamline.test')
  const verifier = actor('verifier', 'halvard.test')
  const lab = actor('lab', 'loessandlime.test')
  const district = actor('district', 'willowbend.test')
  const coop = actor('coop', 'cardinalvalley.test')
  const advisor = actor('advisor', 'mayaortiz.test')

  const at = (date, time = '09:00') => `2026-${date}T${time}:00.000Z`
  const day = date => `2026-${date}T00:00:00.000Z`
  const locStr = string => ({$type: 'app.certified.location#string', string})
  const identity = did => ({$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: did})
  const role = r => ({$type: 'org.hypercerts.claim.activity#contributorRole', role: r})
  const score = (value, min = '0', max = '100') => ({min, max, value})
  const profile = (repo, v) => put(repo, 'app.certified.actor.profile', v, {rkey: 'self'})
  const organization = (repo, v) => put(repo, 'app.certified.actor.organization', {langs: ['en'], visibility: 'public', ...v}, {rkey: 'self'})
  // Pictures drawn by demo/images.py: an organization's brandmark is its
  // avatar, its full logo goes in its organization record, and its banner is a
  // gradient in the same colours. Ken's are cropped from two photographs.
  const avatarOf = name => smallFile(`images/${name}-mark.png`)
  const bannerOf = name => largeFile(`images/${name}-banner.png`)
  const logoOf = name => smallFile(`images/${name}-logo.png`)
  const founded = date => `${date}T00:00:00.000Z`

  // -------------------------------------------------------------- profiles
  profile(ken, {
    displayName: 'Ken Henderson',
    description:
      'Fourth-generation corn and soybean farmer. Field boundaries, machine data and everything others record about my fields, kept in my own repo.',
    pronouns: 'he/him',
    langs: ['en'],
    avatar: smallFile('images/kenhenderson-avatar.jpg'),
    banner: largeFile('images/kenhenderson-banner.jpg'),
    createdAt: at('01-05', '07:30'),
  })
  profile(clearing, {
    displayName: 'Parcelmark Clearinghouse',
    description: 'Checks that each field and season is claimed once, across every program and registry.',
    langs: ['en'],
    website: 'https://parcelmark.example',
    avatar: avatarOf('parcelmark'),
    banner: bannerOf('parcelmark'),
    createdAt: at('01-03'),
  })
  organization(clearing, {
    legalName: 'Parcelmark Clearinghouse, Inc.',
    organizationType: ['company'],
    publicEmail: 'sources@parcelmark.example',
    urls: [{url: 'https://parcelmark.example/rulebook', label: 'Rulebook'}],
    foundedDate: founded('2019-03-04'),
    logo: logoOf('parcelmark'),
    longDescription: text(
      'A clearinghouse for environmental claims on farmland. Members submit a boundary and a period; the clearinghouse checks it against every other registered source and registry, then monitors it until the claim expires.\n\n' +
        'Our first office was the old county land office, whose lobby floor is laid in a pinwheel: four long tiles turning around one small square, wall to wall. Every inch of that floor belongs to exactly one tile, with no gaps and no overlaps, and that became our rule for claims: every acre of every season belongs to exactly one claim. Our mark is one turn of the floor. The small square is the parcel being cleared.',
    ),
    createdAt: at('01-03', '09:05'),
  })
  profile(quant, {
    displayName: 'Loamline Analytics',
    description: 'Quantifies practice outcomes from field records, machine data, soil samples and imagery.',
    langs: ['en'],
    website: 'https://loamline.example',
    avatar: avatarOf('loamline'),
    banner: bannerOf('loamline'),
    createdAt: at('01-09'),
  })
  organization(quant, {
    legalName: 'Loamline Analytics LLC',
    organizationType: ['company'],
    urls: [{url: 'https://loamline.example/methods', label: 'Methods'}],
    foundedDate: founded('2015-09-14'),
    logo: logoOf('loamline'),
    longDescription: text(
      'Loamline quantifies what changed in a field, and how sure anyone can be of it.\n\n' +
        'Our founder, Ines Vahl, was a land surveyor before she studied soil. She learned to fix a position on her grandmother’s plane table: sight three known points, rule three lines, and see where they cross. Real lines never meet in one point. They leave a small triangle, the triangle of error, and the true position lies inside it. We report every estimate with the triangle it falls in, and our mark is the three sight lines and the triangle they leave.',
    ),
    createdAt: at('01-09', '09:05'),
  })
  profile(verifier, {
    displayName: 'Halvard Assurance',
    description: 'Independent validation and verification of field-level claims.',
    langs: ['en'],
    website: 'https://halvard.example',
    avatar: avatarOf('halvard'),
    banner: bannerOf('halvard'),
    createdAt: at('01-14'),
  })
  organization(verifier, {
    legalName: 'Halvard Assurance Partners',
    organizationType: ['company'],
    foundedDate: founded('2009-05-11'),
    logo: logoOf('halvard'),
    longDescription: text(
      'Siri Lund founded the firm and named it for her father, Halvard, a piano tuner. She grew up watching him check every string against one tuning fork: a reference that does not drift, and does not care whose piano it is held to. Verification should work the same way.\n\n' +
        'Our mark is his fork set in a standing stone. Halvard means guardian of the rock, and a reference has to stay put.',
    ),
    createdAt: at('01-14', '09:05'),
  })
  profile(lab, {
    displayName: 'Loess & Lime Soil Laboratory',
    description: 'Soil testing: organic carbon by dry combustion, bulk density, pH and nutrients.',
    langs: ['en'],
    avatar: avatarOf('loessandlime'),
    banner: bannerOf('loessandlime'),
    createdAt: at('02-02'),
  })
  organization(lab, {
    legalName: 'Loess & Lime Soil Laboratory, Inc.',
    organizationType: ['company'],
    foundedDate: founded('1962-04-02'),
    logo: logoOf('loessandlime'),
    longDescription: text(
      'Two laboratories in one building at the foot of a loess bluff: a geologist’s on the ground floor, measuring the soil’s grains and how tightly they pack, and a chemist’s upstairs, measuring its lime, carbon and pH.\n\n' +
        'Their first joint report was signed with an ampersand drawn where the two signatures met, and every report since has been signed the same way. Our mark is that ampersand, in the old italic form that still shows its letters: E and t, et, and.',
    ),
    createdAt: at('02-02', '09:05'),
  })
  profile(district, {
    displayName: 'Willowbend Conservation District',
    description: 'Cost-share for conservation practices in the county.',
    langs: ['en'],
    website: 'https://willowbend.example',
    avatar: avatarOf('willowbend'),
    banner: bannerOf('willowbend'),
    createdAt: at('01-20'),
  })
  organization(district, {
    legalName: 'Willowbend Conservation District',
    organizationType: ['government'],
    foundedDate: founded('1938-06-20'),
    logo: logoOf('willowbend'),
    longDescription: text(
      'When the district was chartered, its first supervisors asked the county librarian, who knew heraldry, to draw it a seal. She drew a green shield crossed by a wavy silver band. In heraldry a diagonal band is called a bend, and a wavy one is a river: a river’s bend on green land, Willowbend.\n\n' +
        'We still use her shield, with the river’s current running down the middle of the band.',
    ),
    createdAt: at('01-20', '09:05'),
  })
  profile(coop, {
    displayName: 'Cardinal Valley Grain Cooperative',
    description: 'Member-owned elevator. Pays a premium for lower-carbon-intensity corn.',
    langs: ['en'],
    website: 'https://cardinalvalley.example',
    avatar: avatarOf('cardinalvalley'),
    banner: bannerOf('cardinalvalley'),
    createdAt: at('01-12'),
  })
  organization(coop, {
    legalName: 'Cardinal Valley Grain Cooperative',
    organizationType: ['cooperative'],
    foundedDate: founded('1921-02-15'),
    logo: logoOf('cardinalvalley'),
    longDescription: text(
      'A member-owned elevator, founded by the farms on both slopes of the valley. Our first secretary, a Latin teacher, chose the name: cardinal comes from cardo, a hinge. The elevator on the valley floor was the hinge on which the farms of both slopes turned toward the railroad.\n\n' +
        'Our mark is that hinge: two leaves, the valley’s two slopes, opening from one pin on the valley floor.',
    ),
    createdAt: at('01-12', '09:05'),
  })
  profile(advisor, {
    displayName: 'Maya Ortiz',
    description: 'Certified crop advisor. Nutrient management and cover crop plans.',
    pronouns: 'she/her',
    langs: ['en', 'es'],
    avatar: smallImage('arcs', PLUM, 160, 160),
    createdAt: at('01-16'),
  })

  // ------------------------------------------------------------ geometry
  // Field boundaries on a section grid. Areas are computed from the polygons.
  const lon0 = -93.5207
  const lat0 = 41.9786
  const dLat = 0.007246 // half a mile north–south
  const dLon = 0.009727 // half a mile east–west at this latitude
  const P = (fx, fy) => [+(lon0 + fx * dLon).toFixed(6), +(lat0 + fy * dLat).toFixed(6)]
  const ring = pts => [...pts, pts[0]]
  const acres = coords => {
    const kx = Math.cos((lat0 * Math.PI) / 180) * 111320
    const ky = 110574
    let s = 0
    for (let i = 0; i < coords.length - 1; i++) {
      const [x1, y1] = coords[i]
      const [x2, y2] = coords[i + 1]
      s += x1 * kx * (y2 * ky) - x2 * kx * (y1 * ky)
    }
    return Math.abs(s / 2) / 4046.86
  }
  const fieldShapes = {
    home: ring([P(0, 0), P(1, 0), P(1, 0.86), P(0.84, 0.86), P(0.84, 1), P(0, 1)]),
    north: ring([P(0, 1), P(1, 1), P(1, 1.5), P(0, 1.5)]),
    west: ring([P(-0.5, 0), P(0, 0), P(0, 0.5), P(-0.5, 0.5)]),
    school: ring([P(1, 0), P(1.92, 0), P(1.98, 0.62), P(1.74, 0.78), P(1, 0.78)]),
    creek: ring([P(1, 0.78), P(1.74, 0.78), P(1.68, 0.92), P(1.55, 1.06), P(1.38, 1.12), P(1.2, 1.22), P(1, 1.2)]),
    hill: ring([P(0, -0.62), P(1.2, -0.62), P(1.26, 0), P(0, 0)]),
  }
  // An earlier Creek bottom boundary that crossed the creek onto a neighbour's land.
  const creekEarlier = ring([P(1, 0.78), P(1.78, 0.78), P(1.76, 0.96), P(1.62, 1.12), P(1.38, 1.16), P(1.2, 1.24), P(1, 1.2)])
  const area = Object.fromEntries(Object.entries(fieldShapes).map(([k, c]) => [k, Math.round(acres(c))]))
  const polygon = coords => JSON.stringify({type: 'Polygon', coordinates: [coords]})

  const boundary = (name, shape, description, createdAt) =>
    put(ken, 'app.certified.location', {
      lpVersion: '1.0',
      srs: CRS84,
      locationType: 'geojson',
      location: locStr(polygon(shape)),
      name,
      description,
      createdAt,
    })

  const farmstead = put(ken, 'app.certified.location', {
    lpVersion: '1.0',
    srs: CRS84,
    locationType: 'geojson-point',
    location: locStr(JSON.stringify({type: 'Point', coordinates: P(0.92, 0.93)})),
    name: 'Henderson farmstead',
    description: 'House, shop, grain bins and the weather station.',
    createdAt: at('01-05', '08:00'),
  })
  const station = put(ken, 'app.certified.location', {
    lpVersion: '1.0',
    srs: CRS84,
    locationType: 'coordinate-decimal',
    location: locStr(`${P(0.9, 0.95)[1]}, ${P(0.9, 0.95)[0]}`),
    name: 'Farm weather station',
    description: 'Rain gauge and soil temperature probe on the shop roof and its north side.',
    createdAt: at('01-05', '08:02'),
  })
  const bHome = boundary('Home quarter', fieldShapes.home, `${area.home} acres around the farmstead. Corn in 2026.`, at('01-05', '08:10'))
  const bNorth = boundary('North 80', fieldShapes.north, `${area.north} acres. Soybeans in 2026.`, at('01-05', '08:11'))
  const bWest = boundary('West 40', fieldShapes.west, `${area.west} acres. Corn in 2026.`, at('01-05', '08:12'))
  const bSchool = boundary('Schoolhouse field', fieldShapes.school, `${area.school} acres, named for the old schoolhouse corner. Corn in 2026.`, at('01-05', '08:13'))
  const creekDescription = `${area.creek} acres along the creek. Soybeans in 2026.`
  const bCreek = boundary('Creek bottom', fieldShapes.creek, creekDescription, at('01-05', '08:14'))
  const bCreekBefore = earlier(bCreek, 'app.certified.location', {
    lpVersion: '1.0',
    srs: CRS84,
    locationType: 'geojson',
    location: locStr(polygon(creekEarlier)),
    name: 'Creek bottom',
    description: creekDescription,
    createdAt: at('01-05', '08:14'),
  })
  const bHill = boundary('Hill ground', fieldShapes.hill, `${area.hill} acres of rolling ground. Soybeans in 2026; prairie strips on the contours.`, at('01-05', '08:15'))

  // -------------------------------------------------------- vocabularies
  const vocab = (repo, key, name, category, createdAt, extra = {}) =>
    put(repo, 'org.hypercerts.vocab.tag', {key, name, category, status: 'accepted', createdAt, ...extra})
  const vMachine = vocab(ken, 'machine_data', 'Machine data', 'record-source', at('01-05', '08:30'), {
    description: 'Exported from a planter, sprayer, applicator or combine display.',
  })
  const vSensor = vocab(ken, 'sensor_data', 'Sensor data', 'record-source', at('01-05', '08:31'))
  const vReceipt = vocab(ken, 'receipt', 'Receipt', 'document-kind', at('01-05', '08:32'))
  const vPhoto = vocab(ken, 'photo', 'Photo', 'document-kind', at('01-05', '08:33'))
  const vCorn = vocab(ken, 'corn', 'Corn', 'crop-2026', at('01-05', '08:34'))
  const vSoy = vocab(ken, 'soybeans', 'Soybeans', 'crop-2026', at('01-05', '08:35'))

  const practice = (key, name, description, createdAt, extra = {}) =>
    put(clearing, 'org.hypercerts.workscope.tag', {key, name, category: 'practice', status: 'accepted', description, createdAt, ...extra})
  const tCover = practice('cover_crops', 'Cover crops', 'A non-cash crop grown between cash crops to cover the soil.', at('01-04', '10:00'))
  const tStrip = practice('strip_till', 'Strip-till', 'Tillage confined to narrow strips where the next crop is planted.', at('01-04', '10:01'))
  const tNoTill = practice('no_till', 'No-till', 'Planting without tillage, into the previous crop residue.', at('01-04', '10:02'))
  const tNutrient = practice('nutrient_management', 'Nutrient management', 'Rate, source, placement and timing of nutrients set by a written plan.', at('01-04', '10:03'))
  const tBuffer = practice('conservation_buffer', 'Conservation buffer', 'Strips of permanent vegetation within or beside a field.', at('01-04', '10:04'))
  const tSampling = practice('soil_sampling', 'Soil sampling', 'Collecting soil cores for laboratory analysis.', at('01-04', '10:05'))
  const tHarvest = practice('harvest', 'Harvest', 'Bringing in the crop.', at('01-04', '10:06'))
  const tPlanting = practice('planting', 'Planting', 'Placing seed of the cash crop.', at('01-04', '10:07'))
  const scope = (tags, createdAt) => ({
    $type: 'org.hypercerts.workscope.cel',
    expression: `scope.hasAll([${tags.map(t => `"${t.key}"`).join(', ')}])`,
    usedTags: tags.map(t => t.ref),
    version: 'v1',
    createdAt,
  })
  const T = {
    cover: {key: 'cover_crops', ref: tCover},
    strip: {key: 'strip_till', ref: tStrip},
    notill: {key: 'no_till', ref: tNoTill},
    nutrient: {key: 'nutrient_management', ref: tNutrient},
    buffer: {key: 'conservation_buffer', ref: tBuffer},
    sampling: {key: 'soil_sampling', ref: tSampling},
    harvest: {key: 'harvest', ref: tHarvest},
    planting: {key: 'planting', ref: tPlanting},
  }

  // --------------------------------------------------------- fields (zones)
  const zone = (title, b, crop, description, createdAt, sameAs) =>
    put(ken, 'org.hypercerts.entity.feature', {
      type: 'zone',
      title,
      description: text(description),
      langs: ['en'],
      locations: [b],
      tags: [crop],
      sameAs,
      createdAt,
    })
  const fHome = zone('Home quarter', bHome, vCorn, 'Tile-drained. Corn after soybeans. Strip-till since 2021.', at('01-05', '08:40'), ['https://parcels.example/county/0412-0007'])
  const fNorth = zone('North 80', bNorth, vSoy, 'Soybeans after corn. No-till since 2019.', at('01-05', '08:41'), ['https://parcels.example/county/0412-0003'])
  const fWest = zone('West 40', bWest, vCorn, 'Rented ground; the lease includes the data terms below.', at('01-05', '08:42'), ['https://parcels.example/county/0412-0011'])
  const fSchool = zone('Schoolhouse field', bSchool, vCorn, 'Corn after soybeans. Variable-rate seeding by soil zone.', at('01-05', '08:43'), ['https://parcels.example/county/0413-0002'])
  const fCreek = zone('Creek bottom', bCreek, vSoy, 'Floods some springs. Soybeans after corn.', at('01-05', '08:44'), ['https://parcels.example/county/0413-0005'])
  const fHill = zone('Hill ground', bHill, vSoy, 'Erodible slopes. Prairie strips on the contours from 2026.', at('01-05', '08:45'), ['https://parcels.example/county/0412-0019'])
  const cornFields = [fHome, fWest, fSchool]
  const soyFields = [fNorth, fCreek, fHill]
  const cornBounds = [bHome, bWest, bSchool]
  const soyBounds = [bNorth, bCreek, bHill]
  const cornAcres = area.home + area.west + area.school
  const soyAcres = area.north + area.creek + area.hill
  const allAcres = cornAcres + soyAcres

  // ---------------------------------------------------------------- rights
  const rights = put(ken, 'org.hypercerts.claim.rights', {
    rightsName: 'Verification and program reporting only',
    rightsType: 'DUA-VERIFY',
    rightsDescription:
      'Records in this repo may be read to verify the practices claimed and to report program outcomes. They may not be sold, used for marketing, or combined with other farms’ data without my written consent. Consent can be withdrawn for future seasons.',
    attachment: link('https://agreements.example/kenhenderson/data-use-2026.pdf'),
    createdAt: at('01-05', '09:00'),
  })

  // ------------------------------------------------------ contributors
  const dale = put(ken, 'org.hypercerts.claim.contributorInformation', {
    identifier: 'https://kenhenderson.example/people/dale',
    displayName: 'Dale Henderson',
    image: smallImage('dots', STRAW, 160, 160),
    createdAt: at('01-05', '09:10'),
  })
  const daleOperator = put(ken, 'org.hypercerts.claim.contribution', {
    role: 'Equipment operator',
    contributionDescription: 'Ran the planter and the grain cart; kept the displays’ data cards.',
    startDate: day('04-01'),
    endDate: day('11-15'),
    createdAt: at('01-05', '09:11'),
  })

  // -------------------------------------------------------- activity claims
  const claim = (v, createdAt) =>
    put(ken, 'org.hypercerts.claim.activity', {langs: ['en'], rights, createdAt, ...v})

  const aSampling = claim(
    {
      title: 'Pull baseline soil cores for organic carbon',
      shortDescription: 'Twelve composite cores per field, 0–30 cm, on a stratified grid set by the lab.',
      description: text(
        'Cores were pulled before any spring field work, at points the lab chose from soil zones. Each field’s cores were bagged by depth and shipped the same week. This sets the baseline the year’s practice outcomes are measured against.',
      ),
      image: smallImage('dots', SOIL, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '40', contributionDetails: role('Sampling')},
        {contributorIdentity: identity(lab), contributionWeight: '60', contributionDetails: role('Sampling design and analysis')},
      ],
      workScope: scope([T.sampling], at('03-28')),
      startDate: day('03-23'),
      endDate: day('03-27'),
      locations: [bHome, bNorth, bWest, bSchool, bCreek, bHill],
    },
    at('03-28'),
  )
  const aTerminate = claim(
    {
      title: 'Terminate cereal rye ahead of soybeans',
      shortDescription: 'Roll-crimp last fall’s rye at heading on the three soybean fields.',
      description: text('The rye was left to head out for more residue, then rolled the same day the soybeans went in, so the mat holds moisture and keeps weeds down.'),
      image: smallImage('stripes', LEAF, 800, 420),
      contributors: [{contributorIdentity: identity(ken), contributionDetails: role('Operator')}],
      workScope: scope([T.cover], at('05-03')),
      startDate: day('04-28'),
      endDate: day('05-25'),
      locations: soyBounds,
    },
    at('05-26'),
  )
  const aCorn = claim(
    {
      title: 'Strip-till and plant corn',
      shortDescription: `Fall strips refreshed in spring, then corn planted into them on ${cornAcres} acres.`,
      description: text('Strips were built last November with a band of phosphorus and potassium, freshened in April, and planted at variable rates by soil zone.'),
      image: smallImage('stripes', STRAW, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '70', contributionDetails: role('Operator')},
        {contributorIdentity: sref(dale), contributionWeight: '30', contributionDetails: sref(daleOperator)},
      ],
      workScope: scope([T.strip, T.planting], at('05-10')),
      startDate: day('04-14'),
      endDate: day('05-08'),
      locations: cornBounds,
    },
    at('05-10'),
  )
  const aSoy = claim(
    {
      title: 'No-till soybeans into rolled rye',
      shortDescription: `Soybeans drilled into standing and rolled rye on ${soyAcres} acres, no tillage.`,
      image: smallImage('stripes', LEAF, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '80', contributionDetails: role('Operator')},
        {contributorIdentity: sref(dale), contributionWeight: '20', contributionDetails: role('Roller-crimper')},
      ],
      workScope: scope([T.notill, T.cover, T.planting], at('05-27')),
      startDate: day('05-05'),
      endDate: day('05-25'),
      locations: soyBounds,
    },
    at('05-27'),
  )
  const aNitrogen = claim(
    {
      title: 'Split nitrogen: banded at planting, sidedressed at V6',
      shortDescription: 'A third of the nitrogen banded with the planter, the rest sidedressed by the co-op’s applicator.',
      description: text('Rates follow the written nutrient management plan. Late-spring nitrate tests set the sidedress rate field by field.'),
      image: smallImage('bands', STRAW, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '50', contributionDetails: role('Operator')},
        {contributorIdentity: identity(coop), contributionWeight: '30', contributionDetails: role('Custom application')},
        {contributorIdentity: identity(advisor), contributionWeight: '20', contributionDetails: role('Nutrient management plan')},
      ],
      workScope: scope([T.nutrient], at('06-22')),
      startDate: day('04-14'),
      endDate: day('06-20'),
      locations: cornBounds,
    },
    at('06-22'),
  )
  const aStrips = claim(
    {
      title: 'Seed prairie strips on Hill ground',
      shortDescription: 'Native grasses and flowers seeded in four contour strips, about a tenth of the field.',
      image: smallImage('waves', LEAF, 800, 420),
      contributors: [{contributorIdentity: identity(ken), contributionDetails: role('Operator')}],
      workScope: scope([T.buffer], at('06-30')),
      startDate: day('06-08'),
      endDate: day('06-12'),
      locations: [bHill],
    },
    at('06-30'),
  )
  const aHarvest = claim(
    {
      title: 'Harvest 2026 corn and soybeans',
      shortDescription: `Soybeans from late September, corn through early November, on all ${allAcres} acres.`,
      image: smallImage('horizon', STRAW, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '65', contributionDetails: role('Combine')},
        {contributorIdentity: sref(dale), contributionWeight: '35', contributionDetails: role('Grain cart')},
      ],
      workScope: scope([T.harvest], at('11-08')),
      startDate: day('09-22'),
      endDate: day('11-06'),
      locations: [...soyBounds, ...cornBounds],
    },
    at('11-08'),
  )
  const aRye = claim(
    {
      title: 'Seed cereal rye after harvest',
      shortDescription: `Rye drilled behind the combine on all ${allAcres} acres, for next spring’s soybeans and corn.`,
      image: smallImage('stripes', LEAF, 800, 420),
      contributors: [
        {contributorIdentity: identity(ken), contributionWeight: '60', contributionDetails: role('Operator')},
        {contributorIdentity: sref(dale), contributionWeight: '40', contributionDetails: role('Drill')},
      ],
      workScope: scope([T.cover], at('11-12')),
      startDate: day('09-25'),
      endDate: day('11-10'),
      locations: [...soyBounds, ...cornBounds],
    },
    at('11-12'),
  )

  // ------------------------------------------- what the machines recorded
  const measure = (repo, v, createdAt) => put(repo, 'org.hypercerts.context.measurement', {createdAt, ...v})
  const files = path => `https://files.example/kenhenderson/2026/${path}`

  const yields = [
    [fHome, bHome, '214.6', 'corn'],
    [fWest, bWest, '201.9', 'corn'],
    [fSchool, bSchool, '222.3', 'corn'],
    [fNorth, bNorth, '63.8', 'soybeans'],
    [fCreek, bCreek, '58.1', 'soybeans'],
    [fHill, bHill, '55.4', 'soybeans'],
  ]
  for (const [i, [f, b, v, crop]] of yields.entries())
    measure(
      ken,
      {
        subjects: [aHarvest, f],
        metric: crop === 'corn' ? 'Corn yield, dry' : 'Soybean yield, dry',
        unit: 'bu/ac',
        value: v,
        startDate: crop === 'corn' ? day('10-12') : day('09-22'),
        endDate: crop === 'corn' ? day('11-06') : day('10-09'),
        locations: [b],
        methodType: 'yield-monitor-calibrated',
        evidenceURI: [files(`yield/${crop}-${i + 1}.zip`)],
        measurers: [didObj(ken)],
        comment: crop === 'corn' ? 'Shrunk to 15.5% moisture. Monitor calibrated against scale tickets.' : 'Shrunk to 13% moisture.',
      },
      at('11-08', `1${i}:00`),
    )

  const nRates = [
    [fHome, bHome, '158'],
    [fWest, bWest, '149'],
    [fSchool, bSchool, '152'],
  ]
  for (const [i, [f, b, v]] of nRates.entries())
    measure(
      ken,
      {
        subjects: [aNitrogen, f],
        metric: 'Nitrogen applied',
        unit: 'lb N/ac',
        value: v,
        startDate: day('04-14'),
        endDate: day('06-20'),
        locations: [b],
        methodType: 'as-applied-map',
        evidenceURI: [files(`nitrogen/as-applied-${i + 1}.zip`)],
        measurers: [didObj(ken), didObj(coop)],
      },
      at('06-22', `1${i}:00`),
    )

  measure(
    ken,
    {
      subjects: [aRye],
      metric: 'Cereal rye seeding rate',
      unit: 'lb/ac',
      value: '56',
      startDate: day('09-25'),
      endDate: day('11-10'),
      methodType: 'as-applied-map',
      evidenceURI: [files('cover/drill-as-applied.zip')],
      measurers: [didObj(ken)],
    },
    at('11-12', '11:00'),
  )
  measure(
    ken,
    {
      subjects: [aCorn],
      metric: 'Diesel used',
      unit: 'gal/ac',
      value: '1.42',
      startDate: day('04-14'),
      endDate: day('05-08'),
      methodType: 'telematics',
      comment: 'Tractor engine logs for strip refresh and planting passes.',
      measurers: [didObj(ken)],
    },
    at('05-11'),
  )

  const crop = put(ken, 'org.hypercerts.collection', {
    type: 'project',
    title: '2026 crop year',
    shortDescription: `Everything done on the farm’s ${allAcres} acres this year, and what it produced.`,
    description: text('One collection for the season: the claims of work, weighted by the acres each covered. Programs and verifiers referenced this collection when they reported on the year.'),
    langs: ['en'],
    avatar: smallImage('horizon', STRAW, 400, 400),
    banner: largeImage('stripes', STRAW, 900, 300),
    items: [
      [aSampling, allAcres],
      [aCorn, cornAcres],
      [aNitrogen, cornAcres],
      [aTerminate, soyAcres],
      [aSoy, soyAcres],
      [aStrips, Math.round(area.hill / 10)],
      [aHarvest, allAcres],
      [aRye, allAcres],
    ].map(([r, w]) => ({itemIdentifier: r, itemWeight: String(w)})),
    location: farmstead,
    createdAt: at('11-20'),
  })
  // Monthly rain at the farm weather station over the growing season,
  // imported from the station's log at the end of the year.
  const rain = [
    ['04', '3.12'],
    ['05', '4.86'],
    ['06', '5.41'],
    ['07', '3.97'],
    ['08', '3.08'],
    ['09', '2.44'],
    ['10', '1.93'],
  ]
  const lastDay = {'04': '30', '05': '31', '06': '30', '07': '31', '08': '31', '09': '30', '10': '31'}
  for (const [i, [m, v]] of rain.entries())
    measure(
      ken,
      {
        subjects: [crop],
        metric: 'Rainfall',
        unit: 'in',
        value: v,
        startDate: day(`${m}-01`),
        endDate: day(`${m}-${lastDay[m]}`),
        locations: [station],
        methodType: 'tipping-bucket-gauge',
        measurers: [didObj(ken)],
      },
      at('11-20', `1${i}:30`),
    )

  // ------------------------------------------------------ Ken's attachments
  const attach = (repo, v, createdAt) => put(repo, 'org.hypercerts.context.attachment', {langs: ['en'], createdAt, ...v})
  const asPlanted = attach(
    ken,
    {
      subjects: [aCorn],
      contentType: 'evidence',
      title: 'Planter as-planted data',
      shortDescription: 'Seed rate and population by pass, exported from the planter display.',
      content: [link(files('planting/as-planted-corn.zip'))],
      tags: [vMachine],
      capturedAt: day('05-08'),
    },
    at('05-10', '12:00'),
  )
  const photoRye = attach(
    ken,
    {
      subjects: [aSoy, aTerminate],
      contentType: 'evidence',
      title: 'Rolled rye at soybean planting',
      shortDescription: 'Hill ground, the morning after rolling. The mat is intact; no tillage passes.',
      content: [{$type: 'org.hypercerts.defs#smallBlob', blob: image('stripes', LEAF, 640, 360)}],
      location: bHill,
      tags: [vPhoto],
      capturedAt: at('05-19', '07:40'),
    },
    at('05-30', '09:00'),
  )
  attach(
    ken,
    {
      subjects: [aNitrogen],
      contentType: 'evidence',
      title: 'Sidedress as-applied maps',
      content: [link(files('nitrogen/sidedress-maps.zip'))],
      tags: [vMachine],
      capturedAt: day('06-20'),
    },
    at('06-22', '15:00'),
  )
  const yieldExport = attach(
    ken,
    {
      subjects: [aHarvest],
      contentType: 'evidence',
      title: 'Yield monitor export, all fields',
      content: [link(files('yield/all-fields.zip'))],
      tags: [vMachine],
      capturedAt: day('11-06'),
    },
    at('11-08', '18:00'),
  )
  attach(
    ken,
    {
      subjects: [aRye],
      contentType: 'evidence',
      title: 'Rye seed invoice',
      shortDescription: '30,400 lb of cleaned cereal rye seed.',
      content: [link(files('receipts/rye-seed.pdf'))],
      tags: [vReceipt],
      capturedAt: day('09-18'),
    },
    at('11-12', '10:00'),
  )
  attach(
    ken,
    {
      subjects: [crop],
      contentType: 'update',
      title: 'Season wrap-up',
      shortDescription: 'Good stands everywhere but Creek bottom, which flooded in June and was replanted in two spots.',
      description: text('Rain came at the right times except for one week in June. Creek bottom had two drowned-out spots, replanted on June 24; the yield there reflects that. The prairie strips established well.'),
      tags: [vSensor],
    },
    at('11-21'),
  )

  // ----------------------------------------------- the clearinghouse
  const evaluate = (repo, v, createdAt) => put(repo, 'org.hypercerts.context.evaluation', {createdAt, ...v})
  const eOverlap = evaluate(
    clearing,
    {
      subject: bCreekBefore,
      evaluators: [didObj(clearing)],
      summary: 'Overlap found: 2.1 acres of this boundary are inside another source registered for 2026. Correct the boundary or resolve the claim with the other member.',
      score: score('0', '0', '1'),
      location: bCreekBefore,
    },
    at('04-02'),
  )
  evaluate(
    clearing,
    {
      subject: bCreek,
      evaluators: [didObj(clearing)],
      summary: 'Exclusive for 2026: no overlap with any registered source, protected area or public registry project.',
      score: score('1', '0', '1'),
      location: bCreek,
    },
    at('04-09'),
  )
  for (const [i, b] of [bHome, bNorth, bWest, bSchool, bHill].entries())
    evaluate(
      clearing,
      {
        subject: b,
        evaluators: [didObj(clearing)],
        summary: 'Exclusive for 2026: no overlap with any registered source, protected area or public registry project.',
        score: score('1', '0', '1'),
        location: b,
      },
      at('04-02', `1${i}:00`),
    )
  const badgeSource = put(clearing, 'app.certified.badge.definition', {
    badgeType: 'verification',
    title: 'Registered source',
    description: 'The boundary and period are registered with the clearinghouse and checked for double counting until the claim expires.',
    icon: image('blocks', SLATE, 128, 128),
    allowedIssuers: [didObj(clearing)],
    createdAt: at('01-03', '11:00'),
  })
  const awardSource = put(clearing, 'app.certified.badge.award', {
    badge: badgeSource,
    subject: sref(crop),
    note: 'Six fields, one boundary corrected in April. Monitored for overlap through the 2026 claim period.',
    url: 'https://parcelmark.example/sources/kh-2026',
    validFrom: day('01-01'),
    validUntil: '2027-12-31T00:00:00.000Z',
    createdAt: at('11-24'),
  })
  const eStacking = evaluate(
    clearing,
    {
      subject: crop,
      evaluators: [didObj(clearing)],
      summary: 'Two outcomes are claimed on these fields for 2026: the cooperative’s low-carbon-intensity premium and the quantified soil carbon change. They stack without double counting: each is a different attribute, each is claimed once.',
      score: score('1', '0', '1'),
    },
    at('12-01'),
  )

  // ---------------------------------------------------------- the soil lab
  const soc = [
    [fHome, bHome, '3.42', '1.31'],
    [fNorth, bNorth, '3.18', '1.34'],
    [fWest, bWest, '2.96', '1.36'],
    [fSchool, bSchool, '3.55', '1.29'],
    [fCreek, bCreek, '4.02', '1.24'],
    [fHill, bHill, '2.41', '1.41'],
  ]
  const socRefs = []
  for (const [i, [f, b, carbon, density]] of soc.entries()) {
    socRefs.push(
      measure(
        lab,
        {
          subjects: [aSampling, f],
          metric: 'Soil organic carbon, 0–30 cm',
          unit: '%',
          value: carbon,
          startDate: day('03-23'),
          endDate: day('03-27'),
          locations: [b],
          methodType: 'dry-combustion',
          methodURI: 'https://loessandlime.example/methods/soc-dry-combustion',
          measurers: [didObj(lab)],
        },
        at('04-15', `1${i}:00`),
      ),
    )
    measure(
      lab,
      {
        subjects: [aSampling, f],
        metric: 'Bulk density, 0–30 cm',
        unit: 'g/cm³',
        value: density,
        startDate: day('03-23'),
        endDate: day('03-27'),
        locations: [b],
        methodType: 'core-method',
        measurers: [didObj(lab)],
      },
      at('04-15', `1${i}:30`),
    )
  }
  const labReport = attach(
    lab,
    {
      subjects: [aSampling],
      contentType: 'report',
      title: 'Soil test report, March 2026',
      shortDescription: 'Organic carbon, bulk density, pH and nutrients for 72 composite samples.',
      content: [link('https://loessandlime.example/reports/kh-2026-03.pdf')],
    },
    at('04-15', '17:00'),
  )

  // -------------------------------------------------------- the crop advisor
  const nutrientPlan = attach(
    advisor,
    {
      subjects: cornFields,
      contentType: 'methodology',
      title: '2026 nutrient management plan',
      shortDescription: 'Rates, sources, placement and timing for the three corn fields.',
      description: text('Nitrogen at the maximum return to nitrogen rate for corn after soybeans, split between a planter band and a V6 sidedress set by late-spring nitrate tests.'),
      content: [link('https://mayaortiz.example/plans/kh-2026-nmp.pdf')],
    },
    at('03-30'),
  )
  const ePlan = evaluate(
    advisor,
    {
      subject: aNitrogen,
      evaluators: [didObj(advisor)],
      summary: 'Rates and timing match the plan on all three fields. Sidedress rates came in 10–18 lb lower than the plan’s ceiling after the nitrate tests.',
      score: score('96'),
    },
    at('06-25'),
  )
  put(advisor, 'app.certified.feed.like', {subject: aStrips, createdAt: at('07-02')})
  put(advisor, 'app.certified.graph.follow', {subject: ken, createdAt: at('01-16', '10:00')})

  // ------------------------------------------- the quantification provider
  const biomass = [
    [fNorth, bNorth, '3420'],
    [fCreek, bCreek, '2980'],
    [fHill, bHill, '3150'],
  ]
  for (const [i, [f, b, v]] of biomass.entries())
    measure(
      quant,
      {
        subjects: [aTerminate, f],
        metric: 'Cover crop biomass at termination',
        unit: 'lb/ac dry matter',
        value: v,
        startDate: day('05-15'),
        endDate: day('05-15'),
        locations: [b],
        methodType: 'remote-sensing-ndvi',
        methodURI: 'https://loamline.example/methods/biomass',
        measurers: [didObj(quant)],
      },
      at('05-27', `1${i}:00`),
    )
  const ePrelim = evaluate(
    quant,
    {
      subject: aSoy,
      evaluators: [didObj(quant)],
      summary: 'Preliminary: imagery from April 30 suggests a tillage pass on Hill ground. Until that is resolved, Hill ground is counted as conventional tillage.',
      score: score('62'),
      location: bHill,
    },
    at('05-28'),
  )
  const eRevised = evaluate(
    quant,
    {
      subject: aSoy,
      evaluators: [didObj(quant)],
      summary: 'Revised: the as-planted data and the field photo show no tillage on any of the three fields. The April signal was rye that had been rolled flat. No-till confirmed on all soybean acres.',
      score: score('95'),
      content: [link('https://loamline.example/reviews/kh-2026-notill.pdf')],
    },
    at('06-12'),
  )
  const socChange = []
  for (const [i, [f, b, v]] of [
    [fHome, bHome, '0.31'],
    [fNorth, bNorth, '0.38'],
    [fWest, bWest, '0.27'],
    [fSchool, bSchool, '0.33'],
    [fCreek, bCreek, '0.29'],
    [fHill, bHill, '0.44'],
  ].entries())
    socChange.push(
      measure(
        quant,
        {
          subjects: [crop, f],
          metric: 'Soil carbon change, modeled',
          unit: 't CO₂e/ac',
          value: v,
          startDate: day('01-01'),
          endDate: day('12-31'),
          locations: [b],
          methodType: 'biogeochemical-model',
          methodURI: 'https://loamline.example/methods/soc-model-v4',
          evidenceURI: ['https://loamline.example/runs/kh-2026'],
          measurers: [didObj(quant)],
          comment: 'Against a continuous conventional-tillage baseline, from the March soil cores.',
        },
        at('11-25', `1${i}:00`),
      ),
    )
  const ci = measure(
    quant,
    {
      subjects: [aHarvest, aNitrogen, aCorn],
      metric: 'Corn carbon intensity',
      unit: 'g CO₂e/MJ',
      value: '27.8',
      startDate: day('04-14'),
      endDate: day('11-06'),
      locations: cornBounds,
      methodType: 'farm-practice-ci-model',
      measurers: [didObj(quant)],
      comment: 'Farm-specific score from fuel, nitrogen and tillage records. The regional default is 33.1.',
    },
    at('11-26'),
  )
  const quantReport = attach(
    quant,
    {
      subjects: [crop],
      contentType: 'report',
      title: '2026 quantification report',
      shortDescription: 'Modeled soil carbon change by field, corn carbon intensity, and the data each figure used.',
      content: [link('https://loamline.example/reports/kh-2026.pdf')],
    },
    at('11-26', '12:00'),
  )
  put(quant, 'app.certified.graph.follow', {subject: ken, createdAt: at('01-21')})

  // ------------------------------------------------- the verification body
  const badgeVerified = put(verifier, 'app.certified.badge.definition', {
    badgeType: 'verification',
    title: 'Verified practices',
    description: 'Practices and quantified outcomes for the season were verified to reasonable assurance.',
    icon: image('rings', SLATE, 128, 128),
    allowedIssuers: [didObj(verifier)],
    createdAt: at('01-14', '11:00'),
  })
  const eVerified = evaluate(
    verifier,
    {
      subject: crop,
      evaluators: [didObj(verifier)],
      measurements: socChange.slice(0, 3),
      summary: 'Reasonable assurance. Practices on all six fields match the machine data and imagery. Three fields’ soil carbon figures were re-run from the source data and agree within 4%.',
      score: score('92'),
      content: [link('https://halvard.example/statements/kh-2026.pdf')],
    },
    at('12-03'),
  )
  const awardVerified = put(verifier, 'app.certified.badge.award', {
    badge: badgeVerified,
    subject: sref(crop),
    note: '2026 season, six fields.',
    validFrom: day('01-01'),
    validUntil: '2027-03-31T00:00:00.000Z',
    createdAt: at('12-03', '10:00'),
  })
  const statement = attach(
    verifier,
    {
      subjects: [crop, ci],
      contentType: 'audit',
      title: 'Verification statement, 2026',
      content: [link('https://halvard.example/statements/kh-2026.pdf')],
    },
    at('12-03', '11:00'),
  )

  // ----------------------------------------------- the conservation district
  const eCoverStandard = evaluate(
    district,
    {
      subject: aRye,
      evaluators: [didObj(district)],
      summary: 'Meets the cover crop practice standard: seeded by November 10 at or above the minimum rate, on every enrolled acre.',
      score: score('1', '0', '1'),
    },
    at('11-18'),
  )
  const grant = put(district, 'org.hypercerts.funding.receipt', {
    from: didObj(district),
    to: didObj(ken),
    type: 'grant',
    amount: String(allAcres * 25),
    currency: 'USD',
    paymentRail: 'check',
    transactionId: 'WCD-2026-0317',
    for: aRye,
    notes: `Cover crop cost-share, $25 an acre on ${allAcres} acres.`,
    occurredAt: at('11-24', '14:00'),
    createdAt: at('11-24', '14:05'),
  })

  // ------------------------------------------------------ the cooperative
  const bushels = 61840
  measure(
    coop,
    {
      subjects: [aHarvest],
      metric: 'Corn delivered',
      unit: 'bu',
      value: String(bushels),
      startDate: day('10-12'),
      endDate: day('11-06'),
      methodType: 'scale-tickets',
      measurers: [didObj(coop)],
    },
    at('11-10'),
  )
  const program = put(coop, 'org.hypercerts.collection', {
    type: 'program',
    title: 'Lower-carbon corn premium, 2026',
    shortDescription: 'Members whose corn scores below the regional carbon intensity default are paid a premium per bushel.',
    langs: ['en'],
    avatar: smallImage('bands', RUST, 400, 400),
    items: [{itemIdentifier: aHarvest, itemWeight: String(bushels)}],
    createdAt: at('11-12', '15:00'),
  })
  const premium = put(coop, 'org.hypercerts.funding.receipt', {
    from: didObj(coop),
    to: didObj(ken),
    type: 'premium',
    amount: (bushels * 0.14).toFixed(2),
    currency: 'USD',
    paymentRail: 'bank_transfer',
    transactionId: 'CVGC-26-11-4471',
    for: aHarvest,
    notes: `$0.14 a bushel on ${bushels.toLocaleString('en-US')} bushels at a carbon intensity of 27.8.`,
    occurredAt: at('12-02', '16:00'),
    createdAt: at('12-02', '16:10'),
  })
  put(coop, 'app.certified.graph.follow', {subject: ken, createdAt: at('01-12', '10:00')})

  // ------------------------------------------------------ Ken's responses
  const ack = (v, createdAt) => put(ken, 'org.hypercerts.context.acknowledgement', {createdAt, ...v})
  ack({subject: eOverlap, acknowledged: true, comment: 'Corrected the east line to follow the creek; the new boundary went up April 6.'}, at('04-06', '18:00'))
  ack({subject: ePrelim, acknowledged: false, comment: 'Hill ground was rolled, not tilled. See the as-planted data and the photo from May 19.'}, at('05-30', '09:10'))
  ack({subject: aHarvest, context: sref(program), acknowledged: true, comment: 'Glad to be in the program.'}, at('11-13'))
  put(ken, 'app.certified.badge.response', {badgeAward: awardVerified, response: 'accepted', createdAt: at('12-04', '08:00')})
  put(ken, 'app.certified.badge.response', {badgeAward: awardSource, response: 'accepted', createdAt: at('11-25', '07:30')})
  for (const [i, d] of [clearing, quant, verifier, lab, district, coop, advisor].entries())
    put(ken, 'app.certified.graph.follow', {subject: d, createdAt: at('01-22', `0${i}:15`)})

  // ---------------------------------------------------------------- board
  put(ken, 'org.hyperboards.board', {
    subject: crop,
    config: {
      backgroundType: 'image',
      backgroundImage: smallImage('stripes', STRAW, 900, 300),
      backgroundOpacity: 70,
      backgroundColor: '#FBF4DC',
      borderColor: '#6E5212',
      imageShape: 'circular',
      aspectRatio: '16:9',
    },
    contributorConfigs: [
      {contributor: identity(ken), displayName: 'Ken Henderson'},
      {contributor: sref(dale), displayName: 'Dale Henderson'},
    ],
    createdAt: at('12-01', '20:00'),
  })

  // -------------------------------------------- the rest of the lexicons
  put(advisor, 'app.certified.feed.repost', {subject: aStrips, createdAt: at('07-02', '09:05')})
  put(coop, 'app.certified.graph.entityFollow', {
    subject: {$type: 'app.certified.defs#recordSubject', uri: crop.uri},
    createdAt: at('11-21', '08:00'),
  })
  put(ken, 'org.hyperboards.displayProfile', {
    displayName: 'Ken Henderson',
    image: smallImage('horizon', STRAW, 160, 160),
    createdAt: at('12-01', '20:05'),
  }, {rkey: 'self'})
  const hex = (s, n) => createHash('sha256').update(s).digest('hex').slice(0, n)
  const wallet = '0x' + hex('kenhenderson-wallet', 40)
  put(ken, 'app.certified.link.evm', {
    address: wallet,
    proof: {
      $type: 'app.certified.link.evm#eip712Proof',
      signature: '0x' + hex('kenhenderson-signature', 64).repeat(2) + '1b',
      message: {did: ken, evmAddress: wallet, chainId: '1', timestamp: '1781481600', nonce: '1'},
    },
    createdAt: at('06-15'),
  }, {rkey: wallet})
  put(verifier, 'app.certified.signature.proof', {
    cid: eVerified.cid,
    note: 'Signed by the lead verifier.',
    createdAt: at('12-03', '11:30'),
  })

  // ------------------------------------------------------------------ chat
  // Conversations held in atproto spaces (src/demo/spaces.json): each a space
  // of type com.example.chat whose members write messages to their own repos
  // in it. Only members can read a space; the last one below is between two
  // other accounts, and Ken cannot see it. A message may share a public record.
  const CHAT = 'com.example.chat'
  const MESSAGE = 'com.example.chat.message'
  const conversation = (authority, others, createdAt, lines) => {
    const s = space(authority, CHAT, {members: [authority, ...others], createdAt})
    for (const [author, when, text, embed] of lines) s.write(author, MESSAGE, {text, ...(embed ? {embed: sref(embed)} : {}), createdAt: when})
    return s
  }
  conversation(lab, [ken], at('03-18', '09:00'), [
    [lab, at('03-18', '09:10'), 'Cores from all six fields are in. Results in about three weeks.'],
    [ken, at('03-18', '12:40'), 'Thanks. Same depths as last time, 0–30 cm?'],
    [lab, at('03-18', '13:05'), 'Yes, 0–30 cm, with bulk density on every composite so carbon can be reported by mass.'],
    [lab, at('04-15', '17:20'), 'The report is posted, and each field has its measurements.', labReport],
    [ken, at('04-16', '07:15'), 'Creek bottom bulk density looks high. Compaction from the wet harvest last fall?'],
    [lab, at('04-16', '10:30'), 'Likely. It is within range for that soil, but worth sampling again there next spring.'],
    [ken, at('04-16', '11:02'), 'Will do. Put me down for March again.'],
  ])
  conversation(clearing, [ken], at('04-02', '09:00'), [
    [clearing, at('04-02', '09:20'), 'We found a 2.1-acre overlap on Creek bottom with another registered source. The details are in the evaluation.', eOverlap],
    [ken, at('04-02', '15:45'), 'That is the old fence line. The creek moved after the 2019 flood; I will redraw the east side to follow it.'],
    [ken, at('04-06', '10:10'), 'The corrected boundary is up.', bCreek],
    [clearing, at('04-09', '09:30'), 'Checked again: no overlap. Creek bottom is registered for 2026.'],
    [clearing, at('12-01', '09:15'), 'The stacking check for the cooperative premium and the carbon claim is posted.', eStacking],
    [ken, at('12-01', '18:20'), 'Thanks, I will read it this week.'],
  ])
  conversation(advisor, [ken], at('03-30', '09:00'), [
    [advisor, at('03-30', '09:30'), 'Here is the 2026 nutrient plan for the three corn fields.', nutrientPlan],
    [ken, at('03-31', '06:50'), 'Looks good. Same split as last year?'],
    [advisor, at('03-31', '08:15'), 'Same split: a third banded at planting, the rest at V6, set by the nitrate tests.'],
    [ken, at('06-12', '19:40'), 'Nitrate tests are back. Sidedressing West 40 on Thursday.'],
    [advisor, at('06-25', '09:20'), 'I wrote up the evaluation. Rates came in under the plan’s ceiling on every field.', ePlan],
    [advisor, at('12-04', '16:05'), 'Saw Halvard’s statement, congratulations. When you have a minute, acknowledge the nitrogen evaluation so it shows on the claim.'],
  ])
  conversation(verifier, [quant, ken], at('11-14', '09:30'), [
    [verifier, at('11-14', '10:00'), 'Starting verification of the 2026 season. Ken, could you share the planter and yield monitor exports?'],
    [ken, at('11-14', '14:30'), 'Both are on the claims. Here is the planter export.', asPlanted],
    [ken, at('11-14', '14:31'), 'And the yield export.', yieldExport],
    [quant, at('11-26', '12:20'), 'I revised the no-till evaluation: the April signal was rolled rye, not tillage.', eRevised],
    [quant, at('11-26', '12:25'), 'The full report for the year.', quantReport],
    [verifier, at('12-03', '11:10'), 'The statement is posted and the badge is awarded: reasonable assurance on all six fields.', statement],
    [ken, at('12-04', '08:40'), 'Accepted the badge. Thank you both.'],
  ])
  conversation(district, [ken], at('11-18', '09:00'), [
    [district, at('11-18', '09:20'), 'Your cover crop practice checks out on every enrolled acre.', eCoverStandard],
    [district, at('11-24', '14:10'), 'The cost-share check is in the mail.', grant],
    [ken, at('11-24', '19:30'), 'Received, thank you. Same enrollment next year.'],
  ])
  conversation(coop, [ken], at('11-10', '09:00'), [
    [coop, at('11-10', '09:15'), 'Scale tickets are in: 61,840 bushels delivered.'],
    [coop, at('11-12', '15:10'), 'Your harvest claim is in the premium program.', program],
    [coop, at('12-02', '16:15'), 'The premium is paid.', premium],
    [ken, at('12-02', '18:00'), 'Got it. Thanks.'],
    [coop, at('12-05', '10:30'), 'Signup for the 2027 premium opens in January. Want us to hold your spot?'],
  ])
  conversation(verifier, [quant], at('11-20', '09:30'), [
    [verifier, at('11-20', '10:00'), 'Running soil carbon again on three fields from the source data. Can you send the model inputs?'],
    [quant, at('11-20', '13:30'), 'Sent through the usual channel. Creek bottom uses the corrected boundary.'],
    [verifier, at('11-27', '09:00'), 'All three agree within 4%.'],
  ])

  return {
    hosted: [ken],
    passwords: {[ken]: 'password'},
    // When Ken last opened his notifications: what came after is new to him.
    seen: {[ken]: at('11-30', '00:00')},
  }
}
