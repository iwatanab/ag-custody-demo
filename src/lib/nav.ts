/**
 * Which place in the app a path belongs to, so that exactly one navigation
 * item is current. Records route by their AT-URI (`/at/{did}/{collection}/{rkey}`):
 * activity claims and collections have places of their own whoever wrote
 * them, as do locations and measurements; the signed-in account's other
 * records belong with its profile.
 */
export type Place = 'activity' | 'locations' | 'measurements' | 'notifications' | 'collections' | 'search' | 'lexicons' | 'profile' | 'settings'

export function placeOf(path: string, viewer: string): Place | undefined {
  if (path === '/' || path.includes('/org.hypercerts.claim.activity/')) return 'activity'
  if (path.startsWith('/notifications')) return 'notifications'
  if (path.startsWith('/locations') || path.includes('/app.certified.location/')) return 'locations'
  if (path.startsWith('/measurements') || path.includes('/org.hypercerts.context.measurement/')) return 'measurements'
  if (path.startsWith('/collections') || path.includes('/org.hypercerts.collection/')) return 'collections'
  if (path.startsWith('/search')) return 'search'
  if (path.startsWith('/lexicons')) return 'lexicons'
  if (path.startsWith('/settings')) return 'settings'
  if (path === `/at/${viewer}` || path.startsWith(`/at/${viewer}/`)) return 'profile'
  return undefined
}
