/**
 * Which place in the app a path belongs to, so that exactly one navigation
 * item is current (docs/PRINCIPLES.md, 9 to 12). Home is the reader's own:
 * what needs them and the work they are tied to. Explore holds the four ways
 * in (search, map, records by date, measurements) and collections. Chat holds
 * the reader's conversations, and Notifications everything written about
 * them. The signed-in account's own records belong with its profile; others'
 * locations, measurements and collections with Explore, where they are found.
 */
import {isUnder, routes} from '#/lib/routes'

export type Place = 'home' | 'explore' | 'chat' | 'notifications' | 'profile' | 'settings' | 'lexicons'

/** The paths Explore's views live at, in the order its switcher shows them. */
export const EXPLORE_PATHS = [routes.search(), routes.map(), routes.byDate(), routes.measurements(), routes.collections()]

/** Record types found through Explore: another account's are opened from there. */
const EXPLORED = ['app.certified.location', 'org.hypercerts.context.measurement', 'org.hypercerts.collection']

export function placeOf(path: string, viewer: string): Place | undefined {
  if (path === routes.home()) return 'home'
  if (isUnder(path, routes.notifications())) return 'notifications'
  if (isUnder(path, routes.chat())) return 'chat'
  if (EXPLORE_PATHS.some(p => isUnder(path, p))) return 'explore'
  if (isUnder(path, routes.lexicons())) return 'lexicons'
  if (isUnder(path, routes.settings())) return 'settings'
  if (isUnder(path, routes.account(viewer))) return 'profile'
  if (EXPLORED.some(nsid => path.includes(`/${nsid}/`))) return 'explore'
  return undefined
}
