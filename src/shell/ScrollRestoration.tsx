/**
 * Web only. The document scrolls, as on Bluesky's web app, so the app manages
 * scroll position itself: a new page starts at the top, and going back
 * returns to where the reader was.
 */
import {useEffect, useRef} from 'react'
import {usePathname} from 'expo-router'

import {IS_WEB} from '#/env'

export function ScrollRestoration() {
  const path = usePathname()
  const positions = useRef(new Map<string, number>())
  const popped = useRef(false)
  const current = useRef(path)
  const navigating = useRef(false)

  useEffect(() => {
    if (!IS_WEB) return
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const onPop = () => {
      popped.current = true
    }
    // A scroll that comes with a change in the document's height is the
    // browser clamping after a screen swap, not the reader scrolling.
    let height = document.documentElement.scrollHeight
    const onScroll = () => {
      const h = document.documentElement.scrollHeight
      if (h !== height) {
        height = h
        return
      }
      if (!navigating.current) positions.current.set(current.current, window.scrollY)
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('scroll', onScroll, {passive: true})
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    if (!IS_WEB) return
    navigating.current = true
    current.current = path
    const y = popped.current ? (positions.current.get(path) ?? 0) : 0
    popped.current = false
    // After the new screen has laid out.
    requestAnimationFrame(() => {
      window.scrollTo(0, y)
      requestAnimationFrame(() => {
        navigating.current = false
      })
    })
  }, [path])

  return null
}
