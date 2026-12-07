/**
 * Avatars follow Bluesky's shapes (`src/view/com/util/UserAvatar.tsx`):
 * accounts are circles, and anything else (here a record) is a rounded
 * square, 8px corners above 32px and 3px below.
 *
 * With no image, an avatar says only what is known. Someone or something
 * shown by name gets its initial in its own colour (`keyColors`), so it is
 * recognisable from list to list. A record shown by its type gets the type's
 * icon on a plain tile, the same for every record of every type: an image is
 * optional, most records have none, and a colour made up from an AT-URI
 * would look like a picture the record does not have.
 */
import {Image, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {keyColors} from '#/alf/tones'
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
  /** Picks the colour of a named placeholder (a DID or an AT-URI). */
  colorKey: string
  /** With no image and no icon, the name's first letter is shown, in its colour. */
  name?: string
  /** With no image, a record's type icon is shown on a plain tile. */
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
  if (FallbackIcon) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[a.align_center, a.justify_center, a.border, t.atoms.bg_contrast_25, t.atoms.border_contrast_low, {width: size, height: size, borderRadius: radius}]}>
        <FallbackIcon width={Math.round(size * 0.5)} style={t.atoms.text_contrast_medium} />
      </View>
    )
  }
  const {background: bg, ink: fg} = keyColors(hue(colorKey), t.scheme === 'dark')
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[a.align_center, a.justify_center, {width: size, height: size, borderRadius: radius, backgroundColor: bg}]}>
      <Text style={[a.font_semi_bold, {color: fg, fontSize: Math.round(size * 0.42)}]}>{(name ?? '?').trim().charAt(0).toUpperCase()}</Text>
    </View>
  )
}

export {Image}
