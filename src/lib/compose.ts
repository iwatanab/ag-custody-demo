/**
 * What the record editor needs to know from the lexicons, as pure functions:
 * which properties can point at a record or an account, what a strong
 * reference's target must be, and how to start a record that is about
 * another one.
 */
import {absoluteRef, type LexProp, recordType, recordTypes, resolveRef, STRONG_REF, TYPE_ORDER} from '#/lexicon'
import {isDid, parseAtUri, type StrongRef} from '#/lib/at'

export const DID_REF = 'app.certified.defs#did'

const NSID = '[a-z][a-zA-Z0-9-]*(?:\\.[a-zA-Z0-9-]+){2,}'

/**
 * The record types a reference property says its target must be, read from
 * the property's description ("must conform with the lexicon …", "References
 * to … records"). Empty when the lexicon leaves the target open.
 */
export function refTargets(prop: LexProp | undefined): string[] {
  const d = prop?.description ?? prop?.items?.description ?? ''
  const out = new Set<string>()
  for (const re of [
    new RegExp(`conform(?:s)? with (?:the )?(?:lexicon )?(${NSID})`, 'g'),
    new RegExp(`[Rr]eferences? to (${NSID}) records`, 'g'),
  ])
    for (const m of d.matchAll(re)) out.add(m[1].replace(/\.$/, ''))
  return [...out].filter(id => !!recordType(id))
}

export type Slot = {
  /** The record property. */
  property: string
  kind: 'record' | 'account'
  /** Record types the property accepts; empty means any. */
  targets: string[]
  /** The property holds a list. */
  array: boolean
  /** The value is one member of a union, so it needs a `$type`. */
  union: boolean
}

function slotOf(property: string, prop: LexProp, base: string): Slot | undefined {
  const inner = prop.type === 'array' && prop.items ? prop.items : prop
  const array = prop.type === 'array'
  const targets = refTargets(prop)
  if (inner.type === 'ref' && absoluteRef(inner.ref ?? '', base) === STRONG_REF) return {property, kind: 'record', targets, array, union: false}
  if (inner.type === 'ref' && absoluteRef(inner.ref ?? '', base) === DID_REF) return {property, kind: 'account', targets: [], array, union: false}
  if (inner.type === 'string' && inner.format === 'did') return {property, kind: 'account', targets: [], array, union: false}
  if (inner.type === 'union') {
    const refs = (inner.refs ?? []).map(r => absoluteRef(r, base))
    if (refs.includes(STRONG_REF)) return {property, kind: 'record', targets, array, union: true}
    if (refs.includes(DID_REF)) return {property, kind: 'account', targets: [], array, union: true}
  }
  return undefined
}

/** Every top-level property of a record type that can point at a record or an account. */
export function referenceSlots(nsid: string): Slot[] {
  const t = recordType(nsid)
  if (!t) return []
  return Object.entries(t.schema.properties)
    .map(([k, p]) => slotOf(k, p, nsid))
    .filter((s): s is Slot => !!s)
}

/** Properties that say a record is about something, in the lexicons' own words. */
const ABOUT = ['subject', 'subjects', 'for', 'badgeAward', 'badge', 'to']

/**
 * The property of `nsid` that best takes `target` (an AT-URI or a DID), or
 * undefined when the type cannot point at it. A property that names the
 * target's type wins over one that accepts any record.
 */
export function slotFor(nsid: string, target: string): Slot | undefined {
  const forAccount = isDid(target)
  const collection = forAccount ? undefined : parseAtUri(target).collection
  const fits = referenceSlots(nsid).filter(s =>
    forAccount ? s.kind === 'account' : s.kind === 'record' && (s.targets.length === 0 || s.targets.includes(collection!)),
  )
  const rank = (s: Slot) => (s.targets.length ? 0 : 2) + (ABOUT.includes(s.property) ? 0 : 1)
  return fits.sort((a, b) => rank(a) - rank(b))[0]
}

/**
 * The record types that can be written about `target`, in documentation
 * order. A type qualifies when one of its "about" properties (subject,
 * subjects, for, badge award…) can hold the target, or when a property names
 * the target's type outright.
 */
export function typesAbout(target: string): {nsid: string; slot: Slot}[] {
  const out: {nsid: string; slot: Slot}[] = []
  for (const nsid of TYPE_ORDER) {
    const slot = slotFor(nsid, target)
    if (!slot) continue
    if (!ABOUT.includes(slot.property) && slot.targets.length === 0) continue
    out.push({nsid, slot})
  }
  return out
}

/** A slot's value for a target: a strong reference, a DID object, or a DID string. */
export function slotValue(slot: Slot, nsid: string, target: string, cid?: string): unknown {
  const prop = recordType(nsid)?.schema.properties[slot.property]
  const inner = prop?.type === 'array' && prop.items ? prop.items : prop
  let one: unknown
  if (slot.kind === 'record') {
    const ref: StrongRef = {uri: target, cid: cid ?? ''}
    one = slot.union ? {$type: STRONG_REF, ...ref} : ref
  } else if (inner?.type === 'string') one = target
  else one = slot.union ? {$type: DID_REF, did: target} : {did: target}
  return slot.array ? [one] : one
}

/** A new record value of `nsid`, pointing at `about` when one is given. */
export function startValue(nsid: string, about?: {target: string; cid?: string}): Record<string, unknown> {
  const value: Record<string, unknown> = {}
  if (about) {
    const slot = slotFor(nsid, about.target)
    if (slot) value[slot.property] = slotValue(slot, nsid, about.target, about.cid)
  }
  return value
}

/** A record value ready to write: `$type` first, `createdAt` kept or set now. */
export function finishValue(nsid: string, value: Record<string, unknown>, now = new Date()): Record<string, unknown> {
  const t = recordType(nsid)
  const out: Record<string, unknown> = {$type: nsid, ...value}
  if (t?.schema.properties.createdAt && !out.createdAt) out.createdAt = now.toISOString()
  return out
}

/** The object definition a `ref` or union member points at, if it is an object. */
export function objectDef(ref: string, base: string): {id: string; def: LexProp} | undefined {
  const r = resolveRef(ref, base)
  return r && r.def.type === 'object' ? r : undefined
}

/**
 * Where a validation message points: "Record/contributors/0/weight must …"
 * gives ['contributors', '0', 'weight'].
 */
export function errorPath(message: string | null): string[] {
  const m = message?.match(/^Record((?:\/[^\s/]+)*)/)
  const path = m ? m[1].split('/').filter(Boolean) : []
  const missing = message?.match(/must have the property "([^"]+)"/)
  return missing ? [...path, missing[1]] : path
}

/** A date input's text as the lexicon's datetime: a bare date means midnight UTC. */
export function toDatetime(text: string): string {
  const s = text.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T00:00:00.000Z`
  return s
}

/** A datetime as a date input shows it: midnight UTC as a bare date. */
export function fromDatetime(value: unknown): string {
  if (typeof value !== 'string') return ''
  const m = value.match(/^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.000)?Z$/)
  return m ? m[1] : value
}

/** Record types an account can create, in documentation order. */
export const creatableTypes = () => TYPE_ORDER.filter(nsid => recordTypes.some(t => t.nsid === nsid))
