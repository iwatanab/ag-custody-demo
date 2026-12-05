/**
 * Short messages after a write, as Bluesky's toasts: one at a time, above the
 * phone's bottom bar or at the foot of the window, read out by screen readers,
 * with at most one action (usually Undo). They go away on their own.
 */
import {createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState} from 'react'
import {Pressable, View} from 'react-native'

import {atoms as a, useBreakpoints, useTheme, web} from '#/alf'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {useShellLayout} from '#/shell/context'

type Action = {label: string; onPress: () => void}
type Toast = {id: number; text: string; action?: Action}
type Api = {show: (text: string, action?: Action) => void}

const Ctx = createContext<Api>({show: () => {}})
export const useToast = () => useContext(Ctx)

export function ToastProvider({children}: {children: ReactNode}) {
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const show = useCallback((text: string, action?: Action) => {
    if (timer.current) clearTimeout(timer.current)
    const id = Date.now()
    setToast({id, text, action})
    // Longer when there is something to do.
    timer.current = setTimeout(() => setToast(t => (t?.id === id ? null : t)), action ? 6000 : 3000)
  }, [])
  const api = useMemo(() => ({show}), [show])
  return (
    <Ctx.Provider value={api}>
      <Overlaid overlay={<ToastView toast={toast} onDone={() => setToast(null)} />}>{children}</Overlaid>
    </Ctx.Provider>
  )
}

/** On native, overlays need a box that fills the screen to sit in; on web they are fixed to the window. */
export function Overlaid({children, overlay}: {children: ReactNode; overlay: ReactNode}) {
  if (IS_WEB)
    return (
      <>
        {children}
        {overlay}
      </>
    )
  return (
    <View style={[a.flex_1]}>
      {children}
      {overlay}
    </View>
  )
}

function ToastView({toast, onDone}: {toast: Toast | null; onDone: () => void}) {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const {footerHeight} = useShellLayout()
  if (!toast) return null
  return (
    <View
      pointerEvents="box-none"
      style={[
        a.absolute,
        a.left_0,
        a.right_0,
        a.align_center,
        a.px_lg,
        {bottom: (gtMobile ? 24 : footerHeight + 12) as number, zIndex: 60},
        web({position: 'fixed'}),
      ]}>
      <View
        key={toast.id}
        accessibilityLiveRegion="polite"
        {...(IS_WEB ? ({role: 'status'} as {}) : {})}
        style={[
          a.flex_row,
          a.align_center,
          a.gap_md,
          a.rounded_md,
          a.pl_lg,
          a.pr_sm,
          a.fade_in,
          t.atoms.shadow_md,
          {backgroundColor: t.palette.contrast_900, minHeight: 48, maxWidth: 480, width: '100%'},
        ]}>
        <Text style={[a.flex_1, a.text_md, a.font_medium, a.py_sm, t.atoms.text_inverted]}>{toast.text}</Text>
        {toast.action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.action.label}
            onPress={() => {
              toast.action!.onPress()
              onDone()
            }}
            style={({hovered, pressed}: any) => [a.rounded_sm, a.px_md, {paddingVertical: 8}, (hovered || pressed) && {backgroundColor: t.palette.contrast_700}]}>
            <Text style={[a.text_md, a.font_bold, t.atoms.text_inverted]}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}
