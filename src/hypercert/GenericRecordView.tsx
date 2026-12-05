/**
 * Any record type without a dedicated layout: a hero from its headline,
 * a type-specific body where one exists, every property in lexicon order,
 * the records that reference it, and the record itself.
 */
import {View} from 'react-native'

import {atoms as a} from '#/alf'
import {typeIcon} from '#/components/icons'
import {MapPreview} from '#/components/Map'
import {BacklinkSections} from '#/hypercert/Backlinks'
import {SeriesChart} from '#/hypercert/MeasurementSeries'
import {locationsIn, measurementsIn, metricGroups} from '#/lib/scope'
import {RecordBody} from '#/hypercert/bodies'
import {BoardPreview} from '#/hypercert/BoardView'
import {Properties, hasProperties} from '#/hypercert/Properties'
import {locationShapes} from '#/hypercert/Geometry'
import {Hero} from '#/hypercert/Hero'
import {RecordPanel} from '#/hypercert/RecordPanel'
import {Section} from '#/hypercert/Section'
import {imageProperty} from '#/hypercert/summary'
import {recordTitle} from '#/hypercert/title'
import {recordType, typeName} from '#/lexicon'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {useStore} from '#/state/store'

/** Types whose body says more than their headline, and so stands in for it. */
const MEASUREMENT = 'org.hypercerts.context.measurement'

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
  // Any record that is, or points at, locations gets the map.
  const shapes = locationShapes(locationsIn(record.uri, store))
  // A measurement is shown among the others of its metric about the same subject.
  const subject = collection === MEASUREMENT ? (v.subjects?.[0]?.uri as string | undefined) : undefined
  const siblings = subject ? metricGroups(measurementsIn(subject, store)).find(g => g.metric === v.metric && g.unit === v.unit) : undefined
  const title = recordTitle(record, store)
  return (
    <View>
      <Hero record={record} title={title} icon={typeIcon(collection)} image={collection === 'org.hyperboards.board' ? undefined : imageProperty(v)}>
        {WITH_BODY.has(collection) ? <RecordBody record={record} /> : null}
        {shapes.length ? <MapPreview shapes={shapes} height={220} to={`/locations?of=${encodeURIComponent(record.uri)}`} /> : null}
        {collection === 'org.hyperboards.board' ? <BoardPreview board={v} /> : null}
      </Hero>
      {siblings && siblings.records.length > 1 && subject ? (
        <Section title={typeName(MEASUREMENT, 2)} count={siblings.records.length} caption="of this metric, about the same subject">
          <SeriesChart
            series={{metric: siblings.metric, unit: siblings.unit, points: siblings.records}}
            highlight={record.uri}
            to={`/measurements?metric=${encodeURIComponent(siblings.metric)}&unit=${encodeURIComponent(siblings.unit)}&of=${encodeURIComponent(subject)}`}
          />
        </Section>
      ) : null}
      <Section title="Properties" caption={type ? `${Object.keys(v).filter(k => k !== '$type').length} of ${Object.keys(type.schema.properties).length} set` : undefined}>
        <View style={[a.gap_md]}>{hasProperties(record) ? <Properties record={record} /> : null}</View>
      </Section>
      <BacklinkSections target={record.uri} />
      <RecordPanel record={record} />
    </View>
  )
}
