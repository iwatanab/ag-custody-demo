/**
 * A blob property: choose a file, and the app computes its CID the way a PDS
 * does and keeps the bytes on this device. File choosing uses the browser's
 * file picker, so it is available on web.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {BlobImage, imageOf, thumbnailSize} from '#/components/BlobImage'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Close, Upload} from '#/components/icons'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {cidForBytes} from '#/lib/cid'
import {formatNumber} from '#/lib/format'
import {useStore} from '#/state/store'

type BlobValue = {$type: 'blob'; ref: {$link: string}; mimeType: string; size: number}

function pick(accept: string[] | undefined): Promise<File | undefined> {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    if (accept && !accept.includes('*/*')) input.accept = accept.join(',')
    input.onchange = () => resolve(input.files?.[0] ?? undefined)
    input.click()
  })
}

const readDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })

const imageSize = (uri: string) =>
  new Promise<{width?: number; height?: number}>(resolve => {
    const img = new window.Image()
    img.onload = () => resolve({width: img.naturalWidth, height: img.naturalHeight})
    img.onerror = () => resolve({})
    img.src = uri
  })

export function BlobInput({label, accept, maxSize, value, onChange}: {label: string; accept?: string[]; maxSize?: number; value: unknown; onChange: (v: unknown) => void}) {
  const t = useTheme()
  const store = useStore()
  const blob = value as BlobValue | undefined
  const img = imageOf(blob)

  const choose = async () => {
    const file = await pick(accept)
    if (!file) return
    const bytes = new Uint8Array(await file.arrayBuffer())
    const cid = cidForBytes(bytes)
    const uri = await readDataUrl(file)
    const dims = file.type.startsWith('image/') ? await imageSize(uri) : {}
    store.addBlob({uri, mimeType: file.type || 'application/octet-stream', size: file.size, ...dims}, cid)
    onChange({$type: 'blob', ref: {$link: cid}, mimeType: file.type || 'application/octet-stream', size: file.size} satisfies BlobValue)
  }

  return (
    <View style={[a.gap_sm]}>
      {blob?.ref?.$link ? (
        <View style={[a.flex_row, a.align_center, a.gap_md, a.p_sm, a.rounded_md, a.border, t.atoms.border_contrast_low]}>
          {img ? <BlobImage image={img} style={[a.rounded_sm, thumbnailSize(img, 56, 1)]} accessibilityLabel={label} /> : null}
          <View style={[a.flex_1, a.gap_2xs]}>
            <Text style={[a.text_sm, a.font_medium]}>{blob.mimeType}</Text>
            <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>{formatNumber(String(blob.size))} bytes</Text>
            <Text mono selectable style={[a.text_2xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
              {blob.ref.$link}
            </Text>
          </View>
          <Button label={`Remove ${label.toLowerCase()}`} variant="ghost" color="secondary" size="small" shape="round" onPress={() => onChange(undefined)}>
            <ButtonIcon icon={Close} />
          </Button>
        </View>
      ) : null}
      {IS_WEB ? (
        <View style={[a.flex_row]}>
          <Button label={`Choose a file for ${label.toLowerCase()}`} variant="solid" color="secondary" size="small" onPress={choose}>
            <ButtonIcon icon={Upload} />
            <ButtonText>{blob ? 'Replace file' : 'Choose file'}</ButtonText>
          </Button>
        </View>
      ) : (
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>Choosing files works in the web app.</Text>
      )}
      {(accept || maxSize) && (
        <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
          {[accept && !accept.includes('*/*') ? accept.join(', ') : null, maxSize ? `up to ${formatNumber(String(Math.round(maxSize / 1048576)))} MB` : null].filter(Boolean).join(' · ')}
        </Text>
      )}
    </View>
  )
}
