/**
 * The navigation items, the same for every account: where each place's
 * link goes (src/lib/routes.ts), its icon, and which places the phone's tab
 * bar holds. Which place a path belongs to is src/lib/nav.ts.
 */
import {Bell, Chat, Home, type Icon, Lexicon, Search, Settings, TYPE_ICONS} from '#/components/icons'
import {typeName} from '#/lexicon'
import {type Place, placeOf} from '#/lib/nav'
import {routes} from '#/lib/routes'

export type NavItem = {key: Place; label: string; href: string; icon: Icon; match: (path: string) => boolean}

/**
 * The places in the app, for the signed-in account (docs/PRINCIPLES.md, 9 to
 * 12): Home (what needs you and your work), Explore (the four ways in, over
 * any scope), Chat (your conversations, in spaces only their members read),
 * Notifications (everything written about you and your records) and your
 * profile, then Settings and Lexicons. The same for every account.
 */
export function navItems(viewer: string): NavItem[] {
  const items: Omit<NavItem, 'match'>[] = [
    {key: 'home', label: 'Home', href: routes.home(), icon: Home},
    {key: 'explore', label: 'Explore', href: routes.search(), icon: Search},
    {key: 'chat', label: 'Chat', href: routes.chat(), icon: Chat},
    {key: 'notifications', label: 'Notifications', href: routes.notifications(), icon: Bell},
    {key: 'profile', label: typeName('app.certified.actor.profile'), href: routes.account(viewer), icon: TYPE_ICONS['app.certified.actor.profile']},
    {key: 'settings', label: 'Settings', href: routes.settings(), icon: Settings},
    {key: 'lexicons', label: 'Lexicons', href: routes.lexicons(), icon: Lexicon},
  ]
  return items.map(item => ({...item, match: (p: string) => placeOf(p, viewer) === item.key}))
}

/** Places the left nav leaves to the drawer, Settings and the right rail. */
export const DRAWER_ONLY: Place[] = ['lexicons']

/**
 * The phone tab bar, in Bluesky's order: you (Home, with what needs your
 * answer counted on it), the network (Explore), your conversations (Chat,
 * counting those with unread messages), what is new about you
 * (Notifications, counting it) and your profile. A map or a measurement chart
 * is a view of Explore, not a tab, because not all work has a place or a
 * number.
 */
export const BOTTOM_BAR_KEYS: Place[] = ['home', 'explore', 'chat', 'notifications', 'profile']
