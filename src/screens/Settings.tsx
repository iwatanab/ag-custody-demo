/**
 * The signed-in account, its repo, and appearance (as in Bluesky's settings:
 * a colour mode, and which dark theme to use).
 */
import {useState} from 'react'
import {Pressable, View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Download, SignOut, Trash} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {H2, Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {routes} from '#/lib/routes'
import {useShell} from '#/state/shell'
import {useChats} from '#/state/spaces'
import {download} from '#/state/storage'
import {useSession, useStore} from '#/state/store'

function Segmented<T extends string>({label, options, value, onChange}: {label: string; options: {value: T; label: string}[]; value: T; onChange: (v: T) => void}) {
  const t = useTheme()
  return (
    <View style={[a.gap_sm]}>
      <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}>{label}</Text>
      <View accessibilityRole="radiogroup" style={[a.flex_row, a.rounded_full, a.p_2xs, t.atoms.bg_contrast_50, a.gap_2xs]}>
        {options.map(o => {
          const selected = o.value === value
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[a.flex_1, a.align_center, a.rounded_full, a.py_sm, selected && [t.atoms.bg, t.atoms.shadow_sm]]}>
              <Text style={[a.text_sm, selected ? [a.font_semi_bold, t.atoms.text] : [a.font_medium, t.atoms.text_contrast_medium]]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function SettingsScreen() {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const {colorMode, setColorMode, darkTheme, setDarkTheme} = useShell()
  const store = useStore()
  const chats = useChats()
  const chatWrites = Object.keys(chats.checkpoint().records).length
  const deviceWrites = store.writeCount + chatWrites
  const {signOut} = useSession()
  const [discarding, setDiscarding] = useState(false)
  const did = store.viewer
  const repo = store.repo(did)
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Settings</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.py_lg, a.gap_md]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>Account</H2>
          <View style={[a.flex_row, a.align_center, a.gap_md]}>
            <Avatar image={store.profile(did)?.value.avatar} size={48} colorKey={did} name={store.displayName(did)} />
            <View style={[a.flex_1, {minWidth: 0}]}>
              <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                {store.displayName(did)}
              </Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                @{store.handle(did)}
              </Text>
              <Text mono selectable style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                {did}
              </Text>
            </View>
          </View>
          <View style={[a.flex_row]}>
            <Button label="Sign out" size="small" color="secondary" onPress={signOut}>
              <ButtonIcon icon={SignOut} />
              <ButtonText>Sign out</ButtonText>
            </Button>
          </View>
        </View>
        <View style={[gutters, a.py_lg, a.gap_md, a.border_t, t.atoms.border_contrast_low]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>Your repo</H2>
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>
            {repo.length} records. {store.writeCount ? `${store.writeCount} of them were written or changed on this device.` : 'None have been written or changed on this device.'}
          </Text>
          <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
            {IS_WEB && (
              <Button
                label="Download your records as JSON"
                size="small"
                color="secondary"
                onPress={() => download(`${store.handle(did)}-records.json`, JSON.stringify(repo.map(r => ({uri: r.uri, cid: r.cid, value: r.value})), null, 2))}>
                <ButtonIcon icon={Download} />
                <ButtonText>Download records</ButtonText>
              </Button>
            )}
            {deviceWrites > 0 && !discarding && (
              <Button label="Discard changes made on this device" size="small" variant="ghost" color="secondary" onPress={() => setDiscarding(true)}>
                <ButtonIcon icon={Trash} />
                <ButtonText>Discard device changes</ButtonText>
              </Button>
            )}
          </View>
          {discarding && (
            <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_medium]}>
              <Text style={[a.text_sm, a.leading_snug]}>
                {`Remove the ${deviceWrites} records written, changed or deleted on this device (in your repo and in your conversations), and restore the demo data?`}
              </Text>
              <View style={[a.flex_row, a.gap_sm]}>
                <Button
                  label="Discard changes"
                  size="small"
                  color="negative"
                  onPress={() => {
                    store.resetWrites()
                    chats.reset()
                    setDiscarding(false)
                  }}>
                  <ButtonText>Discard changes</ButtonText>
                </Button>
                <Button label="Keep them" size="small" color="secondary" onPress={() => setDiscarding(false)}>
                  <ButtonText>Keep them</ButtonText>
                </Button>
              </View>
            </View>
          )}
        </View>
        <View style={[gutters, a.py_lg, a.gap_md, a.border_t, t.atoms.border_contrast_low]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>Your messages</H2>
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>
            {`${chats.mine().length} messages in ${chats.conversations.length} conversations. They are records in spaces, not in your public repo: only each conversation’s members can read them.`}
          </Text>
          {IS_WEB && chats.mine().length > 0 ? (
            <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
              <Button
                label="Download your messages as JSON"
                size="small"
                color="secondary"
                onPress={() => download(`${store.handle(did)}-messages.json`, JSON.stringify(chats.mine(), null, 2))}>
                <ButtonIcon icon={Download} />
                <ButtonText>Download messages</ButtonText>
              </Button>
            </View>
          ) : null}
        </View>
        <View style={[gutters, a.py_lg, a.gap_lg, a.border_t, t.atoms.border_contrast_low]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>Appearance</H2>
          <Segmented
            label="Color mode"
            value={colorMode}
            onChange={setColorMode}
            options={[
              {value: 'system', label: 'System'},
              {value: 'light', label: 'Light'},
              {value: 'dark', label: 'Dark'},
            ]}
          />
          <Segmented
            label="Dark theme"
            value={darkTheme}
            onChange={setDarkTheme}
            options={[
              {value: 'dim', label: 'Dim'},
              {value: 'dark', label: 'Dark'},
            ]}
          />
        </View>
        <View style={[gutters, a.py_lg, a.gap_sm, a.border_t, t.atoms.border_contrast_low]}>
          <H2 style={[a.text_lg, a.font_semi_bold]}>About this app</H2>
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>
            This app runs its own demo PDS and network. Every demo record is valid against @hypercerts-org/lexicon 2.1.0, and every strong
            reference carries the CID of the record it points at. Records you write are kept on this device.
          </Text>
          <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
            The design system is ported from Bluesky&apos;s open-source app (MIT). Text is set in Inter (SIL Open Font License). Icons are Lucide (ISC).
          </Text>
          <View style={[a.flex_row]}>
            <Link to={routes.lexicons()} label="Lexicons: every record type and property">
              {({hovered}) => <Text style={[a.text_md, a.leading_target, {color: tones(t).link}, hovered && a.underline]}>Lexicons: every record type and property</Text>}
            </Link>
          </View>
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
