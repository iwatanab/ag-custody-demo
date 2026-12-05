// Builds the in-repo demo data: synthetic records that conform to the
// Hypercerts lexicons, with real CIDs, plus the generated image blobs and a
// bundle of the lexicon documents the app reads at run time.
//
// Run with `npm run demo:build`. Output is deterministic.

import {createHash} from 'node:crypto'
import {deflateSync} from 'node:zlib'
import {mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as dagCbor from '@ipld/dag-cbor'
import {CID} from 'multiformats/cid'
import * as Digest from 'multiformats/hashes/digest'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sha256 = bytes => createHash('sha256').update(bytes).digest()
const cidFor = (codec, bytes) => CID.createV1(codec, Digest.create(0x12, sha256(bytes)))

// ---------------------------------------------------------------- lexicons

const lexDir = join(root, 'node_modules/@hypercerts-org/lexicon/lexicons')
const lexicons = []
;(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (name.endsWith('.json')) lexicons.push(JSON.parse(readFileSync(p, 'utf8')))
  }
})(lexDir)
mkdirSync(join(root, 'src/lexicon'), {recursive: true})
writeFileSync(
  join(root, 'src/lexicon/lexicons.json'),
  JSON.stringify(lexicons.filter(d => !d.id.startsWith('pub.leaflet.'))),
)

// ------------------------------------------------------------------- blobs

const crcTable = Array.from({length: 256}, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = buf => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x, y, width, height)
      raw.set([r, g, b], y * (width * 3 + 1) + 1 + x * 3)
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, {level: 9})),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
// Abstract patterns only: nothing here depicts a subject.
const patterns = {
  rings: (c1, c2, c3) => (x, y, w, h) => {
    const d = Math.hypot(x - w * 0.5, y - h * 0.5) / Math.min(w, h)
    return d < 0.2 ? c3 : d < 0.36 ? c2 : c1
  },
  bands: (c1, c2, c3) => (x, y, w, h) => {
    const t = (x + y * 0.6) / (w + h * 0.6)
    return t < 0.34 ? c1 : t < 0.67 ? c2 : c3
  },
  grid: (c1, c2, c3) => (x, y, w, h) => {
    const s = Math.round(Math.min(w, h) / 4)
    const i = Math.floor(x / s) + Math.floor(y / s)
    return i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3
  },
  quarter: (c1, c2, c3) => (x, y, w, h) => {
    const d = Math.hypot(x, h - y) / Math.max(w, h)
    return d < 0.45 ? c3 : d < 0.8 ? c2 : c1
  },
}
const blobDir = join(root, 'assets/demo')
rmSync(blobDir, {recursive: true, force: true})
mkdirSync(blobDir, {recursive: true})
const blobs = []
function image(pattern, colours, w, h) {
  const bytes = png(w, h, patterns[pattern](...colours.map(hex)))
  const cid = cidFor(0x55, bytes).toString()
  if (!blobs.find(b => b.cid === cid)) {
    writeFileSync(join(blobDir, `${cid}.png`), bytes)
    blobs.push({cid, width: w, height: h})
  }
  return {$type: 'blob', ref: {$link: cid}, mimeType: 'image/png', size: bytes.length}
}
const smallImage = (...args) => ({$type: 'org.hypercerts.defs#smallImage', image: image(...args)})
const largeImage = (...args) => ({$type: 'org.hypercerts.defs#largeImage', image: image(...args)})

// ----------------------------------------------------------------- records

const B32 = '234567abcdefghijklmnopqrstuvwxyz'
function tid(iso, clock = 0) {
  let n = (BigInt(Date.parse(iso)) * 1000n << 10n) | BigInt(clock)
  let out = ''
  for (let i = 0; i < 13; i++) {
    out = B32[Number(n & 31n)] + out
    n >>= 5n
  }
  return out
}
function did(seed) {
  const h = sha256(Buffer.from(`hypercerts-demo:${seed}`))
  let bits = ''
  for (const b of h) bits += b.toString(2).padStart(8, '0')
  let out = ''
  for (let i = 0; i < 24; i++) out += 'abcdefghijklmnopqrstuvwxyz234567'[parseInt(bits.slice(i * 5, i * 5 + 5), 2)]
  return `did:plc:${out}`
}
function toIpld(v) {
  if (Array.isArray(v)) return v.map(toIpld)
  if (v && typeof v === 'object') {
    if (typeof v.$link === 'string' && Object.keys(v).length === 1) return CID.parse(v.$link)
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toIpld(x)]))
  }
  return v
}

