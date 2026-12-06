/**
 * The properties a record holds, named and drawn from its lexicon, for
 * anything a screen does not already show in its own layout.
 */
import {View} from 'react-native'

import {atoms as a} from '#/alf'
import {PropertyRow, Value} from '#/hypercert/Value'
import {recordType} from '#/lexicon'
import {type AtRecord} from '#/lib/at'

/**
 * Every property a record holds, in the order its lexicon lists them, except
 * those a screen already shows elsewhere.
 */
export function Properties({record, omit = []}: {record: AtRecord; omit?: string[]}) {
  const type = recordType(record.value.$type)
  if (!type) return null
  const keys = Object.keys(type.schema.properties).filter(k => !omit.includes(k) && record.value[k] !== undefined)
  if (keys.length === 0) return null
  return (
    <View style={[a.gap_md]}>
      {keys.map(k => (
        <PropertyRow key={k} name={k} description={type.schema.properties[k].description}>
          <Value prop={type.schema.properties[k]} value={record.value[k]} base={type.nsid} />
        </PropertyRow>
      ))}
    </View>
  )
}

/** Whether `Properties` would show anything. */
export function hasProperties(record: AtRecord, omit: string[] = []) {
  const type = recordType(record.value.$type)
  return !!type && Object.keys(type.schema.properties).some(k => !omit.includes(k) && record.value[k] !== undefined)
}
