/**
 * Which place in the app a path belongs to, so that exactly one navigation
 * item is current. Records route by their AT-URI (`/at/{did}/{collection}/{rkey}`);
 * activity claims and collections have places of their own whoever wrote
 * them, and every other record belongs with its account.
 */
export type Place = 'activity' | 'collections' | 'search' | 'accounts' | 'lexicons' | 'profile' | 'settings'

export function placeOf(path: string, viewer: string): Place | undefined {
  if (path === '/' || path.includes('/org.hypercerts.claim.activity/')) return 'activity'
  if (path.startsWith('/collections') || path.includes('/org.hypercerts.collection/')) return 'collections'
  if (path.startsWith('/search')) return 'search'
  if (path.startsWith('/lexicons')) return 'lexicons'
  if (path.startsWith('/settings')) return 'settings'
  if (path === `/at/${viewer}` || path.startsWith(`/at/${viewer}/`)) return 'profile'
  if (path.startsWith('/accounts') || path.startsWith('/at/')) return 'accounts'
  return undefined
}