const identities = {}
const records = []
const byAlias = {}
let seq = 0
function actor(alias, handle) {
  const d = did(alias)
  identities[d] = {handle}
  byAlias[alias] = d
  return d
}
/** Adds a record and returns its strongRef. */
function put(repo, collection, value, {rkey, alias} = {}) {
  const key = rkey ?? tid(value.createdAt, seq++ % 1000)
  const full = {$type: collection, ...value}
  const cid = cidFor(0x71, dagCbor.encode(toIpld(full))).toString()
  const uri = `at://${repo}/${collection}/${key}`
  records.push({uri, cid, value: full})
  const ref = {uri, cid}
  if (alias) byAlias[alias] = ref
  return ref
}
const sref = ref => ({$type: 'com.atproto.repo.strongRef', ...ref})
const didObj = d => ({$type: 'app.certified.defs#did', did: d})
const text = value => ({$type: 'org.hypercerts.defs#descriptionString', value})
const link = uri => ({$type: 'org.hypercerts.defs#uri', uri})

const BLUE = ['#E5F0FF', '#006AFF', '#0059D6']
const INK = ['#EFF2F6', '#405168', '#151D28']
const GREEN = ['#E3F7EC', '#04904A', '#0B5E36']
const PLUM = ['#F3E9FB', '#8A4FD0', '#4B2380']
const AMBER = ['#FFF3D6', '#D68A00', '#7A4A00']
const ROSE = ['#FFE7EC', '#CA123D', '#7D0B26']

const maintainers = actor('maintainers', 'maintainers.example')
const translators = actor('translators', 'translators.example')
const workshops = actor('workshops', 'workshops.example')
const datalab = actor('datalab', 'datalab.example')
const reviewer = actor('reviewer', 'reviewer.example')
const funder = actor('funder', 'funder.example')
const volunteer = actor('volunteer', 'volunteer.example')

// app.certified.actor.profile and app.certified.actor.organization
const profile = (repo, v) => put(repo, 'app.certified.actor.profile', v, {rkey: 'self'})
profile(maintainers, {
  displayName: 'Parser Maintainers',
  description: 'A small group that maintains an open-source parsing library.',
  langs: ['en'],
  website: 'https://maintainers.example',
  avatar: smallImage('rings', BLUE, 160, 160),
  banner: largeImage('bands', BLUE, 900, 300),
  createdAt: '2025-11-03T09:00:00.000Z',
})
profile(translators, {
  displayName: 'Guide Translators',
  description: 'Volunteers who translate technical documentation.',
  langs: ['en', 'es', 'fr'],
  avatar: smallImage('grid', PLUM, 160, 160),
  createdAt: '2025-11-10T10:30:00.000Z',
})
profile(workshops, {
  displayName: 'Repair Workshop Collective',
  description: 'Runs free public workshops where people repair household items.',
  langs: ['en'],
  website: 'https://workshops.example',
  avatar: smallImage('quarter', AMBER, 160, 160),
  banner: largeImage('grid', AMBER, 900, 300),
  createdAt: '2025-11-12T08:15:00.000Z',
})
profile(datalab, {
  displayName: 'River Data Lab',
  description: 'Publishes open measurement datasets.',
  langs: ['en'],
  avatar: smallImage('bands', GREEN, 160, 160),
  createdAt: '2025-11-20T14:00:00.000Z',
})
profile(reviewer, {
  displayName: 'Independent Review Panel',
  description: 'Reviews claims of work on request and publishes what it finds.',
  pronouns: 'they/them',
  langs: ['en'],
  avatar: smallImage('rings', INK, 160, 160),
  createdAt: '2025-12-01T12:00:00.000Z',
})
profile(funder, {
  displayName: 'Commons Fund',
  description: 'Funds work that stays open for anyone to use.',
  langs: ['en'],
  website: 'https://funder.example',
  avatar: smallImage('quarter', ROSE, 160, 160),
  banner: largeImage('bands', ROSE, 900, 300),
  createdAt: '2025-12-05T16:45:00.000Z',
})
profile(volunteer, {
  displayName: 'Workshop Volunteer',
  description: 'Fixes things on Saturdays.',
  langs: ['en'],
  createdAt: '2026-01-08T18:20:00.000Z',
})

