/**
 * Renders any value by its lexicon definition: strings by format, refs and
 * unions by the definition they resolve to, strong references as the record
 * they point at, blobs as their metadata. Labels are property names.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useTheme, web} from '#/alf'
import {tones} from '#/alf/tones'
import {BlobImage, imageOf, thumbnailSize} from '#/components/BlobImage'
import {Blob as BlobIcon, ExternalLink} from '#/components/icons'
import {InlineLink, useInsideLink} from '#/components/Link'
import {Text} from '#/components/Typography'
import {Pill} from '#/hypercert/Pills'
import {AccountChip, RecordChip} from '#/hypercert/RecordChip'
import {absoluteRef, propertyName, type LexProp, lexiconDoc, resolveRef, STRONG_REF} from '#/lexicon'
import {isAtUri, isDid, isStrongRef} from '#/lib/at'
import {formatDate, formatNumber} from '#/lib/format'
import {routes} from '#/lib/routes'

export function Value({prop, value, base}: {prop: LexProp; value: unknown; base: string}): ReactNode {
  if (value === undefined || value === null) return null
  switch (prop.type) {
    case 'ref':
      return <RefValue refId={prop.ref ?? ''} value={value} base={base} />
    case 'union':
      return <UnionValue refs={prop.refs ?? []} value={value} base={base} />
    case 'array':
      return <ArrayValue items={prop.items} value={value as unknown[]} base={base} />
    case 'object':
      return <ObjectValue def={prop} value={value as Record<string, unknown>} base={base} />
    case 'blob':
      return <BlobValue value={value} />
    case 'boolean':
      return <Text style={[a.text_md]}>{value ? 'true' : 'false'}</Text>
    case 'integer':
      return <Text style={[a.text_md]}>{formatNumber(String(value))}</Text>
    case 'string':
      return <StringValue prop={prop} value={String(value)} />
    default:
      return <Json value={value} />
  }
}

function StringValue({prop, value}: {prop: LexProp; value: string}) {
  const t = useTheme()
  switch (prop.format) {
    case 'datetime':
      return <Text style={[a.text_md]}>{formatDate(value, !value.endsWith('T00:00:00.000Z') && !value.endsWith('T00:00:00Z'))}</Text>
    case 'did':
      return <AccountChip did={value} />
    case 'at-uri':
      return <RecordChip value={{uri: value}} />
    case 'uri':
      return isAtUri(value) ? <RecordChip value={{uri: value}} /> : <ExternalUri uri={value} />
    case 'cid':
    case 'record-key':
    case 'language':
    case 'tid':
      return <Text mono selectable style={[a.text_sm]}>{value}</Text>
    case 'nsid':
      return <InlineLink to={routes.lexicon(value)} mono style={[a.text_sm]}>{value}</InlineLink>
  }
  if (prop.knownValues?.length || prop.enum?.length) {
    const known = (prop.knownValues ?? prop.enum ?? []).includes(value)
    return (
      <View style={[a.flex_row, a.align_center, a.gap_xs]}>
        <Pill label={value} />
        {!known && <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>not a known value</Text>}
      </View>
    )
  }
  if (isDid(value)) return <AccountChip did={value} />
  if (isAtUri(value)) return <RecordChip value={{uri: value}} />
  return (
    <Text selectable style={[a.text_md, a.leading_snug]}>
      {value}
    </Text>
  )
}

/**
 * A web address, as a link that opens in a new tab: shown whole, wrapping
 * where it must, so a file's name is never cut off. Inside another link it
 * keeps to one line and is plain text, since the outer link goes somewhere.
 */
