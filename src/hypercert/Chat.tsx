/**
 * The parts of a conversation, after Bluesky's chat (docs/PRINCIPLES.md, 5,
 * 6, 13 and 15): who is in it, a notice of who can read it, messages in
 * bubbles (yours on the right) grouped by day and by run, a record shared in
 * a message shown as the record it points at, and the box to write in. Each
 * message is a record in a space; its author and time are always there to
 * read, and colour never carries who wrote it alone.
 */
import {useState} from 'react'
import {Pressable, View} from 'react-native'

import {atoms as a, useGutters, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon} from '#/components/Button'
import {Close, Copy, Lock, Send, Trash} from '#/components/icons'
import {Input} from '#/components/Input'
import {Link} from '#/components/Link'
import {type MenuItem, MenuButton, useMenu} from '#/components/Menu'
import {useToast} from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {RecordChip} from '#/hypercert/RecordChip'
import {typeName} from '#/lexicon'
import {parseAtUri, type StrongRef} from '#/lib/at'
import {formatClock, formatDate, formatDay} from '#/lib/format'
import {routes} from '#/lib/routes'
import {authorOf, othersIn, runsOf, type Space, type SpaceInfo, type SpaceRecord} from '#/lib/spaces'
import {headline} from '#/lib/summary'
import {useChats} from '#/state/spaces'
import {type Store, useStore} from '#/state/store'

/** A conversation's name: the other members, by name. */
export function conversationTitle(space: SpaceInfo, store: Pick<Store, 'viewer' | 'displayName'>) {
  const others = othersIn(space, store.viewer)
  if (!others.length) return 'Only you'
  if (others.length <= 3) return others.map(store.displayName).join(', ')
  return `${others.slice(0, 2).map(store.displayName).join(', ')} and ${others.length - 2} others`
}

/** A message in a line, as a list previews it: its text, or the record it shares. */
export function preview(message: SpaceRecord, store: Pick<Store, 'get'>) {
  const text = String(message.value.text ?? '').trim()
  if (text) return text
  const shared = message.value.embed?.uri ? store.get(message.value.embed.uri) : undefined
  return shared ? `Shared ${typeName(parseAtUri(shared.uri).collection).toLowerCase()}: ${headline(shared)}` : 'Shared a record'
}

/** The other members' pictures: one, or two overlapping for a group. */
export function ConversationAvatar({space, size = 48}: {space: SpaceInfo; size?: number}) {
  const t = useTheme()
  const store = useStore()
  const others = othersIn(space, store.viewer)
  if (others.length <= 1) {
    const d = others[0] ?? store.viewer
    return <Avatar image={store.profile(d)?.value.avatar} size={size} colorKey={d} name={store.displayName(d)} />
  }
  const small = Math.round(size * 0.7)
  return (
    <View style={{width: size, height: size}}>
      {others.slice(0, 2).map((d, i) => (
        <View key={d} style={[a.absolute, a.rounded_full, i === 0 ? {top: 0, left: 0} : {bottom: 0, right: 0}, {borderWidth: 2, borderColor: t.atoms.bg.backgroundColor}]}>
          <Avatar image={store.profile(d)?.value.avatar} size={small} colorKey={d} name={store.displayName(d)} />
        </View>
      ))}
    </View>
  )
}

/**
 * Who can read a conversation, said once at its top (docs/PRINCIPLES.md, 5):
 * its members, and that a space gives access control, not encryption.
 */
export function MembersNotice({space, first}: {space: Pick<SpaceInfo, 'members'>; first?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[gutters, a.py_lg, a.gap_sm, a.align_center]}>
      <View style={[a.flex_row, a.flex_wrap, a.justify_center, a.gap_xs]}>
        {space.members.map(d => (
          <Link
            key={d}
            to={routes.account(d)}
            label={d === store.viewer ? 'You' : store.displayName(d)}
            style={[a.flex_row, a.align_center, a.gap_xs, a.rounded_full, a.px_sm, a.py_2xs, t.atoms.bg_contrast_25]}>
            <Avatar image={store.profile(d)?.value.avatar} size={20} colorKey={d} name={store.displayName(d)} />
            <Text style={[a.text_sm, a.font_medium]}>{d === store.viewer ? 'You' : store.displayName(d)}</Text>
          </Link>
        ))}
      </View>
      <View style={[a.flex_row, a.gap_xs, a.align_start, {maxWidth: 420}]}>
        <Lock size="xs" style={[t.atoms.text_contrast_medium, {marginTop: 3}]} />
        <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium, a.text_center]}>
          {first ? 'Your first message starts the conversation. ' : ''}Only these members can read it. Each message is a record in a space on its writer’s PDS; it is not encrypted,
          so the members’ PDS hosts can read it too.
        </Text>
      </View>
    </View>
  )
}

/** On phones a long press opens a message's menu; on the web its "⋯" button does, so the bubble is plain. */
const Hold: typeof Pressable = (IS_WEB ? View : Pressable) as typeof Pressable

