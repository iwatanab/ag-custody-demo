// Builds the in-repo demo data: records that conform to the Hypercerts
// lexicons, with real CIDs, plus their image blobs (generated here, or read
// from image files in demo/), the spaces (atproto Spaces: non-public data
// that only a space's members can read) with the records each member wrote in
// them, and a bundle of the lexicon documents the app reads at run time: the
// Hypercerts lexicons and the app's own, in lexicons/.
//
// This file is the engine and holds no subject matter. What the records say
// lives in demo/data.mjs, which receives the helpers below. Run with
// `npm run demo:build`. Output is deterministic.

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

const lexicons = []
function walkLexicons(dir) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walkLexicons(p)
    else if (name.endsWith('.json')) lexicons.push(JSON.parse(readFileSync(p, 'utf8')))
  }
}
walkLexicons(join(root, 'node_modules/@hypercerts-org/lexicon/lexicons'))
walkLexicons(join(root, 'lexicons'))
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
// Abstract compositions only: nothing here depicts a subject. Each is drawn at
// twice the size and averaged down, so edges are smooth.
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t))
const patterns = {
  // Offset concentric rings, like a contour map of nothing in particular.
  rings: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const d = Math.hypot(x - w * 0.62, y - h * 0.58) / Math.max(w, h)
    const band = Math.floor(d * 9)
    return [c0, c1, c2, c3][Math.min(band, 3)] ?? c0
  },
  // Diagonal bands of four tones.
  bands: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const t = (x / w) * 0.75 + (y / h) * 0.45
    return t < 0.42 ? c0 : t < 0.68 ? c1 : t < 0.9 ? c2 : c3
  },
  // A grid of dots that get larger towards one corner.
  dots: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const s = Math.round(Math.min(w, h) / 6)
    const cx = (Math.floor(x / s) + 0.5) * s
    const cy = (Math.floor(y / s) + 0.5) * s
    const r = s * (0.12 + 0.36 * ((cx / w + (h - cy) / h) / 2))
    const inside = Math.hypot(x - cx, y - cy) < r
    return inside ? ((Math.floor(x / s) + Math.floor(y / s)) % 3 === 0 ? c3 : c2) : (cy < h / 2 ? c0 : c1)
  },
  // Overlapping arcs from the lower left.
  arcs: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const d1 = Math.hypot(x, h - y) / Math.max(w, h)
    const d2 = Math.hypot(w - x, h - y) / Math.max(w, h)
    if (d1 < 0.38) return c3
    if (d2 < 0.3) return c2
    if (d1 < 0.7) return c1
    return c0
  },
  // Stacked blocks of uneven widths.
  blocks: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const row = Math.floor((y / h) * 3)
    const cuts = [[0.35, 0.8], [0.55, 0.7], [0.2, 0.62]][row] ?? [0.5, 0.75]
    const f = x / w
    return f < cuts[0] ? [c1, c2, c0][row] : f < cuts[1] ? [c0, c3, c2][row] : [c2, c1, c3][row]
  },
  // A disc over two horizontal bands.
  horizon: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    if (Math.hypot(x - w * 0.7, y - h * 0.48) < h * 0.2) return c3
    if (y > h * 0.68) return c2
    if (y > h * 0.55) return c1
    return c0
  },
  // Parallel stripes at a slight angle, alternating two tones over a third.
  stripes: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const t = (x * 0.94 + y * 0.34) / (Math.min(w, h) / 7)
    const band = Math.floor(t)
    if (y > h * 0.82) return c3
    return band % 2 === 0 ? c1 : t - band < 0.18 ? c0 : c2
  },
  // Wavy bands, like isolines.
  waves: ([c0, c1, c2, c3]) => (x, y, w, h) => {
    const v = y / h + 0.07 * Math.sin((x / w) * Math.PI * 3.1) + 0.04 * Math.sin((x / w) * Math.PI * 7.3)
    return v < 0.3 ? c0 : v < 0.52 ? c1 : v < 0.76 ? c2 : c3
  },
}
function render(pattern, colours, w, h) {
  const f = patterns[pattern](colours.map(hex))
  const S = 2
  return (x, y) => {
    let acc = [0, 0, 0]
    for (let i = 0; i < S; i++)
      for (let j = 0; j < S; j++) {
        const c = f(x * S + i, y * S + j, w * S, h * S)
        acc = acc.map((v, k) => v + c[k])
      }
    return acc.map(v => Math.round(v / (S * S)))
  }
}
void mix
const blobDir = join(root, 'assets/demo')
rmSync(blobDir, {recursive: true, force: true})
mkdirSync(blobDir, {recursive: true})
const blobs = []
/** Stores a blob's bytes under their CID and returns the blob reference a record holds. */
function blob(bytes, {mimeType, ext, width, height}) {
  const cid = cidFor(0x55, bytes).toString()
  if (!blobs.find(b => b.cid === cid)) {
    writeFileSync(join(blobDir, `${cid}.${ext}`), bytes)
    blobs.push({cid, ext, width, height})
  }
  return {$type: 'blob', ref: {$link: cid}, mimeType, size: bytes.length}
}
/** A generated image: a pattern in four colours. */
const image = (pattern, colours, w, h) => blob(png(w, h, render(pattern, colours, w, h)), {mimeType: 'image/png', ext: 'png', width: w, height: h})

