import {Home, type Icon, Lexicon, Search, Settings, TYPE_ICONS} from '#/components/icons'
import {typeName} from '#/lexicon'
import {type Place, placeOf} from '#/lib/nav'

export type NavItem = {key: Place; label: string; href: string; icon: Icon; match: (path: string) => boolean}

/**
 * The places in the app, for the signed-in account (docs/PRINCIPLES.md, 9 to
 * 12): Home (what needs you and your work), Explore (the four ways in, over
 * any scope) and your profile, then Settings and Lexicons. The same for every
 * account.
 */
export function navItems(viewer: string): NavItem[] {
  const items: Omit<NavItem, 'match'>[] = [
    {key: 'home', label: 'Home', href: '/', icon: Home},
    {key: 'explore', label: 'Explore', href: '/search', icon: Search},
    {
      key: 'profile',
      label: typeName('app.certified.actor.profile'),
      href: `/at/${viewer}`,
      icon: TYPE_ICONS['app.certified.actor.profile'],
    },
    {key: 'settings', label: 'Settings', href: '/settings', icon: Settings},
    {key: 'lexicons', label: 'Lexicons', href: '/lexicons', icon: Lexicon},
  ]
  return items.map(item => ({...item, match: (p: string) => placeOf(p, viewer) === item.key}))
}

/** Places the left nav leaves to the drawer, Settings and the right rail. */
export const DRAWER_ONLY: Place[] = ['lexicons']

/**
 * The phone tab bar: you (Home, with what needs your answer counted on it),
 * the network (Explore) and your profile. A map or a measurement chart is a
 * view of Explore, not a tab, because not all work has a place or a number.
 */
export const BOTTOM_BAR_KEYS: Place[] = ['home', 'explore', 'profile']

/** A count for a nav item, shown as a number (never colour alone); 30+ past thirty. */
export const badgeText = (n: number) => (n > 30 ? '30+' : String(n))
