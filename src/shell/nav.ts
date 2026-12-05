import {type Icon, Search, Settings, TYPE_ICONS, Account, Lexicon} from '#/components/icons'
import {typeName} from '#/lexicon'

export type NavItem = {key: string; label: string; href: string; icon: Icon; match: (path: string) => boolean}

/**
 * The places in the app. Record-type entries use the documented names;
 * the rest are AT Protocol words (accounts, lexicons) or plain verbs.
 */
export function navItems(viewer: string): NavItem[] {
  return [
    {
      key: 'activity',
      label: typeName('org.hypercerts.claim.activity', 2),
      href: '/',
      icon: TYPE_ICONS['org.hypercerts.claim.activity'],
      match: p => p === '/' || p.includes('/org.hypercerts.claim.activity/'),
    },
    {
      key: 'collections',
      label: typeName('org.hypercerts.collection', 2),
      href: '/collections',
      icon: TYPE_ICONS['org.hypercerts.collection'],
      match: p => p.startsWith('/collections') || p.includes('/org.hypercerts.collection/'),
    },
    {key: 'search', label: 'Search', href: '/search', icon: Search, match: p => p.startsWith('/search')},
    {
      key: 'accounts',
      label: 'Accounts',
      href: '/accounts',
      icon: Account,
      match: p => p.startsWith('/accounts') || (p.startsWith('/at/') && !p.startsWith(`/at/${viewer}`)),
    },
    {key: 'lexicons', label: 'Lexicons', href: '/lexicons', icon: Lexicon, match: p => p.startsWith('/lexicons')},
    {
      key: 'profile',
      label: typeName('app.certified.actor.profile'),
      href: `/at/${viewer}`,
      icon: TYPE_ICONS['app.certified.actor.profile'],
      match: p => p.startsWith(`/at/${viewer}`) && !p.includes('/org.hypercerts.claim.activity/'),
    },
    {key: 'settings', label: 'Settings', href: '/settings', icon: Settings, match: p => p.startsWith('/settings')},
  ]
}

/** The five entries the phone bottom bar shows, as Bluesky's does. */
export const BOTTOM_BAR_KEYS = ['activity', 'collections', 'search', 'lexicons', 'profile']