/** The type and pixel size of a PNG or JPEG file, read from its header. */
function imageInfo(bytes, path) {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return {mimeType: 'image/png', ext: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)}
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // Walk the segments to the frame header (SOF0 to SOF15, which are not DHT, JPG or DAC).
    for (let i = 2; i + 9 < bytes.length && bytes[i] === 0xff; i += 2 + bytes.readUInt16BE(i + 2)) {
      const marker = bytes[i + 1]
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return {mimeType: 'image/jpeg', ext: 'jpg', width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5)}
      }
    }
  }
  throw new Error(`demo/${path} is not a PNG or JPEG file.`)
}
/** An image file under demo/, stored as it is. */
function file(path) {
  const bytes = readFileSync(join(root, 'demo', path))
  return blob(bytes, imageInfo(bytes, path))
}

const smallImage = (...args) => ({$type: 'org.hypercerts.defs#smallImage', image: image(...args)})
const largeImage = (...args) => ({$type: 'org.hypercerts.defs#largeImage', image: image(...args)})
const smallFile = path => ({$type: 'org.hypercerts.defs#smallImage', image: file(path)})
const largeFile = path => ({$type: 'org.hypercerts.defs#largeImage', image: file(path)})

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
function did(alias) {
  const h = sha256(Buffer.from(`hypercerts-demo:${alias}`))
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

/** The CID a record value would have, without adding it. */
const cidOf = (collection, value) => cidFor(0x71, dagCbor.encode(toIpld({$type: collection, ...value}))).toString()
/**
 * A strong reference to an earlier version of a record: same URI, the CID the
 * record had before it was updated in place.
 */
const history = []
const earlier = (ref, collection, value) => {
  const cid = cidOf(collection, value)
  history.push({uri: ref.uri, cid, value: {$type: collection, ...value}})
  return {uri: ref.uri, cid}
}

// ------------------------------------------------------------------ spaces

/**
 * A space: a boundary around some records and the accounts that can read
 * them. It is named by its authority (the account that grants access), its
 * space type (a lexicon of type "space") and its key; each member writes
 * records to its own repo in the space. URIs follow the Spaces guide:
 * at:space/{authority}/{type}/{key}, and for a record
 * at:space/{authority}/{type}/{key}/{author}/{collection}/{rkey}.
 */
const spaces = []
function space(authority, type, {members, createdAt, policy = 'memberspace'}) {
  const key = tid(createdAt, seq++ % 1000)
  const all = [authority, ...members.filter(m => m !== authority)]
  const entry = {uri: `at:space/${authority}/${type}/${key}`, authority, type, key, policy, members: all, createdAt, records: []}
  spaces.push(entry)
  return {
    uri: entry.uri,
    /** Adds a record that `author`, a member, wrote in the space. */
    write(author, collection, value) {
      if (!all.includes(author)) throw new Error(`${author} is not a member of ${entry.uri}.`)
      const full = {$type: collection, ...value}
      const rkey = tid(value.createdAt, seq++ % 1000)
      const cid = cidFor(0x71, dagCbor.encode(toIpld(full))).toString()
      entry.records.push({uri: `${entry.uri}/${author}/${collection}/${rkey}`, cid, value: full})
    },
  }
}

// ------------------------------------------------------------------- data

const {default: data} = await import('../demo/data.mjs')
const {hosted, passwords = {}, seen = {}} = await data({actor, put, sref, didObj, text, link, image, smallImage, largeImage, file, smallFile, largeFile, earlier, identities, space})
for (const did of hosted) {
  if (typeof passwords[did] !== 'string' || !passwords[did]) throw new Error(`The hosted account ${did} has no password.`)
}

// ------------------------------------------------------------------ output

mkdirSync(join(root, 'src/demo'), {recursive: true})
writeFileSync(join(root, 'src/demo/records.json'), JSON.stringify(records, null, 1) + '\n')
writeFileSync(join(root, 'src/demo/identities.json'), JSON.stringify(identities, null, 1) + '\n')
// Earlier versions of records that were updated in place, as a repo's commit
// history keeps them. Strong references may point at these.
writeFileSync(join(root, 'src/demo/history.json'), JSON.stringify(history, null, 1) + '\n')
// The accounts this app's PDS hosts, the only ones that can sign in, and
// their passwords. A real PDS keeps only a salted hash of each password; this
// demo PDS shows its passwords on the sign-in screen, so it keeps them as they are.
const pdsPasswords = Object.fromEntries(hosted.map(did => [did, passwords[did]]))
// When each hosted account last opened its notifications, as an AppView keeps
// it (app.bsky.notification.updateSeen): account state, not a record.
const pdsSeen = Object.fromEntries(hosted.filter(did => seen[did]).map(did => [did, seen[did]]))
writeFileSync(join(root, 'src/demo/pds.json'), JSON.stringify({accounts: hosted, passwords: pdsPasswords, seen: pdsSeen}, null, 1) + '\n')
// Spaces and their records, kept apart from the public repos: only members read them.
for (const s of spaces) s.records.sort((x, y) => String(x.value.createdAt).localeCompare(String(y.value.createdAt)))
writeFileSync(join(root, 'src/demo/spaces.json'), JSON.stringify(spaces, null, 1) + '\n')
writeFileSync(
  join(root, 'src/demo/blobs.ts'),
  `// Generated by scripts/build-demo.mjs. Do not edit.\n` +
    `export const blobs: Record<string, {source: number; width: number; height: number}> = {\n` +
    blobs
      .map(b => `  '${b.cid}': {source: require('../../assets/demo/${b.cid}.${b.ext}'), width: ${b.width}, height: ${b.height}},`)
      .join('\n') +
    `\n}\n`,
)
const counts = {}
for (const r of records) counts[r.value.$type] = (counts[r.value.$type] ?? 0) + 1
console.log(`${records.length} records, ${Object.keys(counts).length} collections, ${blobs.length} blobs, ${spaces.length} spaces with ${spaces.reduce((n, s) => n + s.records.length, 0)} records`)
