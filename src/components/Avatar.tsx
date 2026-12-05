/**
 * Avatars follow Bluesky's shapes (`src/view/com/util/UserAvatar.tsx`):
 * accounts are circles, and anything else (here a record) is a rounded
 * square, 8px corners above 32px and 3px below.
 */
import {Image, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {BlobImage, imageOf} from '#/components/BlobImage'
import {type Icon} from '#/components/icons'
import {Text} from '#/components/Typography'

export type AvatarShape = 'account' | 'record'

export function avatarRadius(shape: AvatarShape, size: number) {
  return shape === 'account' ? size / 2 : size > 32 ? 8 : 3
}

/** A deterministic hue from a string, for placeholder avatars. */
function hue(colorKey: string) {
  let h = 0
  for (let i = 0; i < colorKey.length; i++) h = (h * 31 + colorKey.charCodeAt(i)) >>> 0
  return h % 360
}

export function Avatar({
  image,
  size,
  shape = 'account',
  colorKey,
  name,
  icon: FallbackIcon,
}: {
  /** An `org.hypercerts.defs#uri`, `#smallImage` or a blob. */
  image?: unknown
  size: number
  shape?: AvatarShape
  /** Picks the placeholder colour when there is no image. */
  colorKey: string
  /** The first letter is shown when there is no image and no icon. */
  name?: string
  icon?: Icon
}) {
  const t = useTheme()
  const radius = avatarRadius(shape, size)
  const img = imageOf(image)
  if (img) {
    return (
      <View style={[{width: size, height: size, borderRadius: radius}, a.overflow_hidden, t.atoms.bg_contrast_25]}>
        <BlobImage image={img} style={{width: size, height: size}} />
      </View>
    )
  }
  const h = hue(colorKey)
  const dark = t.scheme === 'dark'
  const bg = `hsl(${h}, ${dark ? 30 : 55}%, ${dark ? 26 : 90}%)`
  const fg = `hsl(${h}, ${dark ? 60 : 45}%, ${dark ? 78 : 32}%)`
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[a.align_center, a.justify_center, {width: size, height: size, borderRadius: radius, backgroundColor: bg}]}>
      {FallbackIcon ? (
        <FallbackIcon width={Math.round(size * 0.5)} style={{color: fg}} />
      ) : (
        <Text style={[a.font_semi_bold, {color: fg, fontSize: Math.round(size * 0.42)}]}>
          {(name ?? '?').trim().charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  )
}

export {Image}
