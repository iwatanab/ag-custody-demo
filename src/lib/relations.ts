/**
 * What a reference means, read from the property it sits in
 * (docs/PRINCIPLES.md, 2). The lexicons' structure is the grammar: a record
 * is *about* what its `subject`, `subjects`, `items`, `for` or `to` name; it
 * *names* the accounts in `contributors`, `evaluators`, `measurers`, `from`
 * and `identifier` (directly, or through a record describing one); acknowledgements and badge responses
 * *answer*; likes, reposts and follows only *point*; every other reference
 * *uses* what it names (a tag, a location, a definition, a measurement cited
 * as evidence). Pure, with tests.
 */
import {type AtRecord, isAtUri, parseAtUri} from '#/lib/at'
import {mentions} from '#/lib/repo'

export type Relation = 'about' | 'names' | 'answers' | 'uses' | 'points'

export const ACKNOWLEDGEMENT = 'org.hypercerts.context.acknowledgement'
export const BADGE_RESPONSE = 'app.certified.badge.response'
export const BADGE_AWARD = 'app.certified.badge.award'
export const ACTIVITY = 'org.hypercerts.claim.activity'
export const COLLECTION = 'org.hypercerts.collection'
export const EVALUATION = 'org.hypercerts.context.evaluation'
export const CONTRIBUTOR_INFO = 'org.hypercerts.claim.contributorInformation'

/** Records that only point at something: social feedback with no meaning about it. */
export const POINTER_TYPES = new Set(['app.certified.feed.like', 'app.certified.feed.repost', 'app.certified.graph.follow', 'app.certified.graph.entityFollow'])
/** Records that answer another: the subject's own word on what was written. */
export const ANSWER_TYPES = new Set([ACKNOWLEDGEMENT, BADGE_RESPONSE])

/** Top-level properties whose references make a record about what they name. */
const ABOUT = new Set(['subject', 'subjects', 'items', 'for', 'to'])
/** Top-level properties whose references name an account as one who did something, directly or through a record describing it. */
const NAMES = new Set(['contributors', 'evaluators', 'measurers', 'from', 'identifier'])

/** The relation of a reference found at `path` (dotted, arrays transparent) in a record of `type`. */
export function relationOf(type: string, path: string): Relation {
  if (POINTER_TYPES.has(type)) return 'points'
  if (ANSWER_TYPES.has(type)) return 'answers'
  const top = path.split('.')[0]
  if (ABOUT.has(top)) return 'about'
  if (NAMES.has(top)) return 'names'
  return 'uses'
}

export type Reference = {target: string; path: string; relation: Relation}

/** Every reference a record makes, with what it means; never to itself, each target and path once. */
export function referencesOf(record: AtRecord): Reference[] {
  const seen = new Set<string>()
  const out: Reference[] = []
  for (const {target, path} of mentions(record.value)) {
    const key = `${target} ${path}`
    if (target === record.uri || seen.has(key)) continue
    seen.add(key)
    out.push({target, path, relation: relationOf(record.value.$type, path)})
  }
  return out
}

/** What a record is about: the records and accounts in its subject-like properties. */
export const aboutTargets = (record: AtRecord) =>
  referencesOf(record)
    .filter(r => r.relation === 'about')
    .map(r => r.target)

type Getter = {get: (uri: string) => AtRecord | undefined}

/**
 * Whether a record names an account: its DID in `contributors`, `evaluators`,
 * `measurers` or `from`, or a contributor information record there whose
 * `identifier` is it.
 */
export function namesAccount(record: AtRecord, did: string, reader: Getter): boolean {
  return referencesOf(record).some(r => {
    if (r.relation !== 'names') return false
    if (r.target === did) return true
    if (!isAtUri(r.target)) return false
    const info = reader.get(r.target)
    return info?.value.$type === CONTRIBUTOR_INFO && info.value.identifier === did
  })
}

/** Whether a record is about an account or one of its records. */
export function isAbout(record: AtRecord, did: string): boolean {
  return aboutTargets(record).some(t => t === did || (isAtUri(t) && parseAtUri(t).repo === did))
}