// app.certified.location
const CRS84 = 'http://www.opengis.net/def/crs/OGC/1.3/CRS84'
const locStr = string => ({$type: 'app.certified.location#string', string})
const hall = put(workshops, 'app.certified.location', {
  lpVersion: '1.0',
  srs: CRS84,
  locationType: 'address',
  location: locStr('12 Example Street, Sampletown'),
  name: 'Community hall',
  description: 'Where the workshops are held.',
  createdAt: '2026-01-05T09:00:00.000Z',
})
const gauge = put(datalab, 'app.certified.location', {
  lpVersion: '1.0',
  srs: CRS84,
  locationType: 'coordinate-decimal',
  location: locStr('10.0000, 20.0000'),
  name: 'Gauge station 1',
  createdAt: '2026-01-06T09:00:00.000Z',
})
const reach = put(datalab, 'app.certified.location', {
  lpVersion: '1.0',
  srs: CRS84,
  locationType: 'geojson',
  location: locStr(
    '{"type":"LineString","coordinates":[[20.0,10.0],[20.01,10.004],[20.02,10.006]]}',
  ),
  name: 'Monitored reach',
  description: 'The stretch of river the readings cover.',
  createdAt: '2026-01-06T09:05:00.000Z',
})

// org.hypercerts.vocab.tag and org.hypercerts.workscope.tag
const vEvidence = put(reviewer, 'org.hypercerts.vocab.tag', {
  key: 'release-notes',
  name: 'Release notes',
  category: 'evidence-type',
  description: 'A published list of the changes in a release.',
  status: 'accepted',
  aliases: ['changelog'],
  createdAt: '2025-12-10T10:00:00.000Z',
}, {rkey: 'release-notes'})
const vMethod = put(reviewer, 'org.hypercerts.vocab.tag', {
  key: 'spot-check',
  name: 'Spot check',
  category: 'methodology',
  description: 'A reviewer inspects a random sample of the work.',
  status: 'accepted',
  createdAt: '2025-12-10T10:05:00.000Z',
}, {rkey: 'spot-check'})
const vZone = put(datalab, 'org.hypercerts.vocab.tag', {
  key: 'monitoring-zone',
  name: 'Monitoring zone',
  category: 'zone-role',
  description: 'An area inside which measurements are taken.',
  status: 'proposed',
  createdAt: '2025-12-12T10:00:00.000Z',
}, {rkey: 'monitoring-zone'})
const wsTag = (repo, key, name, category, createdAt, extra = {}) =>
  put(repo, 'org.hypercerts.workscope.tag', {key, name, category, status: 'accepted', createdAt, ...extra})
const tOpenSource = wsTag(maintainers, 'open-source', 'Open source', 'domain', '2025-12-15T09:00:00.000Z', {
  description: 'Work released under an open-source licence.',
})
const tMaintenance = wsTag(maintainers, 'maintenance', 'Maintenance', 'method', '2025-12-15T09:01:00.000Z', {
  description: 'Keeping existing software working.',
  parent: tOpenSource,
})
const tTesting = wsTag(maintainers, 'testing', 'Testing', 'method', '2025-12-15T09:02:00.000Z', {
  aliases: ['quality-assurance'],
})
const tTranslation = wsTag(translators, 'translation', 'Translation', 'language', '2025-12-16T09:00:00.000Z')

// org.hypercerts.entity.feature
put(datalab, 'org.hypercerts.entity.feature', {
  type: 'zone',
  title: 'Monitored reach',
  description: text('The part of the river where the gauge stations sit.'),
  langs: ['en'],
  locations: [reach, gauge],
  tags: [vZone],
  createdAt: '2026-01-07T09:00:00.000Z',
}, {alias: 'feature'})

// org.hypercerts.claim.rights
const rightsOpen = put(maintainers, 'org.hypercerts.claim.rights', {
  rightsName: 'Public display',
  rightsType: 'DISPLAY',
  rightsDescription: 'Anyone may display this claim and say who contributed to it.',
  createdAt: '2026-01-02T09:00:00.000Z',
})
const rightsData = put(datalab, 'org.hypercerts.claim.rights', {
  rightsName: 'Creative Commons Attribution 4.0',
  rightsType: 'CC-BY-4.0',
  rightsDescription: 'Reuse is allowed if the contributors are named.',
  attachment: link('https://datalab.example/terms'),
  createdAt: '2026-01-07T10:00:00.000Z',
})

// org.hypercerts.claim.contributorInformation and org.hypercerts.claim.contribution
const ciLead = put(maintainers, 'org.hypercerts.claim.contributorInformation', {
  identifier: maintainers,
  displayName: 'Parser Maintainers',
  image: smallImage('rings', BLUE, 160, 160),
  createdAt: '2026-01-02T09:10:00.000Z',
})
const ciReviewer = put(maintainers, 'org.hypercerts.claim.contributorInformation', {
  identifier: 'https://maintainers.example/people/patch-reviewer',
  displayName: 'Patch reviewer',
  createdAt: '2026-01-02T09:11:00.000Z',
})
const ciVolunteer = put(workshops, 'org.hypercerts.claim.contributorInformation', {
  identifier: volunteer,
  displayName: 'Workshop Volunteer',
  createdAt: '2026-01-09T09:00:00.000Z',
})
const cRelease = put(maintainers, 'org.hypercerts.claim.contribution', {
  role: 'Release manager',
  contributionDescription: 'Cut and published each release.',
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z',
  createdAt: '2026-01-02T09:20:00.000Z',
})
const cReview = put(maintainers, 'org.hypercerts.claim.contribution', {
  role: 'Reviewer',
  contributionDescription: 'Reviewed incoming patches.',
  createdAt: '2026-01-02T09:21:00.000Z',
})
const cFixer = put(workshops, 'org.hypercerts.claim.contribution', {
  role: 'Repairer',
  contributionDescription: 'Repaired items brought in by visitors.',
  createdAt: '2026-01-09T09:05:00.000Z',
})

