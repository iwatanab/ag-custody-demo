/**
 * Chat (docs/PRINCIPLES.md, 5, 13 and 15), after Bluesky's: your
 * conversations, the most recently active first, each with the last message
 * and whether you have read it; a conversation; and a new one. Every
 * conversation is an atproto space that only its members can read, and each
 * screen says so. A record can be shared into a conversation from its menu
 * (`?share=`), the way a post is sent in a message: the conversation is about
 * the work, and the record stays where it is.
 */
import {useEffect, useMemo, useRef, useState} from 'react'
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, View} from 'react-native'
import {Redirect, useLocalSearchParams, useRouter} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Check, Lock, Plus, Search as SearchIcon} from '#/components/icons'
import {Input} from '#/components/Input'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {Composer, composerDock, ConversationAvatar, conversationTitle, MembersNotice, Messages, preview} from '#/hypercert/Chat'
import {RecordChip} from '#/hypercert/RecordChip'
import {typeName} from '#/lexicon'
import {isAtUri, isDid, parseAtUri, type StrongRef} from '#/lib/at'
import {formatDate, formatRelative} from '#/lib/format'
import {routes} from '#/lib/routes'
import {authorOf, CHAT, lastMessage, type Space, spaceUri} from '#/lib/spaces'
import {useShellLayout} from '#/state/shell'
import {useChats} from '#/state/spaces'
import {useStore} from '#/state/store'

/** The record a `?share=` parameter names, as a strong reference, if it is a public record. */
function useShared(param?: string): StrongRef | undefined {
  const store = useStore()
  if (!param || !isAtUri(param)) return undefined
  const record = store.get(param)
  return record ? {uri: record.uri, cid: record.cid} : undefined
}

function Privacy() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[gutters, a.py_lg, a.flex_row, a.gap_sm, a.align_start]}>
      <Lock size="sm" style={[t.atoms.text_contrast_medium, {marginTop: 2}]} />
      <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
        Each conversation is an atproto space: only its members can read it. Messages are kept on each writer’s PDS and are not encrypted.
      </Text>
    </View>
  )
}

function ConversationRow({space, share, first}: {space: Space; share?: StrongRef; first: boolean}) {
  const t = useTheme()
  const store = useStore()
  const chats = useChats()
  const gutters = useGutters([0, 'base'])
  const last = lastMessage(space)
  const unread = chats.unread(space).length
  const title = conversationTitle(space, store)
  const by = last ? authorOf(last) : undefined
  const prefix = !last ? '' : by === store.viewer ? 'You: ' : space.members.length > 2 ? `${store.displayName(by!)}: ` : ''
  const at = last ? String(last.value.createdAt) : space.createdAt
  return (
    <Link
      to={routes.conversation(space, {share: share?.uri})}
      label={`${title}${unread ? `, ${unread} unread` : ''}${last ? `: ${prefix}${preview(last, store)}` : ''}`}
      style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <ConversationAvatar space={space} />
      <View style={[a.flex_1, a.gap_2xs, {minWidth: 0}]}>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Text style={[a.flex_1, a.text_md, unread ? a.font_bold : a.font_semi_bold]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} accessibilityLabel={formatDate(at)}>
            {formatRelative(at)}
          </Text>
        </View>
        <View style={[a.flex_row, a.align_center, a.gap_sm]}>
          <Text style={[a.flex_1, a.text_sm, a.leading_snug, unread ? [a.font_medium, t.atoms.text] : t.atoms.text_contrast_medium]} numberOfLines={2}>
            {last ? `${prefix}${preview(last, store)}` : 'No messages yet'}
          </Text>
          {unread ? <View accessibilityLabel="Unread" style={[a.rounded_full, {width: 10, height: 10, backgroundColor: tones(t).primarySolid}]} /> : null}
        </View>
      </View>
    </Link>
  )
}

