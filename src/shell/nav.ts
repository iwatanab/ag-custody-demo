import {Bell, Home, type Icon, Lexicon, Search, Settings, TYPE_ICONS} from '#/components/icons'
import {typeName} from '#/lexicon'
import {type Place, placeOf} from '#/lib/nav'

export type NavItem = {key: Place; label: string; href: string; icon: Icon; match: (path: string) => boolean}

/**
 * The places in the app, for the signed-in account, in the order people reach
 * for them. Record-type entries use the documented names; the rest are AT
 * Protocol words (lexicons, profile) or plain interface words.
 */
export function navItems(viewer: string): NavItem[] {
  const items: Omit<NavItem, 'match'>[] = [
    {key: 'home', label: 'Home', href: '/', icon: Home},
    {key: 'search', label: 'Search', href: '/search', icon: Search},
    {key: 'notifications', label: 'Notifications', href: '/notifications', icon: Bell},
    {key: 'locations', label: typeName('app.certified.location', 2), href: '/locations', icon: TYPE_ICONS['app.certified.location']},
    {
      key: 'measurements',
      label: typeName('org.hypercerts.context.measurement', 2),
      href: '/measurements',
      icon: TYPE_ICONS['org.hypercerts.context.measurement'],
    },
    {
      key: 'collections',
      label: typeName('org.hypercerts.collection', 2),
      href: '/collections',
      icon: TYPE_ICONS['org.hypercerts.collection'],
    },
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
 * The five entries the phone bottom bar shows, as Bluesky's does: the four
 * ways in (when: Home, what: Search, where: Locations, who: Profile) and
 * what needs you (Notifications). docs/PRINCIPLES.md, 9 and 10.
 */
export const BOTTOM_BAR_KEYS: Place[] = ['home', 'search', 'locations', 'notifications', 'profile']

/** A count for a nav item, shown as a number (never colour alone); 30+ past thirty. */
export const badgeText = (n: number) => (n > 30 ? '30+' : String(n))