// org.hypercerts.claim.activity
const aParser = put(maintainers, 'org.hypercerts.claim.activity', {
  title: 'Maintain the parser library through 2026',
  shortDescription:
    'Triage issues, review patches and ship four releases of an open-source parsing library.',
  description: text(
    'The library is used by other projects to read structured text. This claim covers one year of keeping it working: answering reports, reviewing contributed patches and publishing releases on a fixed schedule.',
  ),
  langs: ['en'],
  image: smallImage('bands', BLUE, 800, 420),
  contributors: [
    {contributorIdentity: sref(ciLead), contributionWeight: '60', contributionDetails: sref(cRelease)},
    {contributorIdentity: sref(ciReviewer), contributionWeight: '40', contributionDetails: sref(cReview)},
  ],
  workScope: {
    $type: 'org.hypercerts.workscope.cel',
    expression: 'scope.hasAll(["open-source", "maintenance"])',
    usedTags: [tOpenSource, tMaintenance],
    version: 'v1',
    createdAt: '2026-01-02T10:00:00.000Z',
  },
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z',
  rights: rightsOpen,
  createdAt: '2026-01-02T10:00:00.000Z',
})
const aTests = put(maintainers, 'org.hypercerts.claim.activity', {
  title: 'Write a conformance test suite for the parser',
  shortDescription: 'Add 1,200 test cases that any implementation of the format can run.',
  langs: ['en'],
  contributors: [
    {
      contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: maintainers},
      contributionDetails: {$type: 'org.hypercerts.claim.activity#contributorRole', role: 'Author'},
    },
  ],
  workScope: {
    $type: 'org.hypercerts.workscope.cel',
    expression: 'scope.hasAll(["open-source", "testing"])',
    usedTags: [tOpenSource, tTesting],
    version: 'v1',
    createdAt: '2026-03-01T10:00:00.000Z',
  },
  startDate: '2026-03-01T00:00:00.000Z',
  endDate: '2026-06-30T00:00:00.000Z',
  rights: rightsOpen,
  createdAt: '2026-03-01T10:00:00.000Z',
})
const aGuide = put(translators, 'org.hypercerts.claim.activity', {
  title: 'Translate the user guide into four languages',
  shortDescription: 'Spanish, French, Portuguese and Japanese editions of a 48,000-word guide.',
  langs: ['es', 'fr', 'pt'],
  image: smallImage('grid', PLUM, 800, 420),
  contributors: [
    {
      contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: translators},
      contributionWeight: '1',
      contributionDetails: {$type: 'org.hypercerts.claim.activity#contributorRole', role: 'Translator'},
    },
  ],
  workScope: {$type: 'org.hypercerts.claim.activity#workScopeString', scope: 'Documentation translation'},
  startDate: '2026-02-01T00:00:00.000Z',
  endDate: '2026-05-31T00:00:00.000Z',
  createdAt: '2026-02-01T09:00:00.000Z',
})
const aRepair = put(workshops, 'org.hypercerts.claim.activity', {
  title: 'Run twelve free repair workshops',
  shortDescription: 'One public workshop a month where volunteers help visitors repair what they bring.',
  description: text(
    'Each workshop runs for four hours. Visitors keep the repaired item. The collective records what was brought in and whether it left working.',
  ),
  langs: ['en'],
  image: smallImage('quarter', AMBER, 800, 420),
  contributors: [
    {
      contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: workshops},
      contributionWeight: '3',
      contributionDetails: {$type: 'org.hypercerts.claim.activity#contributorRole', role: 'Organiser'},
    },
    {contributorIdentity: sref(ciVolunteer), contributionWeight: '1', contributionDetails: sref(cFixer)},
  ],
  workScope: {$type: 'org.hypercerts.claim.activity#workScopeString', scope: 'Community repair events'},
  startDate: '2026-01-10T00:00:00.000Z',
  endDate: '2026-12-12T00:00:00.000Z',
  locations: [hall],
  createdAt: '2026-01-10T08:00:00.000Z',
})
const aData = put(datalab, 'org.hypercerts.claim.activity', {
  title: 'Publish an open dataset of river temperature readings',
  shortDescription: 'Hourly readings from two gauge stations, cleaned and released for anyone to reuse.',
  langs: ['en'],
  image: smallImage('rings', GREEN, 800, 420),
  contributors: [
    {
      contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: datalab},
      contributionDetails: {$type: 'org.hypercerts.claim.activity#contributorRole', role: 'Publisher'},
    },
  ],
  workScope: {$type: 'org.hypercerts.claim.activity#workScopeString', scope: 'Open data publication'},
  startDate: '2026-01-15T00:00:00.000Z',
  endDate: '2026-09-30T00:00:00.000Z',
  locations: [gauge, reach],
  rights: rightsData,
  createdAt: '2026-01-15T11:00:00.000Z',
})

