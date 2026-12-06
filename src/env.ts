/**
 * The platform the app runs on, read once. Code that differs by platform
 * asks these, or uses a `.native.ts` / `.web.ts` file pair, as Bluesky does.
 */
import {Platform} from 'react-native'

export const IS_WEB = Platform.OS === 'web'
export const IS_IOS = Platform.OS === 'ios'
export const IS_ANDROID = Platform.OS === 'android'
export const IS_NATIVE = !IS_WEB