export function ChatListScreen() {
  const t = useTheme()
  const store = useStore()
  const chats = useChats()
  const router = useRouter()
  const {gtMobile} = useBreakpoints()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{share?: string}>()
  const shared = useShared(params.share)
  const sharedRecord = shared ? store.get(shared.uri) : undefined
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{shared ? 'Send in a message' : 'Chat'}</Layout.Header.TitleText>
        </Layout.Header.Content>
        {gtMobile ? (
          <Layout.Header.Action>
            <Button label="New chat" size="small" color="primary" onPress={() => router.push(routes.newChat({share: shared?.uri}))}>
              <ButtonIcon icon={Plus} />
              <ButtonText>New chat</ButtonText>
            </Button>
          </Layout.Header.Action>
        ) : (
          <Layout.Header.Slot>
            <Button label="New chat" size="small" color="primary" shape="round" onPress={() => router.push(routes.newChat({share: shared?.uri}))}>
              <ButtonIcon icon={Plus} />
            </Button>
          </Layout.Header.Slot>
        )}
      </Layout.Header.Outer>
      <Layout.Content>
        {sharedRecord ? (
          <View style={[gutters, a.py_md, a.gap_sm, a.border_b, t.atoms.border_contrast_low, t.atoms.bg_contrast_25]}>
            <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
              {`Choose a conversation to share this ${typeName(parseAtUri(sharedRecord.uri).collection).toLowerCase()} in.`}
            </Text>
            <RecordChip value={shared!} />
            <Link to={routes.chat()} label="Cancel sharing" style={[a.self_start, a.py_xs]}>
              <Text style={[a.text_sm, a.font_medium, {color: tones(t).link}]}>Cancel</Text>
            </Link>
          </View>
        ) : null}
        {chats.conversations.length ? (
          chats.conversations.map((s, i) => <ConversationRow key={s.uri} space={s} share={shared} first={i === 0} />)
        ) : (
          <View style={[gutters, a.py_2xl, a.gap_md]}>
            <Text style={[a.text_xl, a.font_bold]}>No conversations yet</Text>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>Start one with any account on the network.</Text>
            <Button label="New chat" size="small" color="secondary" style={[a.self_start]} onPress={() => router.push(routes.newChat())}>
              <ButtonText>New chat</ButtonText>
            </Button>
          </View>
        )}
        <Privacy />
      </Layout.Content>
    </Layout.Screen>
  )
}

/** Keeps the end of a conversation in view on the web, where the page scrolls: on open, and when a message arrives. */
function useStayAtEnd(count: number) {
  useEffect(() => {
    if (!IS_WEB) return
    const end = () => window.scrollTo({top: document.documentElement.scrollHeight})
    // Again once pictures and fonts have settled the page's height.
    const frame = requestAnimationFrame(end)
    const later = [250, 800].map(ms => setTimeout(end, ms))
    return () => {
      cancelAnimationFrame(frame)
      later.forEach(clearTimeout)
    }
  }, [count])
}

/** The height of a conversation's header and composer, which the messages leave room for. */
const CHROME = 52 + 76

/** A conversation's layout: the page scrolls on the web with the composer kept in view; on phones the list scrolls above it. */
function ConversationFrame({header, children, composer}: {header: React.ReactNode; children: React.ReactNode; composer: React.ReactNode}) {
  const t = useTheme()
  const {footerHeight} = useShellLayout()
  const scroller = useRef<any>(null)
  if (IS_WEB) {
    return (
      <Layout.Screen>
        {header}
        <Layout.Content>
          {/* At least a screen tall, so a short conversation still has its composer at the bottom. */}
          <View style={web({minHeight: `calc(100dvh - ${CHROME + footerHeight}px)`})}>{children}</View>
          <View style={composerDock(footerHeight)}>{composer}</View>
        </Layout.Content>
      </Layout.Screen>
    )
  }
  return (
    <Layout.Screen>
      {header}
      <KeyboardAvoidingView style={[a.flex_1]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroller} style={[a.flex_1]} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroller.current?.scrollToEnd({animated: false})}>
          {children}
        </ScrollView>
        <View style={[t.atoms.bg, {marginBottom: footerHeight}]}>{composer}</View>
      </KeyboardAvoidingView>
    </Layout.Screen>
  )
}

export function ConversationScreen() {
  const store = useStore()
  const chats = useChats()
  const router = useRouter()
  const params = useLocalSearchParams<{authority: string; key: string; share?: string}>()
  const uri = spaceUri(String(params.authority), CHAT, String(params.key))
  const space = chats.get(uri)
  const shared = useShared(params.share)
  const count = space?.records.length ?? 0
  const markRead = chats.markRead
  useEffect(() => {
    if (space) markRead(space)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri, count])
  useStayAtEnd(count)
  const others = space ? space.members.filter(m => m !== store.viewer) : []
  const header = (
    <Layout.Header.Outer>
      <Layout.Header.BackButton />
      <Layout.Header.Content>
        <Layout.Header.TitleText>{space ? conversationTitle(space, store) : 'Conversation'}</Layout.Header.TitleText>
        {space ? <Layout.Header.SubtitleText>{others.length === 1 ? `@${store.handle(others[0])}` : `${space.members.length} members`}</Layout.Header.SubtitleText> : null}
      </Layout.Header.Content>
      <Layout.Header.Slot />
    </Layout.Header.Outer>
  )
  if (!space) {
    // Said the same way whether the space does not exist or the viewer is not a member of it.
    return (
      <Layout.Screen>
        {header}
        <Layout.Content>
          <NotFound />
        </Layout.Content>
      </Layout.Screen>
    )
  }
  return (
    <ConversationFrame
      header={header}
      composer={
        <Composer
          shared={shared}
          onUnshare={() => router.setParams({share: undefined} as never)}
          onSend={text => {
            chats.send(space, text, shared)
            if (shared) router.setParams({share: undefined} as never)
          }}
        />
      }>
      <MembersNotice space={space} />
      <Messages space={space} />
    </ConversationFrame>
  )
}