// org.hypercerts.context.measurement
const measure = (repo, subjects, metric, value, unit, createdAt, extra = {}) =>
  put(repo, 'org.hypercerts.context.measurement', {subjects, metric, unit, value, createdAt, ...extra})
const mReleases = measure(maintainers, [aParser], 'Releases published', '4', 'releases', '2026-11-20T10:00:00.000Z', {
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-11-15T00:00:00.000Z',
  methodType: 'count',
  evidenceURI: ['https://maintainers.example/releases'],
  measurers: [didObj(maintainers)],
})
const mIssues = measure(maintainers, [aParser], 'Issues closed', '312', 'issues', '2026-11-20T10:05:00.000Z', {
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-11-15T00:00:00.000Z',
  methodType: 'count',
  methodURI: 'https://maintainers.example/how-we-count',
  measurers: [didObj(maintainers)],
  comment: 'Counts reports closed as fixed. Duplicates are left out.',
})
measure(maintainers, [aTests], 'Test cases added', '1204', 'cases', '2026-07-02T10:00:00.000Z', {
  methodType: 'count',
  measurers: [didObj(maintainers)],
})
const mWords = measure(translators, [aGuide], 'Words translated', '192000', 'words', '2026-06-02T09:00:00.000Z', {
  startDate: '2026-02-01T00:00:00.000Z',
  endDate: '2026-05-31T00:00:00.000Z',
  comment: 'Four editions of 48,000 words each.',
  measurers: [didObj(translators)],
})
const mRepaired = measure(workshops, [aRepair], 'Items repaired', '431', 'items', '2026-11-16T09:00:00.000Z', {
  startDate: '2026-01-10T00:00:00.000Z',
  endDate: '2026-11-14T00:00:00.000Z',
  locations: [hall],
  methodType: 'sign-in sheet',
  measurers: [didObj(workshops), didObj(volunteer)],
})
measure(workshops, [aRepair], 'Visitors', '689', 'people', '2026-11-16T09:02:00.000Z', {
  locations: [hall],
  methodType: 'sign-in sheet',
  measurers: [didObj(workshops)],
})
const mReadings = measure(datalab, [aData], 'Readings published', '12384', 'readings', '2026-10-02T09:00:00.000Z', {
  startDate: '2026-01-15T00:00:00.000Z',
  endDate: '2026-09-30T00:00:00.000Z',
  locations: [gauge],
  methodType: 'sensor log',
  methodURI: 'https://datalab.example/method',
  evidenceURI: ['https://datalab.example/dataset'],
  measurers: [didObj(datalab)],
})

// org.hypercerts.context.attachment
const attach = (repo, subjects, contentType, title, shortDescription, createdAt, extra = {}) =>
  put(repo, 'org.hypercerts.context.attachment', {subjects, contentType, title, shortDescription, createdAt, ...extra})
attach(maintainers, [aParser], 'evidence', 'Release notes for all four releases',
  'What changed in each release, with links to the merged patches.', '2026-11-18T10:00:00.000Z', {
    content: [link('https://maintainers.example/releases')],
    tags: [vEvidence],
    langs: ['en'],
  })
attach(maintainers, [aParser, aTests], 'update', 'Half-year update',
  'Two releases are out and the test suite is finished.', '2026-07-05T10:00:00.000Z', {
    description: text('The second half of the year goes to performance work and the two remaining releases.'),
    capturedAt: '2026-07-01T00:00:00.000Z',
  })
attach(translators, [aGuide], 'report', 'Translation completion report',
  'Word counts and reviewers for each of the four editions.', '2026-06-03T09:00:00.000Z', {
    content: [link('https://translators.example/report')],
  })
attach(workshops, [aRepair], 'testimonial', 'A visitor on the March workshop',
  'A lamp that had not worked for years went home working.', '2026-03-16T12:00:00.000Z', {
    location: hall,
    capturedAt: '2026-03-14T15:30:00.000Z',
  })
