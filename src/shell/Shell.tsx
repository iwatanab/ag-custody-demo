/**
 * The app frame, arranged as Bluesky's is at each width:
 *
 * - phones (< 800px): screens above a bottom bar, with a drawer for the rest;
 * - tablets (800–1300px): an 80px icon nav left of the 600px center column;
 * - desktops (≥ 1300px): a 240px nav, and a 300px right rail from 1100px (web).
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useLayoutBreakpoints, useTheme, web} from '#/alf'
import {IS_WEB} from '#/env'
import {BottomBar} from '#/shell/BottomBar'
import {Drawer} from '#/shell/Drawer'
import {LeftNav} from '#/shell/LeftNav'
import {RightNav} from '#/shell/RightNav'
import {ScrollRestoration} from '#/shell/ScrollRestoration'

export function Shell({children}: {children: ReactNode}) {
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
        <Drawer />
      </View>
    )
  }

  return (
    <View style={[a.flex_1, t.atoms.bg, gtMobile && a.flex_row]}>
      {gtMobile && <LeftNav />}
      <View style={[a.flex_1]}>{children}</View>
      {!gtMobile && <BottomBar />}
      <Drawer />
    </View>
  )
}
