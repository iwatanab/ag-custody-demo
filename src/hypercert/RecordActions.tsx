/**
 * What the signed-in account can do with a record: answer it, if it is one
 * the lexicons expect an answer to, and the action bar (write about, repost,
 * like, and the menu with edit and delete for its own records).
 */
import {View} from 'react-native'

import {atoms as a} from '#/alf'
import {ActionBar} from '#/hypercert/ActionBar'
import {ResponseControls} from '#/hypercert/Responses'
import {type AtRecord} from '#/lib/at'
import {useStore} from '#/state/store'

export function RecordActions({record}: {record: AtRecord}) {
  const store = useStore()
  // An earlier version is history: nothing can be done to it.
  if (store.get(record.uri)?.cid !== record.cid) return null
  return (
    <View style={[a.gap_md]}>
      <ResponseControls record={record} />
      <ActionBar record={record} />
    </View>
  )
}
