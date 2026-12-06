/**
 * What each demo account finds when it signs in, checked by
 * tests/everyone.test.ts. Every account in data.mjs needs an entry, so the
 * demo keeps covering every way an account takes part: doing the work,
 * contributing, measuring, evaluating, gathering, funding and following.
 * Adding an account means saying here what its experience is. The app's
 * code never reads this file.
 *
 * Keyed by handle:
 * - waiting: records waiting for the account's answer, counted by type.
 * - ties: how its Home ties it to work (src/lib/involvement.ts), exactly.
 * - aboutAuthors: how many accounts wrote about it or its records.
 * - uses: how many records only use its records (a tag, a location).
 * - rejected: how many records it has rejected.
 * - chats: the conversations it is a member of (atproto spaces only members
 *   read), and how many hold messages it has not read: others' messages after
 *   its own last one there.
 */
export const expected = {
  // Does the work: his claims, his fields, and every evaluation of them waits on him.
  'kenhenderson.test': {
    waiting: {'org.hypercerts.context.evaluation': 11},
    ties: ['wrote', 'following'],
    aboutAuthors: 7,
    uses: 0,
    rejected: 1,
    chats: {conversations: 6, unread: 2},
  },
  // Clearinghouse: evaluates boundaries and periods; its tags are used, never answered.
  'parcelmark.test': {waiting: {}, ties: ['about'], aboutAuthors: 1, uses: 8, rejected: 0, chats: {conversations: 1, unread: 1}},
  // Quantification: measures and evaluates, follows the work it quantifies.
  'loamline.test': {waiting: {}, ties: ['about', 'following'], aboutAuthors: 2, uses: 1, rejected: 0, chats: {conversations: 2, unread: 2}},
  // Verification body: evaluates the year and one measurement.
  'halvard.test': {waiting: {}, ties: ['about'], aboutAuthors: 1, uses: 0, rejected: 0, chats: {conversations: 2, unread: 1}},
  // Laboratory: measures the fields and is named in the claim its cores serve.
  'loessandlime.test': {waiting: {'org.hypercerts.claim.activity': 1}, ties: ['contributed', 'about'], aboutAuthors: 1, uses: 0, rejected: 0, chats: {conversations: 1, unread: 1}},
  // Cost-share program: evaluates one claim and funds it.
  'willowbend.test': {waiting: {}, ties: ['about', 'funded'], aboutAuthors: 0, uses: 0, rejected: 0, chats: {conversations: 1, unread: 1}},
  // Cooperative: runs a premium collection, funds a claim, contributed to another and measured
  // for it (named in the doer's measurements), follows the work.
  'cardinalvalley.test': {
    waiting: {'org.hypercerts.claim.activity': 1},
    ties: ['wrote', 'contributed', 'about', 'named', 'gathered', 'funded', 'following'],
    aboutAuthors: 1,
    uses: 0,
    rejected: 0,
    chats: {conversations: 1, unread: 0},
  },
  // Advisor: named in the claim she planned, evaluates it, follows the farm.
  'mayaortiz.test': {waiting: {'org.hypercerts.claim.activity': 1}, ties: ['contributed', 'about', 'following'], aboutAuthors: 1, uses: 0, rejected: 0, chats: {conversations: 1, unread: 0}},
}
