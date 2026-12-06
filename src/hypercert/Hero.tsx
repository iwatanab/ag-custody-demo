/**
 * The top of a record screen: its byline, its image as a banner, and the
 * hero that holds the type, title, text, body and actions in that order.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {BlobImage, blobDimensions, imageOf} from '#/components/BlobImage'
import {type Icon} from '#/components/icons'
import {Link} from '#/components/Link'
import {H1, Text} from '#/components/Typography'
import {NameAndHandle} from '#/hypercert/AuthorLine'
import {TypePill} from '#/hypercert/Pills'
import {RecordActions} from '#/hypercert/RecordActions'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {formatDate} from '#/lib/format'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

/** Who wrote a record and when: the repo's account and `createdAt`. */
export function Byline({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const {repo} = parseAtUri(record.uri)
  return (
    <Link to={routes.account(repo)} label={store.displayName(repo)} style={[a.flex_row, a.align_center, a.gap_sm, {alignSelf: 'flex-start', maxWidth: '100%'}]}>
      {({hovered}) => (
        <>
          <Avatar image={store.profile(repo)?.value.avatar} size={24} colorKey={repo} name={store.displayName(repo)} />
          <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_shrink]}>
            <NameAndHandle did={repo} size="sm" underline={hovered} />
            {record.value.createdAt ? (
              <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink_0]} numberOfLines={1}>
                · {formatDate(String(record.value.createdAt))}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </Link>
  )
}

/** A record's image as a banner, at the image's own ratio within limits. */
export function Banner({image, maxRatio = 3, minRatio = 1.5}: {image: unknown; maxRatio?: number; minRatio?: number}) {
  const t = useTheme()
  const img = imageOf(image)
  if (!img) return null
  const dims = blobDimensions(img)
  const ratio = dims?.width && dims.height ? Math.min(Math.max(dims.width / dims.height, minRatio), maxRatio) : 1.91
  return (
    <View style={[a.w_full, a.rounded_md, a.overflow_hidden, a.border, t.atoms.border_contrast_low, t.atoms.bg_contrast_25, {aspectRatio: ratio}]}>
      <BlobImage image={img} style={{width: '100%', height: '100%'}} />
    </View>
  )
}

/**
 * The top of a record screen: type, image, title, text and author, then the
 * record's body (children), then its actions, as a post's action bar sits
 * under the post. Facts that are details (`after`) follow the actions, so the
 * actions stay in reach on a phone.
 */
export function Hero({
  record,
  title,
  text,
  image,
  icon,
  children,
  after,
}: {
  record: AtRecord
  title: string
  text?: string
  image?: unknown
  icon?: Icon
  children?: ReactNode
  after?: ReactNode
}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const {collection} = parseAtUri(record.uri)
  return (
    <View style={[gutters, a.pt_lg, a.pb_lg, a.gap_md]}>
      {imageOf(image) ? <Banner image={image} /> : null}
      <View style={[a.flex_row, a.gap_md, a.align_start]}>
        {!imageOf(image) && icon ? <Avatar size={48} shape="record" colorKey={record.uri} icon={icon} /> : null}
        <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
          <View style={[a.flex_row]}>
            <TypePill nsid={collection} />
          </View>
          <H1 style={[a.text_2xl, a.font_bold, a.leading_tight]}>{title}</H1>
        </View>
      </View>
      {text ? <Text style={[a.text_lg, a.leading_snug, t.atoms.text_contrast_high]}>{text}</Text> : null}
      <Byline record={record} />
      {children}
      <RecordActions record={record} />
      {after}
    </View>
  )
}