const attMethod = attach(datalab, [aData], 'methodology', 'How the readings are cleaned',
  'The rules used to drop faulty sensor readings before release.', '2026-01-20T09:00:00.000Z', {
    content: [link('https://datalab.example/method')],
  })
attach(reviewer, [aData], 'audit', 'Audit of the published dataset',
  'A sample of 500 readings compared with the raw sensor log.', '2026-10-20T09:00:00.000Z', {
    tags: [vMethod],
    content: [link('https://reviewer.example/audits/river-dataset')],
  })

// org.hypercerts.context.evaluation
const eParser = put(reviewer, 'org.hypercerts.context.evaluation', {
  subject: aParser,
  evaluators: [didObj(reviewer)],
  measurements: [mReleases, mIssues],
  summary: 'Four releases were published on schedule. The count of closed issues matches the public tracker.',
  score: {min: '0', max: '5', value: '5'},
  content: [link('https://reviewer.example/reviews/parser-2026')],
  createdAt: '2026-11-28T14:00:00.000Z',
})
const eGuide = put(reviewer, 'org.hypercerts.context.evaluation', {
  subject: aGuide,
  evaluators: [didObj(reviewer)],
  measurements: [mWords],
  summary: 'Three editions are complete. The Japanese edition is missing two chapters.',
  score: {min: '0', max: '5', value: '3'},
  createdAt: '2026-06-20T14:00:00.000Z',
})
const eData = put(reviewer, 'org.hypercerts.context.evaluation', {
  subject: aData,
  evaluators: [didObj(reviewer), didObj(funder)],
  measurements: [mReadings],
  summary: 'The sample agreed with the raw log in 498 of 500 readings.',
  score: {min: '0', max: '100', value: '99'},
  location: gauge,
  createdAt: '2026-10-21T14:00:00.000Z',
})
put(funder, 'org.hypercerts.context.evaluation', {
  subject: aRepair,
  evaluators: [didObj(funder)],
  measurements: [mRepaired],
  summary: 'Attended two workshops. Both ran as described and the sign-in sheets were kept.',
  createdAt: '2026-08-02T14:00:00.000Z',
})

// org.hypercerts.context.acknowledgement
put(volunteer, 'org.hypercerts.context.acknowledgement', {
  subject: aRepair,
  acknowledged: true,
  comment: 'I took part in these workshops as a repairer.',
  createdAt: '2026-01-12T19:00:00.000Z',
})
put(maintainers, 'org.hypercerts.context.acknowledgement', {
  subject: eParser,
  acknowledged: true,
  createdAt: '2026-11-29T09:00:00.000Z',
})
put(translators, 'org.hypercerts.context.acknowledgement', {
  subject: eGuide,
  context: sref(aGuide),
  acknowledged: false,
  comment: 'The two chapters were published a week before this evaluation was written.',
  createdAt: '2026-06-22T09:00:00.000Z',
})

// org.hypercerts.funding.receipt
const receipt = (repo, v) => put(repo, 'org.hypercerts.funding.receipt', v)
receipt(funder, {
  from: didObj(funder),
  to: didObj(maintainers),
  type: 'grant',
  amount: '12000',
  currency: 'USD',
  paymentRail: 'bank_transfer',
  transactionId: 'DEMO-0001',
  for: aParser,
  notes: 'First of two instalments.',
  occurredAt: '2026-02-01T00:00:00.000Z',
  createdAt: '2026-02-02T10:00:00.000Z',
})
receipt(funder, {
  from: didObj(funder),
  to: didObj(workshops),
  type: 'donation',
  amount: '1500',
  currency: 'EUR',
  netAmount: '1470',
  netCurrency: 'EUR',
  paymentRail: 'card',
  for: aRepair,
  occurredAt: '2026-03-05T00:00:00.000Z',
  createdAt: '2026-03-05T12:00:00.000Z',
})
receipt(datalab, {
  from: {$type: 'org.hypercerts.funding.receipt#text', value: 'Anonymous'},
  to: didObj(datalab),
  via: {$type: 'org.hypercerts.funding.receipt#text', value: 'Fiscal host'},
  type: 'match',
  amount: '0.5',
  currency: 'ETH',
  paymentRail: 'onchain',
  paymentNetwork: 'ethereum',
  transactionId: '0x' + sha256(Buffer.from('demo-transaction')).toString('hex'),
  for: aData,
  occurredAt: '2026-04-11T00:00:00.000Z',
  createdAt: '2026-04-11T09:30:00.000Z',
})

