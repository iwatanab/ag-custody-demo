/**
 * What the signed-in account can do with a record: edit or delete its own
 * (putRecord, deleteRecord), answer one written about its records, or write a
 * record of its own that points at this one.
 */
import {useState} from 'react'
import {View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {Pencil, Reply, Trash} from '#/components/icons'
import {Text} from '#/components/Typography'
import {ResponseControls} from '#/hypercert/Responses'
import {typeName} from '#/lexicon'
import {type AtRecord, parseAtUri, recordHref} from '#/lib/at'
import {typesAbout} from '#/lib/compose'
import {useStore} from '#/state/store'

export function RecordActions({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const {repo, collection} = parseAtUri(record.uri)
  const own = repo === store.viewer
  const canWriteAbout = typesAbout(record.uri).length > 0
  const references = store.backlinks(record.uri).length
  // An earlier version is history: nothing can be done to it.
  if (store.get(record.uri)?.cid !== record.cid) return null

  if (own && confirming) {
    return (
      <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_medium]}>
        <Text style={[a.text_md, a.font_semi_bold]}>Delete this {typeName(collection).toLowerCase()}?</Text>
        <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>
          It is removed from your repo.
          {references ? ` ${references} record${references === 1 ? '' : 's'} by you or others reference it and will show it as not found.` : ''}
        </Text>
        <View style={[a.flex_row, a.gap_sm]}>
          <Button
            label="Delete record"
            size="small"
            color="negative"
            onPress={() => {
              store.deleteRecord(record.uri)
              router.replace(`/at/${store.viewer}` as never)
            }}>
            <ButtonIcon icon={Trash} />
            <ButtonText>Delete record</ButtonText>
          </Button>
          <Button label="Keep it" size="small" color="secondary" onPress={() => setConfirming(false)}>
            <ButtonText>Keep it</ButtonText>
          </Button>
        </View>
      </View>
    )
  }

  return (
    <View style={[a.gap_md]}>
      {!own && <ResponseControls record={record} />}
      <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
        {own && (
          <Button label={`Edit ${typeName(collection).toLowerCase()}`} size="small" color="secondary" onPress={() => router.push(`${recordHref(record.uri)}/edit` as never)}>
            <ButtonIcon icon={Pencil} />
            <ButtonText>Edit</ButtonText>
          </Button>
        )}
        {canWriteAbout && (
          <Button
            label="Write a record about this"
            size="small"
            color="secondary"
            onPress={() => router.push(`/new?about=${encodeURIComponent(record.uri)}` as never)}>
            <ButtonIcon icon={Reply} />
            <ButtonText>Write about this</ButtonText>
          </Button>
        )}
        {own && (
          <Button label={`Delete ${typeName(collection).toLowerCase()}`} size="small" variant="ghost" color="secondary" onPress={() => setConfirming(true)}>
            <ButtonIcon icon={Trash} />
            <ButtonText>Delete</ButtonText>
          </Button>
        )}
      </View>
    </View>
  )
}
