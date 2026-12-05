import {createHash} from 'node:crypto'
import {readdirSync, readFileSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {jsonToLex, type LexiconDoc, Lexicons} from '@atproto/lexicon'
import {CID} from 'multiformats/cid'
import * as Digest from 'multiformats/hashes/digest'
import {describe, expect, it} from 'vitest'

import history from '../src/demo/history.json'
import records from '../src/demo/records.json'

const dir = 'node_modules/@hypercerts-org/lexicon/lexicons'
const docs: LexiconDoc[] = []
;(function walk(d: string) {
  for (const name of readdirSync(d)) {
    const p = join(d, name)
    if (statSync(p).isDirectory()) walk(p)
    else docs.push(JSON.parse(readFileSync(p, 'utf8')))
  }
})(dir)

const lex = new Lexicons()
const skipped: string[] = []
for (const doc of docs) {
  try {
    lex.add(doc)
  } catch {
    skipped.push(doc.id)
  }
}
const recordTypes = docs
  .filter(d => (d.defs.main as {type?: string} | undefined)?.type === 'record')
  .map(d => d.id)
  .filter(id => !id.startsWith('pub.leaflet.'))

describe('demo data', () => {
  it('loads every record lexicon', () => {
    expect(skipped.filter(id => recordTypes.includes(id as never))).toEqual([])
    expect(recordTypes.length).toBe(27)
  })

  it('conforms to the lexicon of its collection', () => {
    const failures: string[] = []
    for (const r of records) {
      const collection = r.uri.split('/')[3]
      expect(r.value.$type).toBe(collection)
      try {
        lex.assertValidRecord(collection, jsonToLex(r.value))
      } catch (e) {
        failures.push(`${r.uri}: ${(e as Error).message}`)
      }
    }
    expect(failures).toEqual([])
  })

  it('has at least one record of every record type', () => {
    const present = new Set(records.map(r => r.value.$type))
    expect(recordTypes.filter(t => !present.has(t))).toEqual([])
  })

  it('only holds strong references that resolve to the same CID, or to a published earlier version', () => {
    const earlier = new Set(history.map(h => `${h.uri} ${h.cid}`))
    const cids = new Map(records.map(r => [r.uri, r.cid]))
    const dangling: string[] = []
    const visit = (v: unknown, from: string) => {
      if (Array.isArray(v)) return v.forEach(x => visit(x, from))
      if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>
        if (typeof o.uri === 'string' && o.uri.startsWith('at://') && typeof o.cid === 'string') {
          if (cids.get(o.uri) !== o.cid && !earlier.has(`${o.uri} ${o.cid}`)) dangling.push(`${from} -> ${o.uri}`)
        }
        Object.values(o).forEach(x => visit(x, from))
      }
    }
    records.forEach(r => visit(r.value, r.uri))
    expect(dangling).toEqual([])
  })

  it('keeps earlier versions valid and distinct from the current ones', () => {
    for (const h of history) {
      const current = records.find(r => r.uri === h.uri)
      expect(current, h.uri).toBeTruthy()
      expect(current!.cid).not.toBe(h.cid)
      expect(() => lex.assertValidRecord(h.value.$type, h.value)).not.toThrow()
    }
  })

  it('bundles every blob a record holds, under the CID of its bytes, with its own type and size', () => {
    const bundled = new Map(
      [...readFileSync('src/demo/blobs.ts', 'utf8').matchAll(/'(\w+)': \{source: require\('\.\.\/\.\.\/(assets\/demo\/[\w.]+)'\), width: (\d+), height: (\d+)\}/g)].map(m => [
        m[1],
        {path: m[2], width: +m[3], height: +m[4]},
      ]),
    )
    const problems: string[] = []
    let seen = 0
    const visit = (v: unknown, from: string) => {
      if (Array.isArray(v)) return v.forEach(x => visit(x, from))
      if (!v || typeof v !== 'object') return
      const o = v as {$type?: string; ref?: {$link: string}; mimeType?: string; size?: number}
      if (o.$type !== 'blob') return Object.values(o).forEach(x => visit(x, from))
      seen++
      const cid = o.ref!.$link
      const b = bundled.get(cid)
      if (!b) return problems.push(`${from}: ${cid} is not bundled`)
      const bytes = readFileSync(b.path)
      if (CID.createV1(0x55, Digest.create(0x12, createHash('sha256').update(bytes).digest())).toString() !== cid) problems.push(`${b.path} does not hash to its CID`)
      if (bytes.length !== o.size) problems.push(`${from}: ${cid} is ${bytes.length} bytes, not ${o.size}`)
      const type = bytes[0] === 0x89 && bytes.subarray(1, 4).toString() === 'PNG' ? 'image/png' : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : 'unknown'
      if (type !== o.mimeType || !b.path.endsWith(type === 'image/png' ? '.png' : '.jpg')) problems.push(`${from}: ${b.path} holds ${type}, recorded as ${o.mimeType}`)
      if (!(b.width > 0 && b.height > 0)) problems.push(`${b.path} has no size`)
    }
    records.forEach(r => visit(r.value, r.uri))
    expect(problems).toEqual([])
    expect(seen).toBeGreaterThan(0)
  })

  it('uses unique record addresses', () => {
    expect(new Set(records.map(r => r.uri)).size).toBe(records.length)
  })
})
