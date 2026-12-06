/**
 * Which place in the app a path belongs to, so that exactly one navigation
 * item is current (docs/PRINCIPLES.md, 9 to 12). Home is the reader's own:
 * what needs them and the work they are tied to. Explore holds the four ways
 * in (search, map, records by date, measurements) and collections. Chat holds
 * the reader's conversations, and Notifications everything written about
 * them. The signed-in account's own records belong with its profile; others'
 * locations, measurements and collections with Explore, where they are found.
 */
export type Place = 'home' | 'explore' | 'chat' | 'notifications' | 'profile' | 'settings' | 'lexicons'

/** The paths Explore's views live at, in the order its switcher shows them. */
export const EXPLORE_PATHS = ['/search', '/locations', '/timeline', '/measurements', '/collections']

export function placeOf(path: string, viewer: string): Place | undefined {
  if (path === '/') return 'home'
  if (path.startsWith('/notifications')) return 'notifications'
  if (path === '/messages' || path.startsWith('/messages/') || path.startsWith('/messages?')) return 'chat'
  if (EXPLORE_PATHS.some(p => path === p || path.startsWith(`${p}?`) || path.startsWith(`${p}/`))) return 'explore'
  if (path.startsWith('/lexicons')) return 'lexicons'
  if (path.startsWith('/settings')) return 'settings'
  if (path === `/at/${viewer}` || path.startsWith(`/at/${viewer}/`)) return 'profile'
  if (/\/(app\.certified\.location|org\.hypercerts\.context\.measurement|org\.hypercerts\.collection)\//.test(path)) return 'explore'
  return undefined
}
