/**
 * What the app keeps on the device: key-value storage (localStorage on web,
 * AsyncStorage on iOS and Android), and files the person saves from it.
 * Values are JSON. Reads on web are synchronous so the first render already
 * has the saved state; native reads finish before the app shows anything
 * (see StoreProvider).
 */
import AsyncStorage from '@react-native-async-storage/async-storage'

import {IS_WEB} from '#/env'

export function readNow<T>(key: string): T | undefined {
  if (!IS_WEB) return undefined
  try {
    const raw = globalThis.localStorage?.getItem(key)
    return raw == null ? undefined : (JSON.parse(raw) as T)
  } catch {
    return undefined
  }
}

export async function read<T>(key: string): Promise<T | undefined> {
  if (IS_WEB) return readNow<T>(key)
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw == null ? undefined : (JSON.parse(raw) as T)
  } catch {
    return undefined
  }
}

export function write(key: string, value: unknown) {
  const raw = value === undefined ? undefined : JSON.stringify(value)
  if (IS_WEB) {
    try {
      if (raw === undefined) globalThis.localStorage?.removeItem(key)
      else globalThis.localStorage?.setItem(key, raw)
    } catch {}
    return
  }
  ;(raw === undefined ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, raw)).catch(() => {})
}

/** Saves text as a file from the browser. Web only; callers check IS_WEB. */
export function download(name: string, text: string, type = 'application/json') {
  const blob = new Blob([text], {type})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