function Bubble({message, mine, showMenu}: {message: SpaceRecord; mine: boolean; showMenu: boolean}) {
  const t = useTheme()
  const store = useStore()
  const chats = useChats()
  const toast = useToast()
  const {open} = useMenu()
  const text = String(message.value.text ?? '')
  const embed = message.value.embed as StrongRef | undefined
  const author = authorOf(message)
  const items: MenuItem[] = [
    ...(text && IS_WEB && typeof navigator !== 'undefined' && navigator.clipboard
      ? [{label: 'Copy text', icon: Copy, onPress: () => navigator.clipboard.writeText(text).then(() => toast.show('Text copied'))}]
      : []),
    ...(mine
      ? [
          {
            label: 'Delete message',
            icon: Trash,
            destructive: true,
            onPress: () => {
              const cp = chats.checkpoint()
              chats.remove(message.uri)
              toast.show('Message deleted', {label: 'Undo', onPress: () => chats.revert(cp, [message.uri])})
            },
          },
        ]
      : []),
  ]
  const label = `${mine ? 'You' : store.displayName(author)}, ${formatDate(String(message.value.createdAt), true)}: ${text}`
  return (
    <View style={[a.flex_row, a.align_center, a.gap_2xs, mine ? a.justify_end : a.justify_start]}>
      {mine && showMenu && items.length ? <MenuButton label="More for this message" items={items} /> : null}
      <View style={[a.gap_2xs, mine ? a.align_end : a.align_start, {maxWidth: '82%'}]}>
        {text ? (
          <Hold
            accessibilityLabel={label}
            onLongPress={IS_WEB || !items.length ? undefined : () => open({label: 'More for this message', items})}
            style={[
              a.px_md,
              a.py_sm,
              {borderRadius: 18},
              mine ? {backgroundColor: tones(t).primarySolid, borderBottomRightRadius: 6} : [t.atoms.bg_contrast_50, {borderBottomLeftRadius: 6}],
            ]}>
            <Text selectable style={[a.text_md, a.leading_snug, mine ? {color: t.palette.white} : t.atoms.text]}>
              {text}
            </Text>
          </Hold>
        ) : null}
        {embed?.uri ? <RecordChip value={embed} /> : null}
      </View>
    </View>
  )
}

/** A conversation's messages: by day, then by runs of one author, yours on the right. */
export function Messages({space}: {space: Space}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const group = space.members.length > 2
  const runs = runsOf(space.records)
  let day = ''
  return (
    <View style={[gutters, a.gap_md, a.pb_lg]}>
      {runs.map(run => {
        const mine = run.author === store.viewer
        const last = run.messages[run.messages.length - 1]
        const heading = run.day !== day ? formatDay(String(last.value.createdAt)) : undefined
        day = run.day
        return (
          <View key={run.messages[0].uri} style={[a.gap_2xs]}>
            {heading ? (
              <Text accessibilityRole="header" style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium, a.text_center, a.py_sm]}>
                {heading}
              </Text>
            ) : null}
            <View style={[a.flex_row, a.gap_sm, mine ? a.justify_end : a.justify_start]}>
              {!mine && group ? (
                <Link to={routes.account(run.author)} label={store.displayName(run.author)} style={[a.rounded_full, a.self_end]}>
                  <Avatar image={store.profile(run.author)?.value.avatar} size={28} colorKey={run.author} name={store.displayName(run.author)} />
                </Link>
              ) : null}
              <View style={[a.flex_1, a.gap_2xs]}>
                {!mine && group ? <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{store.displayName(run.author)}</Text> : null}
                {run.messages.map(m => (
                  <Bubble key={m.uri} message={m} mine={mine} showMenu />
                ))}
                <Text style={[a.text_xs, t.atoms.text_contrast_medium, mine ? a.text_right : a.text_left]}>{formatClock(String(last.value.createdAt))}</Text>
              </View>
            </View>
          </View>
        )
      })}
    </View>
  )
}

/** The box to write a message in, with the record being shared, if any; Enter sends on the web. */
export function Composer({onSend, shared, onUnshare}: {onSend: (text: string) => void; shared?: StrongRef; onUnshare?: () => void}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const [text, setText] = useState('')
  const ready = text.trim().length > 0 || !!shared
  const send = () => {
    if (!ready) return
    onSend(text.trim())
    setText('')
  }
  return (
    <View style={[gutters, a.py_sm, a.gap_sm, a.border_t, t.atoms.border_contrast_low, t.atoms.bg]}>
      {shared ? (
        <View style={[a.flex_row, a.align_center, a.gap_sm]}>
          <View style={[a.flex_1, {minWidth: 0}]}>
            <RecordChip value={shared} />
          </View>
          <Button label="Do not share this record" variant="ghost" color="secondary" size="small" shape="round" onPress={onUnshare}>
            <ButtonIcon icon={Close} />
          </Button>
        </View>
      ) : null}
      <View style={[a.flex_row, a.align_end, a.gap_sm]}>
        <View style={[a.flex_1]}>
          <Input
            label="Message"
            placeholder="Write a message"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            style={[{minHeight: 0, maxHeight: 132}]}
            onKeyPress={(e: any) => {
              if (IS_WEB && e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
        </View>
        <Button label="Send message" color="primary" size="large" shape="round" disabled={!ready} onPress={send}>
          <ButtonIcon icon={Send} />
        </Button>
      </View>
    </View>
  )
}

/** Where a conversation's composer sits: kept in view at the bottom, above the tab bar. */
export const composerDock = (footerHeight: number) => web({position: 'sticky', bottom: footerHeight, zIndex: 5})
