/**
 * How a record of each type is named in one line, and which of its
 * properties carry a period or an image. Every entry names lexicon properties
 * only. Pure, with tests.
 */
import {typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatNumber} from '#/lib/format'

type V = Record<string, any>

const HEADLINE: Record<string, (v: V) => string | undefined> = {
  'org.hypercerts.claim.activity': v => v.title,
  'org.hypercerts.claim.contribution': v => v.role,
  'org.hypercerts.claim.contributorInformation': v => v.displayName ?? v.identifier,
  'org.hypercerts.claim.rights': v => v.rightsName,
  'org.hypercerts.collection': v => v.title,
  'org.hypercerts.entity.feature': v => v.title,
  'org.hypercerts.vocab.tag': v => v.name,
  'org.hypercerts.workscope.tag': v => v.name,
  'org.hypercerts.context.attachment': v => v.title,
  'org.hypercerts.context.measurement': v => `${v.metric}: ${formatNumber(String(v.value))} ${v.unit}`,
  'org.hypercerts.context.evaluation': v => v.summary,
  'org.hypercerts.context.acknowledgement': v => v.comment,
  'org.hypercerts.funding.receipt': v => (v.amount ? `${formatNumber(String(v.amount))} ${v.currency ?? ''}`.trim() : undefined),
  'org.hyperboards.displayProfile': v => v.displayName,
  'app.certified.actor.profile': v => v.displayName,
  'app.certified.actor.organization': v => v.legalName,
  'app.certified.location': v => v.name,
  'app.certified.badge.definition': v => v.title,
  'app.certified.badge.award': v => v.note,
  'app.certified.badge.response': v => v.response,
  'app.certified.link.evm': v => v.address,
  'app.certified.signature.proof': v => v.note,
}

/** The best single line of text for a record; the type name when it has none. */
export function headline(record: AtRecord): string {
  const h = HEADLINE[record.value.$type]?.(record.value)
  return typeof h === 'string' && h.trim() ? h : typeName(parseAtUri(record.uri).collection)
}

/** The secondary line for a record, where the lexicon offers one. */
export function subline(record: AtRecord): string | undefined {
  const v = record.value
  switch (v.$type) {
    case 'org.hypercerts.claim.activity':
    case 'org.hypercerts.collection':
    case 'org.hypercerts.context.attachment':
      return v.shortDescription
    case 'org.hypercerts.claim.contribution':
      return v.contributionDescription
    case 'org.hypercerts.claim.rights':
      return v.rightsDescription
    case 'org.hypercerts.vocab.tag':
    case 'org.hypercerts.workscope.tag':
    case 'app.certified.badge.definition':
    case 'app.certified.actor.profile':
    case 'app.certified.location':
      return v.description
    case 'org.hypercerts.context.measurement':
      return v.comment
    case 'org.hypercerts.funding.receipt':
      return v.notes
    default:
      return undefined
  }
}

/** The properties that hold a record's period, if it has one. */
export function periodOf(v: V): {startDate?: string; endDate?: string} | undefined {
  if (v.startDate || v.endDate) return {startDate: v.startDate, endDate: v.endDate}
  if (v.validFrom || v.validUntil) return {startDate: v.validFrom, endDate: v.validUntil}
  return undefined
}

/** The property holding a record's main image, for list thumbnails. */
export function imageProperty(v: V): unknown {
  return v.image ?? v.avatar ?? v.icon ?? v.logo
}
