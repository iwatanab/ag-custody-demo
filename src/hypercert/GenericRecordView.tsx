/**
 * Any record type without a dedicated layout: a hero from its headline,
 * a type-specific body where one exists, every property in lexicon order,
 * the records that reference it, and the record itself.
 */
import {View} from 'react-native'

import {atoms as a} from '#/alf'
import {typeIcon} from '#/components/icons'
import {BacklinkSections} from '#/hypercert/Backlinks'
import {RecordBody} from '#/hypercert/bodies'
import {BoardPreview} from '#/hypercert/BoardView'
import {Properties, hasProperties} from '#/hypercert/Properties'
import {GeometryPreview, geometryOf} from '#/hypercert/Geometry'
import {Hero} from '#/hypercert/Hero'
import {RecordPanel} from '#/hypercert/RecordPanel'
import {Section} from '#/hypercert/Section'
import {imageProperty} from '#/hypercert/summary'
import {recordTitle} from '#/hypercert/title'
import {recordType} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {useStore} from '#/state/store'

/** Types whose body says more than their headline, and so stands in for it. */
export const WITH_BODY = new Set([
  'org.hypercerts.context.measurement',
  'org.hypercerts.context.evaluation',
  'org.hypercerts.context.attachment',
  'org.hypercerts.context.acknowledgement',
  'org.hypercerts.funding.receipt',
  'app.certified.badge.award',
])

export function GenericRecordView({record}: {record: AtRecord}) {
  const store = useStore()
  const {collection} = parseAtUri(record.uri)
  const v = record.value
  const type = recordType(collection)
  const shapes = collection === 'app.certified.location' ? geometryOf(v.locationType, v.location) : undefined
  const title = recordTitle(record, store)
  return (
    <View>
      <Hero record={record} title={title} icon={typeIcon(collection)} image={collection === 'org.hyperboards.board' ? undefined : imageProperty(v)}>
        {WITH_BODY.has(collection) ? <RecordBody record={record} /> : null}
        {shapes?.length ? <GeometryPreview shapes={shapes} height={180} /> : null}
        {collection === 'org.hyperboards.board' ? <BoardPreview board={v} /> : null}
      </Hero>
      <Section title="Properties" caption={type ? `${Object.keys(v).filter(k => k !== '$type').length} of ${Object.keys(type.schema.properties).length} set` : undefined}>
        <View style={[a.gap_md]}>{hasProperties(record) ? <Properties record={record} /> : null}</View>
      </Section>
      <BacklinkSections target={record.uri} />
      <RecordPanel record={record} />
    </View>
  )
}
