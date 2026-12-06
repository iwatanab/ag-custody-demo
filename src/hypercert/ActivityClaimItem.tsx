/**
 * An activity claim in a list, as a piece of work (docs/PRINCIPLES.md, 6 and
 * 7). Who wrote it comes first, with when, as on every record; then what it
 * claims (title, summary, period), then its image as media at its own shape,
 * like a picture in a post, never in the author's place. Then what bounds the
 * work (work scope, contributors, locations, rights) and how many records
 * have been written about it, by type. `footer` adds the reader's ties to
 * it, from a list of work.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Location, Rights, typeIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {AuthorLine, TypeLine} from '#/hypercert/AuthorLine'
import {AvatarStack} from '#/hypercert/Contributors'
import {Banner} from '#/hypercert/Hero'
import {PeriodBar, PeriodText, type Span} from '#/hypercert/Period'
import {ScopeLine} from '#/hypercert/WorkScope'
import {typeName} from '#/lexicon'
import {type AtRecord, isStrongRef, parseAtUri} from '#/lib/at'
import {routes} from '#/lib/routes'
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

export function ActivityClaimItem({record, span, first, footer}: {record: AtRecord; span?: Span; first?: boolean; footer?: ReactNode}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const v = record.value
  const {repo} = parseAtUri(record.uri)
  const locations = (v.locations ?? []).filter(isStrongRef).map((r: {uri: string}) => store.get(r.uri)).filter(Boolean) as AtRecord[]
  const rights = isStrongRef(v.rights) ? store.get(v.rights.uri) : undefined
  const contributors = (v.contributors ?? []) as unknown[]
  return (
    <Link
      to={routes.record(record.uri)}
      label={`${typeName(v.$type)} by ${store.displayName(repo)}: ${v.title}`}
      style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.gap_2xs]}>
          <AuthorLine did={repo} date={v.createdAt} />
          <TypeLine collection={v.$type} />
        </View>
        <Text style={[a.text_lg, a.font_semi_bold, a.leading_snug]} numberOfLines={2}>
          {v.title}
        </Text>
        {v.shortDescription ? (
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]} numberOfLines={3}>
            {v.shortDescription}
          </Text>
        ) : null}
        {(v.startDate || v.endDate) && (
          <View style={[a.gap_xs]}>
            <PeriodText startDate={v.startDate} endDate={v.endDate} />
            {span && <PeriodBar startDate={v.startDate} endDate={v.endDate} span={span} />}
          </View>
        )}
        {v.image ? <Banner image={v.image} maxRatio={2.4} minRatio={1.6} /> : null}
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
        {footer}
      </View>
    </Link>
  )
}
