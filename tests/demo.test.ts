import {readdirSync, readFileSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {jsonToLex, type LexiconDoc, Lexicons} from '@atproto/lexicon'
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

  it('uses unique record addresses', () => {
    expect(new Set(records.map(r => r.uri)).size).toBe(records.length)
  })
})
