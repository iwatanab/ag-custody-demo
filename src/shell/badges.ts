/**
 * What the nav counts (docs/PRINCIPLES.md, 12 and 17): on Home, what waits for
 * your answer; on Chat, conversations with messages you have not read; on
 * Notifications, what was written about you since you last looked. Each
 * count is also said in the item's name, so it never rests on the badge alone.
 */
import {useMemo} from 'react'

import {useWaitingCount} from '#/hypercert/Responses'
import {type Place} from '#/lib/nav'
import {unseen} from '#/lib/notifications'
import {useChats} from '#/state/spaces'
import {useStore} from '#/state/store'

export function useNavBadges(): Partial<Record<Place, number>> {
  const store = useStore()
  const chats = useChats()
  const waiting = useWaitingCount()
  const fresh = useMemo(() => unseen(store.inbound(), store.seenAt).length, [store])
  return {home: waiting, chat: chats.unreadConversations, notifications: fresh}
}

/** A nav item's name with its count in words: "Home, 3 waiting for your answer". */
export function badgeLabel(key: Place, label: string, count = 0) {
  if (!count) return label
  if (key === 'home') return `${label}, ${count} waiting for your answer`
  if (key === 'chat') return `${label}, ${count} unread ${count === 1 ? 'conversation' : 'conversations'}`
  if (key === 'notifications') return `${label}, ${count} new`
  return label
}
