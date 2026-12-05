/**
 * Which place in the app a path belongs to, so that exactly one navigation
 * item is current. Places follow what people come to do (docs/UX.md, section
 * 4): Home, Search, Notifications, Locations, Measurements, Collections and
 * their Profile. Records route by their AT-URI (`/at/{did}/{collection}/{rkey}`):
 * locations, measurements and collections have places of their own whoever
 * wrote them; the signed-in account's other records belong with its profile.
 */
export type Place = 'home' | 'search' | 'notifications' | 'locations' | 'measurements' | 'collections' | 'profile' | 'settings' | 'lexicons'

export function placeOf(path: string, viewer: string): Place | undefined {
  if (path === '/') return 'home'
  if (path.startsWith('/notifications')) return 'notifications'
  if (path.startsWith('/locations') || path.includes('/app.certified.location/')) return 'locations'
  if (path.startsWith('/measurements') || path.includes('/org.hypercerts.context.measurement/')) return 'measurements'
  if (path.startsWith('/collections') || path.includes('/org.hypercerts.collection/')) return 'collections'
  if (path.startsWith('/search')) return 'search'
  if (path.startsWith('/lexicons')) return 'lexicons'
  if (path.startsWith('/settings')) return 'settings'
  if (path.startsWith('/timeline')) return 'profile'
  if (path === `/at/${viewer}` || path.startsWith(`/at/${viewer}/`)) return 'profile'
  return undefined
}