export function ExternalUri({uri}: {uri: string}) {
  const t = useTheme()
  const inside = useInsideLink()
  return (
    <View style={[a.flex_row, a.align_start, a.gap_xs, {maxWidth: '100%'}]}>
      <ExternalLink size="xs" style={[t.atoms.text_contrast_medium, {marginTop: 6}]} />
      <Text
        selectable
        numberOfLines={inside ? 1 : undefined}
        style={[a.text_sm, {color: inside ? (t.atoms.text_contrast_medium.color as string) : tones(t).link}, a.leading_target, a.flex_shrink, web({overflowWrap: 'anywhere'})]}
        {...(inside ? {} : (web({href: uri, hrefAttrs: {target: '_blank', rel: 'noopener noreferrer'}}) ?? {}))}>
        {uri.replace(/^https?:\/\//, '')}
      </Text>
    </View>
  )
}

function RefValue({refId, value, base}: {refId: string; value: unknown; base: string}) {
  const abs = absoluteRef(refId, base)
  if (abs === STRONG_REF && isStrongRef(value)) return <RecordChip value={value} />
  if (abs === 'app.certified.defs#did' && value && typeof value === 'object') return <AccountChip did={String((value as {did: string}).did)} />
  const resolved = resolveRef(refId, base)
  if (!resolved) return <Json value={value} />
  return <Value prop={resolved.def} value={value} base={resolved.id} />
}

function UnionValue({refs, value, base}: {refs: string[]; value: unknown; base: string}) {
  if (isStrongRef(value)) return <RecordChip value={value} />
  const $type = (value as {$type?: string})?.$type
  const match = refs.find(r => absoluteRef(r, base) === $type)
  if (!match) {
    // A type the lexicon does not list: show what it is, and its data.
    if ($type && lexiconDoc($type.split('#')[0])) {
      const resolved = resolveRef($type, $type)
      if (resolved) return <Value prop={resolved.def} value={value} base={resolved.id} />
    }
    return <Json value={value} />
  }
  return <RefValue refId={match} value={value} base={base} />
}

function ArrayValue({items, value, base}: {items?: LexProp; value: unknown[]; base: string}) {
  if (!Array.isArray(value) || value.length === 0) return null
  if (!items) return <Json value={value} />
  const inline = items.type === 'string' && !items.format && !items.knownValues
  if (inline) {
    return (
      <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
        {value.map((v, i) => (
          <Pill key={i} label={String(v)} />
        ))}
      </View>
    )
  }
  return (
    <View style={[a.gap_sm]}>
      {value.map((v, i) => (
        <Value key={i} prop={items} value={v} base={base} />
      ))}
    </View>
  )
}

function ObjectValue({def, value, base}: {def: LexProp; value: Record<string, unknown>; base: string}) {
  const t = useTheme()
  const keys = Object.keys(def.properties ?? {}).filter(k => value?.[k] !== undefined)
  // An object that holds only a URI reads best as the URI itself, drawn by its
  // format: an AT-URI (a `recordSubject`, say) as the record it names.
  if (keys.length === 1 && keys[0] === 'uri' && typeof value.uri === 'string') return <Value prop={def.properties!.uri} value={value.uri} base={base} />
  if (keys.length === 1 && def.properties?.[keys[0]]?.type === 'blob') return <BlobValue value={value[keys[0]]} />
  if (keys.length === 1 && def.properties?.[keys[0]]?.type === 'string' && !def.properties[keys[0]].format) {
    return <Value prop={def.properties[keys[0]]} value={value[keys[0]]} base={base} />
  }
  return (
    <View style={[a.gap_sm, a.pl_md, a.border_l, t.atoms.border_contrast_low]}>
      {keys.map(k => (
        <PropertyRow key={k} name={k} description={def.properties![k].description} compact>
          <Value prop={def.properties![k]} value={value[k]} base={base} />
        </PropertyRow>
      ))}
    </View>
  )
}

function BlobValue({value}: {value: unknown}) {
  const t = useTheme()
  const img = imageOf(value)
  const v = value as {mimeType?: string; size?: number; ref?: {$link?: string}}
  return (
    <View style={[a.gap_xs]}>
      {img && v.mimeType?.startsWith('image/') && (
        <BlobImage image={img} style={[a.rounded_sm, thumbnailSize(img, 64)]} />
      )}
      <View style={[a.flex_row, a.align_center, a.gap_xs]}>
        <BlobIcon size="xs" style={t.atoms.text_contrast_medium} />
        <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
          {[v.mimeType, v.size !== undefined ? `${formatNumber(String(v.size))} bytes` : undefined].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {v.ref?.$link && (
        <Text mono selectable style={[a.text_2xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
          {v.ref.$link}
        </Text>
      )}
    </View>
  )
}

export function Json({value}: {value: unknown}) {
  const t = useTheme()
  return (
    <Text mono selectable style={[a.text_xs, a.leading_relaxed, t.atoms.text_contrast_high]}>
      {JSON.stringify(value, null, 2)}
    </Text>
  )
}

/** A labelled value. Side by side from 500px, label above value below. */
export function PropertyRow({name, description, children, compact}: {name: string; description?: string; children: ReactNode; compact?: boolean}) {
  const t = useTheme()
  const {gtPhone} = useBreakpoints()
  const side = gtPhone && !compact
  return (
    <View style={[side ? [a.flex_row, a.gap_md] : a.gap_xs]}>
      <View style={[side && {width: 148, paddingTop: 2}]}>
        <Text title={description} style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}>
          {propertyName(name)}
        </Text>
      </View>
      <View style={[a.flex_1, {minWidth: 0}]}>{children}</View>
    </View>
  )
}
