/**
 * Read access to the Hypercerts lexicon documents, as published in
 * @hypercerts-org/lexicon. Schemas, descriptions and constraints shown in the
 * app come from here.
 */
import raw from './lexicons.json'

export * from './names'

export type LexProp = {
  type: string
  description?: string
  format?: string
  ref?: string
  refs?: string[]
  items?: LexProp
  knownValues?: string[]
  enum?: string[]
  const?: unknown
  default?: unknown
  accept?: string[]
  maxLength?: number
  maxGraphemes?: number
  minLength?: number
  maxSize?: number
  minimum?: number
  maximum?: number
  properties?: Record<string, LexProp>
  required?: string[]
  key?: string
  record?: LexProp
}
export type LexDoc = {id: string; description?: string; defs: Record<string, LexProp>}

export const docs = raw as unknown as LexDoc[]
const byId = new Map(docs.map(d => [d.id, d]))
export const lexiconDoc = (nsid: string) => byId.get(nsid)

export type RecordType = {
  nsid: string
  key: string
  description: string
  schema: LexProp & {properties: Record<string, LexProp>; required?: string[]}
}

/**
 * Record types that live only in spaces: the collections a space type (a
 * lexicon of type "space") declares. They are never written to a public repo,
 * so they are not among the types a record can be created as.
 */
export const spaceRecordTypes = new Set(docs.filter(d => d.defs.main?.type === 'space').flatMap(d => ((d.defs.main as any).collections ?? []) as string[]))

/** The record types an account's public repo can hold. */
export const recordTypes: RecordType[] = docs
  .filter(d => d.defs.main?.type === 'record' && !spaceRecordTypes.has(d.id))
  .map(d => ({
    nsid: d.id,
    key: d.defs.main.key ?? 'tid',
    description: d.defs.main.description ?? d.description ?? '',
    schema: d.defs.main.record as RecordType['schema'],
  }))

const typeByNsid = new Map(recordTypes.map(t => [t.nsid, t]))
export const recordType = (nsid: string) => typeByNsid.get(nsid)

/** The schema of one property of a record type. */
export const propertyOf = (nsid: string, property: string) => typeByNsid.get(nsid)?.schema.properties[property]

/** Resolves `#name`, `nsid` or `nsid#name` against the document it appears in. */
export function resolveRef(ref: string, base: string): {id: string; def: LexProp} | undefined {
  const [nsidPart, name = 'main'] = ref.split('#')
  const nsid = nsidPart || base.split('#')[0]
  const def = byId.get(nsid)?.defs[name]
  if (!def) return undefined
  return {id: name === 'main' ? nsid : `${nsid}#${name}`, def: def.type === 'record' ? (def.record as LexProp) : def}
}

/** Makes a ref absolute, so it can be compared with a value's `$type`. */
export function absoluteRef(ref: string, base: string) {
  if (ref.startsWith('#')) return `${base.split('#')[0]}${ref}`
  return ref.endsWith('#main') ? ref.slice(0, -5) : ref
}

/** The description of a definition: `#name` in `nsid`, or the record type. */
export function defDescription(id: string) {
  const [nsid, name = 'main'] = id.split('#')
  const def = byId.get(nsid)?.defs[name]
  return def?.description ?? (name === 'main' ? byId.get(nsid)?.description : undefined)
}

export const STRONG_REF = 'com.atproto.repo.strongRef'

/** A short type label for a property, e.g. "string · datetime" or "array of strongRef". */
export function typeLabel(p: LexProp, base: string): string {
  if (p.type === 'ref') return shortRef(p.ref ?? '', base)
  if (p.type === 'union') return (p.refs ?? []).map(r => shortRef(r, base)).join(' | ')
  if (p.type === 'array') return `array of ${p.items ? typeLabel(p.items, base) : 'unknown'}`
  return p.format ? `${p.type} · ${p.format}` : p.type
}
function shortRef(ref: string, base: string) {
  const abs = absoluteRef(ref, base)
  if (abs === STRONG_REF) return 'strongRef'
  return abs.startsWith(`${base.split('#')[0]}#`) ? abs.slice(abs.indexOf('#')) : abs
}
