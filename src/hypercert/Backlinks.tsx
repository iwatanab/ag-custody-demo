/**
 * The records that point at a record or account, grouped by record type in
 * documentation order. This is the part of a hypercert other accounts write:
 * attachments, measurements, evaluations, acknowledgements, funding receipts.
 */
import {View} from 'react-native'

import {atoms as a, useGutters} from '#/alf'
import {typeIcon} from '#/components/icons'
import {SeriesChart, seriesOf} from '#/hypercert/MeasurementSeries'
import {RecordRow} from '#/hypercert/RecordRow'
import {Section} from '#/hypercert/Section'
import {propertyName, SECTIONS, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {type Backlink, useStore} from '#/state/store'

/**
 * Records about a record come in the order a reader weighs them: evidence,
 * assessment and funding, then recognition, then grouping, then boards and
 * social records. Each group keeps the documentation's order inside it.
 */
const BACKLINK_SECTIONS = [
  'Evidence, assessment, and funding',
  'Recognition',
  'Work and contributors',
  'Grouping and classification',
  'Hyperboards',
  'Accounts and places',
  'Social records and links',
]
export const BACKLINK_ORDER = BACKLINK_SECTIONS.flatMap(t => SECTIONS.find(s => s.title === t)?.types ?? [])

export type BacklinkGroup = {collection: string; items: Backlink[]; paths: string[]}

export function groupBacklinks(links: Backlink[], exclude: string[] = []): BacklinkGroup[] {
  const byType = new Map<string, Backlink[]>()
  for (const l of links) {
    const c = parseAtUri(l.record.uri).collection
    if (exclude.includes(c)) continue
    if (!byType.has(c)) byType.set(c, [])
    const list = byType.get(c)!
    if (!list.some(x => x.record.uri === l.record.uri)) list.push(l)
  }
  const order = (c: string) => {
    const i = BACKLINK_ORDER.indexOf(c)
    return i < 0 ? 999 : i
  }
  return [...byType.entries()]
    .sort((x, y) => order(x[0]) - order(y[0]))
    .map(([collection, items]) => ({
      collection,
      items,
      paths: [...new Set(items.map(i => i.path.split('.')[0]))],
    }))
}

/** Records of the given types that reference `target`, as sections. */
export function BacklinkSections({target, only, exclude = [], limit}: {target: string; only?: string[]; exclude?: string[]; limit?: number}) {
  const store = useStore()
  const groups = groupBacklinks(store.backlinks(target), exclude).filter(g => !only || only.includes(g.collection))
  return (
    <>
      {groups.map(g => (
        <BacklinkGroupSection key={g.collection} group={g} limit={limit} />
      ))}
    </>
  )
}

export function BacklinkGroupSection({group, limit}: {group: BacklinkGroup; limit?: number}) {
  const gutters = useGutters([0, 'base'])
  const items = limit ? group.items.slice(0, limit) : group.items
  const series = group.collection === 'org.hypercerts.context.measurement' ? seriesOf(group.items.map(i => i.record)) : []
  return (
    <Section
      title={typeName(group.collection, group.items.length)}
      count={group.items.length}
      icon={typeIcon(group.collection)}
      caption={`via ${group.paths.map(p => propertyName(p).toLowerCase()).join(', ')}`}
      flush>
      {series.length > 0 && (
        <View style={[gutters, a.pb_sm, a.gap_md]}>
          {series.map(s => (
            <SeriesChart key={`${s.metric} ${s.unit}`} series={s} />
          ))}
        </View>
      )}
      <View>
        {items.map((l, i) => (
          <RecordRow key={l.record.uri} record={l.record} first={i === 0} showType={false} />
        ))}
      </View>
    </Section>
  )
}

export const recordsOf = (links: Backlink[]): AtRecord[] => links.map(l => l.record)
