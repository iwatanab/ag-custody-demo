/**
 * An activity claim in a list. The claim leads: its image and title, then
 * the properties that bound the work (period, work scope, contributors,
 * locations, rights), then how many records other accounts have written
 * about it, by type.
 */
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {ActivityClaim, Location, Rights, typeIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {AvatarStack} from '#/hypercert/Contributors'
import {PeriodBar, PeriodText, type Span} from '#/hypercert/Period'
import {ScopeLine} from '#/hypercert/WorkScope'
import {typeName} from '#/lexicon'
import {type AtRecord, isStrongRef, parseAtUri, recordHref} from '#/lib/at'
import {type Backlink, useStore} from '#/state/store'

/** The record types whose counts a claim shows, in documentation order. */
export const CONTEXT_TYPES = [
  'org.hypercerts.context.attachment',
  'org.hypercerts.context.measurement',
  'org.hypercerts.context.evaluation',
  'org.hypercerts.context.acknowledgement',
  'org.hypercerts.funding.receipt',
  'app.certified.badge.award',
]

export function countByType(links: Backlink[]) {
  const counts = new Map<string, Set<string>>()
  for (const l of links) {
    const c = parseAtUri(l.record.uri).collection
    if (!counts.has(c)) counts.set(c, new Set())
    counts.get(c)!.add(l.record.uri)
  }
  return (c: string) => counts.get(c)?.size ?? 0
}

export function ContextCounts({uri}: {uri: string}) {
  const t = useTheme()
  const store = useStore()
  const count = countByType(store.backlinks(uri))
  const shown = CONTEXT_TYPES.filter(c => count(c) > 0)
  if (!shown.length) return null
  return (
    <View style={[a.flex_row, a.flex_wrap, a.align_center, {columnGap: 14, rowGap: 4}]}>
      {shown.map(c => {
        const Icon = typeIcon(c)
        const n = count(c)
        return (
          <View key={c} style={[a.flex_row, a.align_center, a.gap_xs]} accessible accessibilityLabel={`${n} ${typeName(c, n)}`}>
            <Icon size="sm" style={t.atoms.text_contrast_medium} />
            <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}>
              {n} <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{typeName(c, n).toLowerCase()}</Text>
            </Text>
          </View>
        )
      })}
    </View>
  )
}

export function ActivityClaimItem({record, span, first}: {record: AtRecord; span?: Span; first?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {gtPhone} = useBreakpoints()
  const v = record.value
  const {repo} = parseAtUri(record.uri)
  const thumb = gtPhone ? 72 : 56
  const locations = (v.locations ?? []).filter(isStrongRef).map((r: {uri: string}) => store.get(r.uri)).filter(Boolean) as AtRecord[]
  const rights = isStrongRef(v.rights) ? store.get(v.rights.uri) : undefined
  const contributors = (v.contributors ?? []) as unknown[]
  return (
    <Link
      to={recordHref(record.uri)}
      label={`${typeName(v.$type)}: ${v.title}`}
      style={[gutters, a.py_lg, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={v.image} size={thumb} shape="record" colorKey={record.uri} icon={ActivityClaim} />
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.gap_2xs]}>
          <Text style={[a.text_lg, a.font_semi_bold, a.leading_snug]} numberOfLines={2}>
            {v.title}
          </Text>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
            {store.displayName(repo)} · @{store.handle(repo)}
          </Text>
        </View>
        <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]} numberOfLines={3}>
          {v.shortDescription}
        </Text>
        {(v.startDate || v.endDate) && (
          <View style={[a.gap_xs]}>
            <PeriodText startDate={v.startDate} endDate={v.endDate} />
            {span && <PeriodBar startDate={v.startDate} endDate={v.endDate} span={span} />}
          </View>
        )}
        <ScopeLine workScope={v.workScope} />
        {(contributors.length > 0 || locations.length > 0 || rights) && (
          <View style={[a.flex_row, a.flex_wrap, a.align_center, {columnGap: 14, rowGap: 6}]}>
            {contributors.length > 0 && (
              <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                <AvatarStack contributors={v.contributors} size={18} />
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                  {contributors.length} {contributors.length === 1 ? 'contributor' : 'contributors'}
                </Text>
              </View>
            )}
            {locations.length > 0 && (
              <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_shrink]}>
                <Location size="sm" style={t.atoms.text_contrast_medium} />
                <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink]} numberOfLines={1}>
                  {locations.map(l => l.value.name).filter(Boolean).join(', ') || `${locations.length}`}
                </Text>
              </View>
            )}
            {rights && (
              <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                <Rights size="sm" style={t.atoms.text_contrast_medium} />
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                  {rights.value.rightsType}
                </Text>
              </View>
            )}
          </View>
        )}
        <ContextCounts uri={record.uri} />
      </View>
    </Link>
  )
}
