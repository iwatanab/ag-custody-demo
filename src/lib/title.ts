/**
 * The title of a record's own screen. Records that exist to say something
 * about another record are titled by what they are about, using the lexicon's
 * own property: an evaluation's `subject`, a funding receipt's `for`, a badge
 * award's `badge`.
 */
import {typeName} from '#/lexicon'
import {type AtRecord, isStrongRef, parseAtUri} from '#/lib/at'
import {headline} from '#/lib/summary'

/** What a title reads: records by AT-URI, and accounts' names. */
export type TitleReader = {get: (uri: string) => AtRecord | undefined; displayName: (did: string) => string}

function about(ref: unknown, store: TitleReader) {
  if (!isStrongRef(ref)) return undefined
  const r = store.get(ref.uri)
  return r ? headline(r) : undefined
}

export function recordTitle(record: AtRecord, store: TitleReader): string {
  const v = record.value
  const type = typeName(parseAtUri(record.uri).collection)
  switch (v.$type) {
    case 'org.hypercerts.context.evaluation':
    case 'org.hypercerts.context.acknowledgement':
    case 'app.certified.feed.like':
    case 'app.certified.feed.repost':
    case 'org.hyperboards.board': {
      const s = about(v.subject, store)
      return s ? `${type}: ${s}` : type
    }
    case 'app.certified.graph.entityFollow': {
      const r = typeof v.subject?.uri === 'string' ? store.get(v.subject.uri) : undefined
      return r ? `${type}: ${headline(r)}` : type
    }
    case 'app.certified.graph.follow':
      return typeof v.subject === 'string' ? `${type}: ${store.displayName(v.subject)}` : type
    case 'org.hypercerts.context.measurement':
      return v.metric
    case 'org.hypercerts.funding.receipt': {
      const s = about(v.for, store)
      return s ? `${type}: ${s}` : type
    }
    case 'app.certified.badge.award': {
      const b = about(v.badge, store)
      return b ? `${type}: ${b}` : type
    }
    case 'app.certified.badge.response': {
      const award = isStrongRef(v.badgeAward) ? store.get(v.badgeAward.uri) : undefined
      const b = award ? about(award.value.badge, store) : undefined
      return b ? `${type}: ${b}` : type
    }
    default:
      return headline(record)
  }
}
