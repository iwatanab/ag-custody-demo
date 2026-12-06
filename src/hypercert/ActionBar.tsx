/**
 * The controls under every record, as under a post in Bluesky: write a record
 * about it (with how many there are), repost, like, and a menu for the rest.
 * Like and repost are one press each and undone by the same press; the menu
 * holds edit, delete, follow, copy and the lexicon.
 */
import {useState} from 'react'
import {Platform, Pressable, View} from 'react-native'
import * as Clipboard from 'expo-clipboard'
import {usePathname, useRouter} from 'expo-router'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Chat, Copy, EntityFollow, type Icon, Lexicon, Like, LinkIcon, Pencil, Reply, Repost, Trash} from '#/components/icons'
import {type MenuItem, MenuButton} from '#/components/Menu'
import {useToast} from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {ENTITY_FOLLOW, LIKE, mineAbout, recordsAbout, REPOST, togglePointer} from '#/hypercert/social'
import {typeName} from '#/lexicon'
import {type AtRecord, lexiconHref, parseAtUri, recordHref} from '#/lib/at'
import {useStore} from '#/state/store'

function Control({
  label,
  icon: Glyph,
  count,
  active,
  color,
  solid,
  onPress,
}: {
  label: string
  icon: Icon
  count?: number
  active?: boolean
  color?: string
  solid?: boolean
  onPress: () => void
}) {
  const t = useTheme()
  const ink = active && color ? color : (t.atoms.text_contrast_medium.color as string)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={active}
      onPress={onPress}
      hitSlop={6}
      style={({hovered, pressed}: any) => [
        a.flex_row,
        a.align_center,
        a.gap_xs,
        a.rounded_full,
        {minHeight: 32, paddingHorizontal: 6, marginLeft: -6},
        (hovered || pressed) && t.atoms.bg_contrast_50,
      ]}>
      <Glyph size="md" style={{color: ink}} solid={solid && active} />
      {count ? <Text style={[a.text_sm, a.font_medium, {color: ink, minWidth: 8}]}>{count}</Text> : null}
    </Pressable>
  )
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function ActionBar({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  // An earlier version is history: nothing can be done to it.
  if (store.get(record.uri)?.cid !== record.cid) return null
  const {repo, collection} = parseAtUri(record.uri)
  const own = repo === store.viewer
  const type = typeName(collection).toLowerCase()
  const about = recordsAbout(store, record.uri)
  const likes = recordsAbout(store, record.uri, LIKE).length
  const reposts = recordsAbout(store, record.uri, REPOST).length
  const liked = !!mineAbout(store, LIKE, record.uri)
  const reposted = !!mineAbout(store, REPOST, record.uri)
  const followed = !!mineAbout(store, ENTITY_FOLLOW, record.uri)
  const byOthers = about.filter(r => parseAtUri(r.uri).repo !== store.viewer).length

  const remove = () => {
    const cp = store.checkpoint()
    store.deleteRecord(record.uri)
    setConfirming(false)
    if (pathname.startsWith(recordHref(record.uri))) {
      if (router.canGoBack()) router.back()
      else router.replace(`/at/${store.viewer}` as never)
    }
    toast.show(`${typeName(collection)} deleted`, {label: 'Undo', onPress: () => store.revert(cp, [record.uri])})
  }
  const copy = (text: string, what: string) =>
    Clipboard.setStringAsync(text)
      .then(() => toast.show(`${what} copied`))
      .catch(() => toast.show(`This browser did not allow copying the ${what.toLowerCase()}`))

  const items: MenuItem[] = []
  if (own) items.push({label: `Edit ${type}`, icon: Pencil, onPress: () => router.push(`${recordHref(record.uri)}/edit` as never)})
  if (!own)
    items.push({
      label: followed ? `Unfollow this ${type}` : `Follow this ${type}`,
      icon: EntityFollow,
      onPress: () => {
        const now = togglePointer(store, ENTITY_FOLLOW, record)
        toast.show(now ? `You follow this ${type}` : `You no longer follow this ${type}`)
      },
    })
  if (IS_WEB && Platform.OS === 'web') items.push({label: 'Copy link', icon: LinkIcon, onPress: () => copy(window.location.origin + recordHref(record.uri), 'Link')})
  items.push({label: 'Send in a message', icon: Chat, onPress: () => router.push(`/messages?share=${encodeURIComponent(record.uri)}` as never)})
  items.push({label: 'Copy AT-URI', icon: Copy, onPress: () => copy(record.uri, 'AT-URI')})
  items.push({label: 'View the lexicon', icon: Lexicon, onPress: () => router.push(lexiconHref(collection) as never)})
  if (own) items.push({label: `Delete ${type}`, icon: Trash, destructive: true, onPress: () => (byOthers ? setConfirming(true) : remove())})

  return (
    <View style={[a.gap_sm]}>
      <View style={[a.flex_row, a.align_center, a.justify_between, {maxWidth: 340}]}>
        <Control
          label={`Write a record about this${about.length ? ` (${plural(about.length, 'record')} about it)` : ''}`}
          icon={Reply}
          count={about.length}
          onPress={() => router.push(`/new?about=${encodeURIComponent(record.uri)}` as never)}
        />
        <Control
          label={`${reposted ? 'Undo repost' : 'Repost'}${reposts ? ` (${plural(reposts, 'repost')})` : ''}`}
          icon={Repost}
          count={reposts}
          active={reposted}
          color={tones(t).repost}
          onPress={() => togglePointer(store, REPOST, record)}
        />
        <Control
          label={`${liked ? 'Unlike' : 'Like'}${likes ? ` (${plural(likes, 'like')})` : ''}`}
          icon={Like}
          count={likes}
          active={liked}
          solid
          color={tones(t).like}
          onPress={() => togglePointer(store, LIKE, record)}
        />
        <MenuButton label={`More for this ${type}`} items={items} size="tiny" />
      </View>
      {confirming && (
        <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_medium]}>
          <Text style={[a.text_md, a.font_semi_bold]}>Delete this {type}?</Text>
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            {plural(byOthers, 'record')} by other accounts reference it. They stay in their repos and will show it as not found.
          </Text>
          <View style={[a.flex_row, a.gap_sm]}>
            <Button label={`Delete ${type}`} size="small" color="negative" onPress={remove}>
              <ButtonIcon icon={Trash} />
              <ButtonText>Delete</ButtonText>
            </Button>
            <Button label="Keep it" size="small" color="secondary" onPress={() => setConfirming(false)}>
              <ButtonText>Keep it</ButtonText>
            </Button>
          </View>
        </View>
      )}
    </View>
  )
}
