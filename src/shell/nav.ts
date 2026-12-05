import {Bell, type Icon, Lexicon, Search, Settings, TYPE_ICONS} from '#/components/icons'
import {typeName} from '#/lexicon'
import {type Place, placeOf} from '#/lib/nav'

export type NavItem = {key: Place; label: string; href: string; icon: Icon; match: (path: string) => boolean}

/**
 * The places in the app, for the signed-in account. Record-type entries use
 * the documented names; the rest are AT Protocol words (lexicons, profile) or
 * plain interface words.
 */
export function navItems(viewer: string): NavItem[] {
  const items: Omit<NavItem, 'match'>[] = [
    {
      key: 'activity',
      label: typeName('org.hypercerts.claim.activity', 2),
      href: '/',
      icon: TYPE_ICONS['org.hypercerts.claim.activity'],
    },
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
    {key: 'search', label: 'Search', href: '/search', icon: Search},
    {key: 'lexicons', label: 'Lexicons', href: '/lexicons', icon: Lexicon},
    {
      key: 'profile',
      label: typeName('app.certified.actor.profile'),
      href: `/at/${viewer}`,
      icon: TYPE_ICONS['app.certified.actor.profile'],
    },
    {key: 'settings', label: 'Settings', href: '/settings', icon: Settings},
  ]
  return items.map(item => ({...item, match: (p: string) => placeOf(p, viewer) === item.key}))
}

/** The five entries the phone bottom bar shows, as Bluesky's does. */
export const BOTTOM_BAR_KEYS: Place[] = ['activity', 'locations', 'measurements', 'notifications', 'profile']

/** A count for a nav item, shown as a number (never colour alone); 30+ past thirty. */
export const badgeText = (n: number) => (n > 30 ? '30+' : String(n))