// org.hypercerts.collection
const cOpen = put(funder, 'org.hypercerts.collection', {
  type: 'portfolio',
  title: 'Open knowledge, 2026',
  shortDescription: 'Work the fund supported this year that leaves something open behind it.',
  description: text('Weights show how the fund split its attention across the four activities.'),
  langs: ['en'],
  avatar: smallImage('quarter', ROSE, 160, 160),
  banner: largeImage('bands', ROSE, 900, 300),
  items: [
    {itemIdentifier: aParser, itemWeight: '40'},
    {itemIdentifier: aTests, itemWeight: '10'},
    {itemIdentifier: aData, itemWeight: '30'},
    {itemIdentifier: aRepair, itemWeight: '20'},
  ],
  createdAt: '2026-02-10T10:00:00.000Z',
})
const cParser = put(maintainers, 'org.hypercerts.collection', {
  type: 'project',
  title: 'Parser library',
  shortDescription: 'Everything claimed about the parser library in one place.',
  items: [{itemIdentifier: aParser}, {itemIdentifier: aTests}],
  createdAt: '2026-03-02T10:00:00.000Z',
})
put(funder, 'org.hypercerts.collection', {
  type: 'program',
  title: 'Commons Fund programme',
  shortDescription: 'The fund’s portfolios and the projects inside them.',
  items: [{itemIdentifier: cOpen, itemWeight: '1'}, {itemIdentifier: cParser}, {itemIdentifier: byAlias.feature}],
  location: reach,
  createdAt: '2026-03-10T10:00:00.000Z',
})
put(reviewer, 'org.hypercerts.collection', {
  type: 'favorites',
  title: 'Reviewed and recommended',
  items: [{itemIdentifier: aParser}, {itemIdentifier: aData}],
  createdAt: '2026-11-30T10:00:00.000Z',
})

// app.certified.badge.definition, .award and .response
const bReviewed = put(reviewer, 'app.certified.badge.definition', {
  badgeType: 'verification',
  title: 'Reviewed',
  icon: image('rings', INK, 96, 96),
  description: 'The panel checked this claim against its evidence.',
  allowedIssuers: [didObj(reviewer)],
  createdAt: '2025-12-02T10:00:00.000Z',
})
const bParticipant = put(workshops, 'app.certified.badge.definition', {
  badgeType: 'participation',
  title: 'Workshop repairer',
  description: 'Helped repair items at one or more workshops.',
  createdAt: '2026-01-09T10:00:00.000Z',
})
const awParser = put(reviewer, 'app.certified.badge.award', {
  badge: bReviewed,
  subject: sref(aParser),
  note: 'Reviewed in November 2026.',
  url: 'https://reviewer.example/reviews/parser-2026',
  validFrom: '2026-11-28T00:00:00.000Z',
  validUntil: '2027-11-28T00:00:00.000Z',
  createdAt: '2026-11-28T15:00:00.000Z',
})
put(reviewer, 'app.certified.badge.award', {
  badge: bReviewed,
  subject: sref(aData),
  validFrom: '2026-10-21T00:00:00.000Z',
  createdAt: '2026-10-21T15:00:00.000Z',
})
const awVolunteer = put(workshops, 'app.certified.badge.award', {
  badge: bParticipant,
  subject: didObj(volunteer),
  note: 'Thank you for every Saturday.',
  createdAt: '2026-06-15T10:00:00.000Z',
})
put(maintainers, 'app.certified.badge.response', {
  badgeAward: awParser,
  response: 'accepted',
  weight: '1',
  createdAt: '2026-11-29T09:05:00.000Z',
})
put(volunteer, 'app.certified.badge.response', {
  badgeAward: awVolunteer,
  response: 'accepted',
  createdAt: '2026-06-15T18:00:00.000Z',
})

// app.certified.feed.like, .repost, app.certified.graph.follow, .entityFollow
put(funder, 'app.certified.feed.like', {subject: aParser, createdAt: '2026-01-03T10:00:00.000Z'})
put(reviewer, 'app.certified.feed.like', {subject: aParser, createdAt: '2026-11-28T15:10:00.000Z'})
put(volunteer, 'app.certified.feed.like', {subject: aRepair, createdAt: '2026-01-12T19:05:00.000Z'})
put(translators, 'app.certified.feed.like', {subject: aParser, createdAt: '2026-02-03T08:00:00.000Z'})
put(funder, 'app.certified.feed.repost', {subject: eData, createdAt: '2026-10-22T09:00:00.000Z'})
put(funder, 'app.certified.graph.follow', {subject: maintainers, createdAt: '2025-12-06T09:00:00.000Z'})
put(funder, 'app.certified.graph.follow', {subject: workshops, createdAt: '2025-12-06T09:01:00.000Z'})
put(volunteer, 'app.certified.graph.follow', {subject: workshops, createdAt: '2026-01-08T18:30:00.000Z'})
put(reviewer, 'app.certified.graph.follow', {subject: datalab, createdAt: '2026-01-16T09:00:00.000Z'})
put(translators, 'app.certified.graph.entityFollow', {
  subject: {$type: 'app.certified.defs#recordSubject', uri: cParser.uri},
  createdAt: '2026-03-03T09:00:00.000Z',
})

