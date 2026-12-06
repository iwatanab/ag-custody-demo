/**
 * The names the app shows for record types and their groups. Every name here
 * is the one the Hypercerts documentation uses:
 *
 * - Hypercerts lexicons: https://hypercerts-v02-documentation.vercel.app/lexicons/hypercerts-lexicons
 * - Certified lexicons: https://hypercerts-v02-documentation.vercel.app/lexicons/certified-lexicons
 * - Hyperboards lexicons: the "Hyperboards (org.hyperboards.*)" table in the
 *   @hypercerts-org/lexicon README
 *
 * Where a documentation entry covers two lexicons (for example "Follows"), the
 * singular comes from the NSID's last segment. `tests/names.test.ts` checks
 * that this table and the lexicons agree.
 */

export type TypeName = {singular: string; plural: string}

export const TYPE_NAMES: Record<string, TypeName> = {
  'org.hypercerts.claim.activity': {singular: 'Activity claim', plural: 'Activity claims'},
  'org.hypercerts.claim.contributorInformation': {singular: 'Contributor information', plural: 'Contributor information'},
  'org.hypercerts.claim.contribution': {singular: 'Contribution', plural: 'Contributions'},
  'org.hypercerts.claim.rights': {singular: 'Rights', plural: 'Rights'},
  'org.hypercerts.collection': {singular: 'Collection', plural: 'Collections'},
  'org.hypercerts.entity.feature': {singular: 'Feature', plural: 'Features'},
  'org.hypercerts.vocab.tag': {singular: 'Vocabulary tag', plural: 'Vocabulary tags'},
  'org.hypercerts.workscope.tag': {singular: 'Work scope tag', plural: 'Work scope tags'},
  'org.hypercerts.context.attachment': {singular: 'Attachment', plural: 'Attachments'},
  'org.hypercerts.context.measurement': {singular: 'Measurement', plural: 'Measurements'},
  'org.hypercerts.context.evaluation': {singular: 'Evaluation', plural: 'Evaluations'},
  'org.hypercerts.context.acknowledgement': {singular: 'Acknowledgement', plural: 'Acknowledgements'},
  'org.hypercerts.funding.receipt': {singular: 'Funding receipt', plural: 'Funding receipts'},
  'org.hyperboards.board': {singular: 'Board', plural: 'Boards'},
  'org.hyperboards.displayProfile': {singular: 'Display profile', plural: 'Display profiles'},
  'app.certified.actor.profile': {singular: 'Profile', plural: 'Profiles'},
  'app.certified.actor.organization': {singular: 'Organization', plural: 'Organizations'},
  'app.certified.location': {singular: 'Location', plural: 'Locations'},
  'app.certified.badge.definition': {singular: 'Badge definition', plural: 'Badge definitions'},
  'app.certified.badge.award': {singular: 'Badge award', plural: 'Badge awards'},
  'app.certified.badge.response': {singular: 'Badge response', plural: 'Badge responses'},
  'app.certified.graph.follow': {singular: 'Follow', plural: 'Follows'},
  'app.certified.graph.entityFollow': {singular: 'Entity follow', plural: 'Entity follows'},
  'app.certified.feed.like': {singular: 'Like', plural: 'Likes'},
  'app.certified.feed.repost': {singular: 'Repost', plural: 'Reposts'},
  'app.certified.link.evm': {singular: 'EVM link', plural: 'EVM links'},
  'app.certified.signature.proof': {singular: 'Signature proof', plural: 'Signature proofs'},
  // Records that live only in spaces (lexicons/README.md): never written to a public repo.
  'com.example.chat.message': {singular: 'Message', plural: 'Messages'},
}

/** The documentation's section headings, in its order, with their types. */
export const SECTIONS: {title: string; namespace: string; types: string[]}[] = [
  {
    title: 'Work and contributors',
    namespace: 'org.hypercerts',
    types: [
      'org.hypercerts.claim.activity',
      'org.hypercerts.claim.contributorInformation',
      'org.hypercerts.claim.contribution',
      'org.hypercerts.claim.rights',
    ],
  },
  {
    title: 'Grouping and classification',
    namespace: 'org.hypercerts',
    types: [
      'org.hypercerts.collection',
      'org.hypercerts.entity.feature',
      'org.hypercerts.vocab.tag',
      'org.hypercerts.workscope.tag',
    ],
  },
  {
    title: 'Evidence, assessment, and funding',
    namespace: 'org.hypercerts',
    types: [
      'org.hypercerts.context.attachment',
      'org.hypercerts.context.measurement',
      'org.hypercerts.context.evaluation',
      'org.hypercerts.context.acknowledgement',
      'org.hypercerts.funding.receipt',
    ],
  },
  {
    title: 'Hyperboards',
    namespace: 'org.hyperboards',
    types: ['org.hyperboards.board', 'org.hyperboards.displayProfile'],
  },
  {
    title: 'Accounts and places',
    namespace: 'app.certified',
    types: ['app.certified.actor.profile', 'app.certified.actor.organization', 'app.certified.location'],
  },
  {
    title: 'Recognition',
    namespace: 'app.certified',
    types: ['app.certified.badge.definition', 'app.certified.badge.award', 'app.certified.badge.response'],
  },
  {
    title: 'Social records and links',
    namespace: 'app.certified',
    types: [
      'app.certified.graph.follow',
      'app.certified.graph.entityFollow',
      'app.certified.feed.like',
      'app.certified.feed.repost',
      'app.certified.link.evm',
      'app.certified.signature.proof',
    ],
  },
]

/** All record types in documentation order. */
export const TYPE_ORDER = SECTIONS.flatMap(s => s.types)

export const typeName = (nsid: string, count = 1) => {
  const n = TYPE_NAMES[nsid]
  if (!n) return nsid
  return count === 1 ? n.singular : n.plural
}

const ACRONYMS = new Set(['uri', 'url', 'cid', 'did', 'evm', 'srs', 'lp', 'id', 'iframe', 'cel'])

/**
 * A property name as a label: the same words in sentence case, e.g.
 * `shortDescription` becomes "Short description" and `methodURI` "Method URI".
 */
export function propertyName(property: string) {
  const words = property
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_]+/)
    .filter(Boolean)
  return words
    .map((w, i) => {
      const lower = w.toLowerCase()
      if (ACRONYMS.has(lower)) return lower === 'iframe' ? (i === 0 ? 'Iframe' : 'iframe') : lower.toUpperCase()
      return i === 0 ? lower[0].toUpperCase() + lower.slice(1) : lower
    })
    .join(' ')
}
