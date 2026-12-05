/**
 * Sign in to an account on this app's PDS. In AT Protocol terms the account
 * is a DID with a handle; its repo is where every record it writes lives.
 * The demo PDS hosts the accounts in `src/demo/pds.json`, each with a
 * password, and shows them on screen so anyone can try the app.
 */
import {useState} from 'react'
import {KeyboardAvoidingView, ScrollView, View} from 'react-native'
import {useSafeAreaInsets} from 'react-native-safe-area-context'

import {atoms as a, useBreakpoints, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonText} from '#/components/Button'
import {At, Lock} from '#/components/icons'
import {Input, Labeled} from '#/components/Input'
import {Logo} from '#/components/Logo'
import {Text} from '#/components/Typography'
import {IS_IOS} from '#/env'
import {type SignInProblem} from '#/lib/session'
import {HOSTED, useSession} from '#/state/store'

export function SignInScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const {gtMobile} = useBreakpoints()
  const {signIn} = useSession()
  const [handle, setHandle] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState<SignInProblem | null>(null)

  const submit = () => {
    if (!handle.trim()) return setProblem({property: 'handle', message: 'Enter your handle.'})
    if (!password) return setProblem({property: 'password', message: 'Enter your password.'})
    setProblem(signIn(handle, password))
  }
  const errorFor = (property: SignInProblem['property']) => (problem?.property === property ? problem.message : null)

  return (
    <KeyboardAvoidingView behavior={IS_IOS ? 'padding' : undefined} style={[a.flex_1, t.atoms.bg]}>
      <ScrollView
        contentContainerStyle={[a.flex_grow, a.justify_center, a.align_center, a.px_xl, {paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40}]}
        keyboardShouldPersistTaps="handled">
        <View style={[a.w_full, {maxWidth: 400}, a.gap_2xl]}>
          <View style={[a.gap_lg]}>
            <Logo size={gtMobile ? 36 : 32} />
            <View style={[a.gap_xs]}>
              <Text accessibilityRole="header" style={[a.text_3xl, a.font_bold, a.leading_tight]}>
                Sign in
              </Text>
              <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
                Your account’s records live in its repo on your PDS. Sign in to see them, and everything other accounts have written about them.
              </Text>
            </View>
          </View>

          <View style={[a.gap_lg]}>
            <Labeled label="Handle" error={errorFor('handle')}>
              <Input
                label="Handle"
                icon={At}
                value={handle}
                onChangeText={v => {
                  setHandle(v)
                  setProblem(null)
                }}
                placeholder="name.example"
                autoCapitalize="none"
                autoComplete="username"
                textContentType="username"
                keyboardType="email-address"
                returnKeyType="next"
                invalid={!!errorFor('handle')}
              />
            </Labeled>
            <Labeled label="Password" error={errorFor('password')}>
              <Input
                label="Password"
                icon={Lock}
                value={password}
                onChangeText={v => {
                  setPassword(v)
                  if (problem?.property === 'password') setProblem(null)
                }}
                placeholder="Password"
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                invalid={!!errorFor('password')}
              />
            </Labeled>
            <Button label="Sign in" size="large" color="primary" onPress={submit}>
              <ButtonText>Sign in</ButtonText>
            </Button>
          </View>

          <View style={[a.gap_sm, a.p_lg, a.rounded_md, a.border, t.atoms.border_contrast_low, t.atoms.bg_contrast_25]}>
            <Text style={[a.text_sm, a.font_semi_bold]}>Accounts on this PDS</Text>
            <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
              This app runs its own demo PDS, and keeps the records you write on this device. Sign in with an account it hosts:
            </Text>
            {HOSTED.map(acc => (
              <View key={acc.did} style={[a.gap_2xs]}>
                <Button
                  label={`Use @${acc.handle}`}
                  variant="ghost"
                  color="secondary"
                  size="small"
                  onPress={() => {
                    setHandle(acc.handle)
                    setProblem(null)
                  }}
                  style={[a.justify_start, a.px_0]}>
                  <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                    <Avatar size={24} colorKey={acc.did} name={acc.handle} />
                    <Text style={[a.text_sm, a.font_semi_bold, t.atoms.text]}>@{acc.handle}</Text>
                  </View>
                </Button>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium, {paddingLeft: 32}]}>
                  Password: <Text mono selectable style={[a.text_sm, t.atoms.text]}>{acc.password}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