// app.certified.actor.organization
put(maintainers, 'app.certified.actor.organization', {
  legalName: 'Parser Maintainers Association',
  organizationType: ['nonprofit'],
  publicEmail: 'hello@maintainers.example',
  urls: [
    {url: 'https://maintainers.example', label: 'Website'},
    {url: 'https://maintainers.example/releases', label: 'Releases'},
  ],
  foundedDate: '2021-04-01T00:00:00.000Z',
  longDescription: text('A membership association. Members elect the release managers each year.'),
  langs: ['en'],
  visibility: 'public',
  createdAt: '2025-11-03T09:05:00.000Z',
}, {rkey: 'self'})
put(workshops, 'app.certified.actor.organization', {
  legalName: 'Repair Workshop Collective',
  organizationType: ['community group'],
  location: hall,
  visibility: 'public',
  createdAt: '2026-01-05T09:10:00.000Z',
}, {rkey: 'self'})
put(funder, 'app.certified.actor.organization', {
  legalName: 'Commons Fund Foundation',
  organizationType: ['foundation'],
  urls: [{url: 'https://funder.example', label: 'Website'}],
  foundedDate: '2018-09-01T00:00:00.000Z',
  visibility: 'public',
  createdAt: '2025-12-05T16:50:00.000Z',
}, {rkey: 'self'})

// app.certified.link.evm and app.certified.signature.proof
const evmAddress = '0x' + sha256(Buffer.from('demo-wallet')).toString('hex').slice(0, 40)
put(funder, 'app.certified.link.evm', {
  address: evmAddress,
  proof: {
    $type: 'app.certified.link.evm#eip712Proof',
    signature: '0x' + sha256(Buffer.from('demo-signature')).toString('hex').repeat(2) + '1b',
    message: {did: funder, evmAddress, chainId: '1', timestamp: '1764950400', nonce: '1'},
  },
  createdAt: '2025-12-05T17:00:00.000Z',
}, {rkey: evmAddress})
put(reviewer, 'app.certified.signature.proof', {
  cid: eParser.cid,
  note: 'The panel signed this evaluation.',
  createdAt: '2026-11-28T14:05:00.000Z',
})

// org.hyperboards.board and org.hyperboards.displayProfile
put(funder, 'org.hyperboards.board', {
  subject: cOpen,
  config: {
    backgroundType: 'image',
    backgroundImage: smallImage('bands', ROSE, 900, 300),
    backgroundGrayscale: false,
    backgroundOpacity: 80,
    backgroundColor: '#FFE7EC',
    borderColor: '#CA123D',
    grayscaleImages: false,
    imageShape: 'circular',
    aspectRatio: '16:9',
  },
  contributorConfigs: [
    {contributor: sref(ciLead), displayName: 'Parser Maintainers', url: 'https://maintainers.example'},
    {
      contributor: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: datalab},
      override: true,
      displayName: 'River Data Lab',
    },
  ],
  createdAt: '2026-02-11T10:00:00.000Z',
})
put(funder, 'org.hyperboards.displayProfile', {
  displayName: 'Commons Fund',
  image: smallImage('quarter', ROSE, 160, 160),
  url: 'https://funder.example',
  createdAt: '2026-02-11T10:05:00.000Z',
}, {rkey: 'self'})

void attMethod

// ------------------------------------------------------------------ output

mkdirSync(join(root, 'src/demo'), {recursive: true})
writeFileSync(join(root, 'src/demo/records.json'), JSON.stringify(records, null, 1) + '\n')
writeFileSync(join(root, 'src/demo/identities.json'), JSON.stringify(identities, null, 1) + '\n')
writeFileSync(
  join(root, 'src/demo/blobs.ts'),
  `// Generated by scripts/build-demo.mjs. Do not edit.\n` +
    `export const blobs: Record<string, {source: number; width: number; height: number}> = {\n` +
    blobs
      .map(b => `  '${b.cid}': {source: require('../../assets/demo/${b.cid}.png'), width: ${b.width}, height: ${b.height}},`)
      .join('\n') +
    `\n}\n`,
)
const counts = {}
for (const r of records) counts[r.value.$type] = (counts[r.value.$type] ?? 0) + 1
console.log(`${records.length} records, ${Object.keys(counts).length} collections, ${blobs.length} blobs`)