function NotFound() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  return (
    <View style={[gutters, a.py_2xl, a.gap_sm]}>
      <Text style={[a.text_xl, a.font_bold]}>Conversation not found</Text>
      <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>It does not exist, or you are not one of its members.</Text>
      <Link to={routes.chat()} label="Your conversations" style={[a.self_start, a.py_xs]}>
        <Text style={[a.text_md, a.font_medium, {color: tones(t).link}]}>Your conversations</Text>
      </Link>
    </View>
  )
}

function Pick({did, selected, onToggle}: {did: string; selected: boolean; onToggle: () => void}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{checked: selected}}
      accessibilityLabel={`${store.displayName(did)}, @${store.handle(did)}`}
      onPress={onToggle}
      style={({hovered}: any) => [gutters, a.py_sm, a.flex_row, a.align_center, a.gap_md, hovered && t.atoms.bg_contrast_25]}>
      <Avatar image={store.profile(did)?.value.avatar} size={40} colorKey={did} name={store.displayName(did)} />
      <View style={[a.flex_1, {minWidth: 0}]}>
        <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
          {store.displayName(did)}
        </Text>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
          @{store.handle(did)}
        </Text>
      </View>
      <View
        style={[
          a.rounded_full,
          a.align_center,
          a.justify_center,
          {width: 24, height: 24, borderWidth: 2, borderColor: selected ? tones(t).primarySolid : t.palette.contrast_300},
          selected && {backgroundColor: tones(t).primarySolid},
        ]}>
        {selected ? <Check size="sm" style={{color: t.palette.white}} /> : null}
      </View>
    </Pressable>
  )
}

export function NewChatScreen() {
  const t = useTheme()
  const {footerHeight} = useShellLayout()
  const store = useStore()
  const chats = useChats()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const params = useLocalSearchParams<{to?: string; share?: string}>()
  const shared = useShared(params.share)
  const to = useMemo(
    () => [...new Set(String(params.to ?? '').split(','))].filter(d => isDid(d) && d !== store.viewer && store.accounts.includes(d)),
    [params.to, store.viewer, store.accounts],
  )
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const existing = to.length === 1 ? chats.directWith(to[0]) : undefined
  if (existing) return <Redirect href={routes.conversation(existing, {share: shared?.uri})} />

  if (to.length) {
    const draft = {members: [store.viewer, ...to]}
    return (
      <ConversationFrame
        header={
          <Layout.Header.Outer>
            <Layout.Header.BackButton />
            <Layout.Header.Content>
              <Layout.Header.TitleText>{to.map(store.displayName).join(', ')}</Layout.Header.TitleText>
              <Layout.Header.SubtitleText>New conversation</Layout.Header.SubtitleText>
            </Layout.Header.Content>
            <Layout.Header.Slot />
          </Layout.Header.Outer>
        }
        composer={
          <Composer
            shared={shared}
            onUnshare={() => router.setParams({share: undefined} as never)}
            onSend={text => {
              const space = chats.start(to, text, shared)
              router.replace(routes.conversation(space))
            }}
          />
        }>
        <MembersNotice space={draft} first />
      </ConversationFrame>
    )
  }

  const q = query.trim().toLowerCase()
  const accounts = store.accounts
    .filter(d => d !== store.viewer)
    .filter(d => !q || store.displayName(d).toLowerCase().includes(q) || store.handle(d).toLowerCase().includes(q))
    .sort((x, y) => store.displayName(x).localeCompare(store.displayName(y)))
  const toggle = (d: string) => setPicked(p => (p.includes(d) ? p.filter(x => x !== d) : [...p, d]))
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>New chat</Layout.Header.TitleText>
          {picked.length ? <Layout.Header.SubtitleText>{`${picked.length} chosen`}</Layout.Header.SubtitleText> : null}
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.py_md]}>
          <Input label="Search accounts" placeholder="Search accounts" icon={SearchIcon} value={query} onChangeText={setQuery} autoCapitalize="none" />
        </View>
        <Text style={[gutters, a.pb_xs, a.text_sm, t.atoms.text_contrast_medium]}>Choose one account, or several for a group.</Text>
        <View role="group" aria-label="Accounts to chat with">
          {accounts.map(d => (
            <Pick key={d} did={d} selected={picked.includes(d)} onToggle={() => toggle(d)} />
          ))}
        </View>
        <Privacy />
        {picked.length ? (
          <View style={[gutters, a.py_sm, a.border_t, t.atoms.border_contrast_low, t.atoms.bg, composerDock(footerHeight)]}>
            <Button label={`Chat with ${picked.map(store.displayName).join(', ')}`} size="large" color="primary" onPress={() => router.setParams({to: picked.join(',')} as never)}>
              <ButtonText>{picked.length === 1 ? `Chat with ${store.displayName(picked[0])}` : `Chat with ${picked.length} accounts`}</ButtonText>
            </Button>
          </View>
        ) : null}
      </Layout.Content>
    </Layout.Screen>
  )
}
