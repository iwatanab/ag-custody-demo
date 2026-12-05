/**
 * The records that point at a record or account, grouped by record type in
 * documentation order. This is the part of a hypercert other accounts write:
 * attachments, measurements, evaluations, acknowledgements, funding receipts.
 */
import {View} from 'react-native'

import {atoms as a} from '#/alf'
import {typeIcon} from '#/components/icons'
import {RecordRow} from '#/hypercert/RecordRow'
import {Section} from '#/hypercert/Section'
import {fieldName, TYPE_ORDER, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {type Backlink, useStore} from '#/state/store'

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
    const i = TYPE_ORDER.indexOf(c)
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
  const items = limit ? group.items.slice(0, limit) : group.items
  return (
    <Section
      title={typeName(group.collection, group.items.length)}
      count={group.items.length}
      icon={typeIcon(group.collection)}
      caption={`by ${group.paths.map(p => fieldName(p).toLowerCase()).join(', ')}`}
      flush>
      <View>
        {items.map((l, i) => (
          <RecordRow key={l.record.uri} record={l.record} first={i === 0} showType={false} />
        ))}
      </View>
    </Section>
  )
}

export const recordsOf = (links: Backlink[]): AtRecord[] => links.map(l => l.record)
