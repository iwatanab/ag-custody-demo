/**
 * The app frame, arranged as Bluesky's is at each width:
 *
 * - phones (< 800px): screens above a bottom bar, with a drawer for the rest;
 * - tablets (800–1300px): an 80px icon nav left of the 600px center column;
 * - desktops (≥ 1300px): a 240px nav, and a 300px right rail from 1100px (web).
 */
import {useEffect} from 'react'
import {useRouter} from 'expo-router'
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {IS_WEB} from '#/env'
import {routes} from '#/lib/routes'
import {BottomBar} from '#/shell/BottomBar'
import {ComposeButton} from '#/shell/ComposeButton'
import {Drawer} from '#/shell/Drawer'
import {LeftNav} from '#/shell/LeftNav'
import {RightNav} from '#/shell/RightNav'
import {ScrollRestoration} from '#/shell/ScrollRestoration'

/**
 * Web keyboard shortcuts, as Bluesky has them: "/" opens search and "n"
 * starts a new record, unless the person is typing.
 */
function useShortcuts() {
  const router = useRouter()
  useEffect(() => {
    if (!IS_WEB) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))) return
      if (e.key === '/') {
        e.preventDefault()
        router.push(routes.search())
      } else if (e.key === 'n') {
        router.push(routes.compose())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router])
}

export function Shell({children}: {children: ReactNode}) {
  useShortcuts()
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const {rightNavVisible} = useLayoutBreakpoints()

  if (IS_WEB) {
    return (
      <View style={[a.flex_1, t.atoms.bg, web({minHeight: '100dvh'})]}>
        <ScrollRestoration />
        {children}
        {gtMobile && <LeftNav />}
        {rightNavVisible && <RightNav />}
        {!gtMobile && (
          <View style={web({position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20})}>
            <BottomBar />
          </View>
        )}
        {!gtMobile && <ComposeButton />}
        <Drawer />
      </View>
    )
  }

  return (
    <View style={[a.flex_1, t.atoms.bg, gtMobile && a.flex_row]}>
      {gtMobile && <LeftNav />}
      <View style={[a.flex_1]}>{children}</View>
      {!gtMobile && <BottomBar />}
      {!gtMobile && <ComposeButton />}
      <Drawer />
    </View>
  )
}
