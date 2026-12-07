/**
 * A collection: its banner and avatar, then its `items` with their weights as
 * shares, the activity claims among them placed on one time scale, and the
 * collections nested inside it.
 *
 * Both pictures are optional, and the header shows only what the collection
 * has: both, as a profile header shows them, the avatar over the banner's
 * edge; a banner alone, with no avatar drawn for it; an avatar alone, over a
 * banner of the theme's own colour, as Bluesky draws a profile with no banner
 * (`t.atoms.bg_contrast_25`); neither, and the header starts with the title.
 */
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {BlobImage, imageOf} from '#/components/BlobImage'
import {Collection as CollectionIcon, Location, typeIcon, VocabularyTag} from '#/components/icons'
import {Measurement as MeasurementIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {MapPreview} from '#/components/Map'
import {H1, Text} from '#/components/Typography'
import {BacklinkSections} from '#/hypercert/Backlinks'
import {Byline} from '#/hypercert/Hero'
import {SeriesChart} from '#/hypercert/MeasurementSeries'
import {PeriodBar, PeriodText} from '#/hypercert/Period'
import {Pill, TagPill, TypePill} from '#/hypercert/Pills'
import {Properties, hasProperties} from '#/hypercert/Properties'
import {RecordActions} from '#/hypercert/RecordActions'
import {RecordPanel} from '#/hypercert/RecordPanel'
import {Section} from '#/hypercert/Section'
import {Stats, useScopeStats} from '#/hypercert/Stats'
import {StoryAuthors} from '#/hypercert/StoryAuthors'
import {propertyName, typeName} from '#/lexicon'
import {type AtRecord, isStrongRef, parseAtUri} from '#/lib/at'
import {percent, shares, spanOf} from '#/lib/format'
import {locationShapes} from '#/lib/geometry'
import {routes} from '#/lib/routes'
import {headline, subline} from '#/lib/summary'
import {useStore} from '#/state/store'

const SHOWN = ['type', 'title', 'shortDescription', 'shortDescriptionFacets', 'description', 'avatar', 'banner', 'items', 'location', 'tags']

const MEASUREMENT = 'org.hypercerts.context.measurement'

export function CollectionView({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const v = record.value
  const items = ((v.items ?? []) as {itemIdentifier: {uri: string; cid: string}; itemWeight?: string}[]).filter(i => isStrongRef(i.itemIdentifier))
  const s = shares(items.map(i => i.itemWeight))
  const weighted = items.some(i => i.itemWeight)
  const resolved = items.map((i, n) => ({item: i, share: s[n], record: store.get(i.itemIdentifier.uri)}))
  const activities = resolved.filter(r => r.record?.value.$type === 'org.hypercerts.claim.activity')
  const span = (() => {
    const sp = spanOf(activities.map(r => r.record!.value))
    if (!sp) return undefined
    return {min: Date.UTC(new Date(sp.min).getUTCFullYear(), 0, 1), max: Date.UTC(new Date(sp.max).getUTCFullYear() + 1, 0, 1)}
  })()
  const tags = ((v.tags ?? []) as {uri: string}[]).map(r => store.get(r.uri)).filter(Boolean) as AtRecord[]
  const banner = imageOf(v.banner)
  const avatar = imageOf(v.avatar)
  const scope = useScopeStats(record.uri)

  return (
    <View>
      {banner || avatar ? (
        <View style={[a.w_full, {aspectRatio: 3}, t.atoms.bg_contrast_25]}>
          {banner ? <BlobImage image={banner} style={{width: '100%', height: '100%'}} /> : null}
        </View>
      ) : null}
      <View style={[gutters, a.pb_lg, a.gap_md, !avatar && a.pt_lg]}>
        {avatar ? (
          <View style={[a.flex_row, a.justify_between, a.align_end, {marginTop: -36}]}>
            <View style={[a.rounded_md, {padding: 3, backgroundColor: t.atoms.bg.backgroundColor}]}>
              <Avatar image={v.avatar} size={72} shape="record" colorKey={record.uri} />
            </View>
          </View>
        ) : null}
        <View style={[a.flex_row, a.gap_xs, a.flex_wrap]}>
          <TypePill nsid="org.hypercerts.collection" />
          {v.type ? <Pill label={v.type} tone="primary" /> : null}
        </View>
        <H1 style={[a.text_2xl, a.font_bold, a.leading_tight]}>{v.title}</H1>
        {v.shortDescription ? <Text style={[a.text_lg, a.leading_snug, t.atoms.text_contrast_high]}>{v.shortDescription}</Text> : null}
        <Byline record={record} />
        {typeof v.description?.value === 'string' ? (
          <Text style={[a.text_md, a.leading_relaxed, t.atoms.text_contrast_medium]}>{v.description.value}</Text>
        ) : null}
        <RecordActions record={record} />
      </View>
      <Stats stats={scope.stats} />
      <StoryAuthors record={record} caption="about it and its items" />

      <Section
        title={propertyName('items')}
        count={items.length}
        icon={CollectionIcon}
        caption={weighted ? `by ${propertyName('itemWeight').toLowerCase()}` : undefined}
        flush>
        <View>
          {resolved.map(({item, share, record: r}, i) => {
            const collection = parseAtUri(item.itemIdentifier.uri).collection
            const Icon = typeIcon(collection)
            const label = r ? headline(r) : item.itemIdentifier.uri
            return (
              <Link
                key={item.itemIdentifier.uri + i}
                to={routes.record(item.itemIdentifier.uri)}
                label={`${typeName(collection)}: ${label}`}
                style={[gutters, a.py_md, a.flex_row, a.gap_md, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
                hoverStyle={t.atoms.bg_contrast_25}>
                <Avatar image={r?.value.image ?? r?.value.avatar} size={44} shape="record" colorKey={item.itemIdentifier.uri} icon={Icon} />
                <View style={[a.flex_1, a.gap_xs, {minWidth: 0}]}>
                  <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                    <Icon size="xs" style={t.atoms.text_contrast_medium} />
                    <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]} numberOfLines={1}>
                      {typeName(collection)}
                      {r ? ` · @${store.handle(parseAtUri(r.uri).repo)}` : ''}
                    </Text>
                  </View>
                  <Text style={[a.text_md, a.font_semi_bold, a.leading_snug]} numberOfLines={2}>
                    {label}
                  </Text>
                  {r && subline(r) ? (
                    <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={2}>
                      {subline(r)}
                    </Text>
                  ) : null}
                  {r?.value.$type === 'org.hypercerts.claim.activity' && (
                    <View style={[a.gap_xs, a.pt_2xs]}>
                      <PeriodText startDate={r.value.startDate} endDate={r.value.endDate} />
                      {span && <PeriodBar startDate={r.value.startDate} endDate={r.value.endDate} span={span} />}
                    </View>
                  )}
                </View>
                {weighted && (
                  <View style={[a.align_end, a.gap_xs, {width: 64}]} accessible accessibilityLabel={`${propertyName('itemWeight')} ${item.itemWeight ?? 'not set'}`}>
                    <Text style={[a.text_lg, a.font_semi_bold, {fontVariant: ['tabular-nums']}]}>{item.itemWeight ? percent(share) : '—'}</Text>
                    <View style={[a.w_full, a.rounded_full, a.overflow_hidden, {height: 4, backgroundColor: t.palette.contrast_50}]}>
                      <View style={[a.rounded_full, {height: 4, width: `${share * 100}%`, backgroundColor: t.palette.contrast_700}]} />
                    </View>
                    {item.itemWeight ? (
                      <Text style={[a.text_2xs, t.atoms.text_contrast_medium, {fontVariant: ['tabular-nums']}]}>
                        {propertyName('itemWeight').toLowerCase()} {item.itemWeight}
                      </Text>
                    ) : null}
                  </View>
                )}
              </Link>
            )
          })}
        </View>
      </Section>

      {tags.length > 0 && (
        <Section title={propertyName('tags')} count={tags.length} icon={VocabularyTag}>
          <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
            {tags.map(tag => (
              <TagPill key={tag.uri} tag={tag} />
            ))}
          </View>
        </Section>
      )}

      {scope.locations.length > 0 && (
        <Section title={typeName('app.certified.location', 2)} count={scope.locations.length} icon={Location} caption="of this collection and its items">
          <MapPreview shapes={locationShapes(scope.locations)} height={280} to={routes.map({of: record.uri})} />
        </Section>
      )}

      {scope.groups.length > 0 && (
        <Section
          title={typeName(MEASUREMENT, 2)}
          count={scope.groups.reduce((n, g) => n + g.records.length, 0)}
          icon={MeasurementIcon}
          caption="about this collection and its items"
          action={
            <Link to={routes.measurements({of: record.uri})} label={`All ${scope.groups.length} metrics`}>
              {({hovered}) => <Text style={[a.text_sm, a.font_medium, hovered && a.underline]}>All {scope.groups.length} metrics</Text>}
            </Link>
          }>
          <View style={[a.gap_md]}>
            {scope.groups
              .filter(g => g.records.length > 1)
              .slice(0, 3)
              .map(g => (
                <SeriesChart
                  key={`${g.metric}${g.unit}`}
                  series={{metric: g.metric, unit: g.unit, points: g.records}}
                  to={routes.measurements({of: record.uri, metric: g})}
                />
              ))}
          </View>
        </Section>
      )}

      <BacklinkSections target={record.uri} exclude={[MEASUREMENT]} />

      {hasProperties(record, SHOWN) && (
        <Section title="Other properties">
          <Properties record={record} omit={SHOWN} />
        </Section>
      )}
      <RecordPanel record={record} />
    </View>
  )
}
