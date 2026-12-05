/**
 * An activity claim's `workScope`: a CEL expression over work scope tags
 * (`org.hypercerts.workscope.cel`), or a free-form string
 * (`#workScopeString`).
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {Pill, TagPill} from '#/hypercert/Pills'
import {propertyName} from '#/lexicon'
import {type AtRecord, isStrongRef} from '#/lib/at'
import {type Store, useStore} from '#/state/store'

type V = Record<string, any>

/** The tag records a work scope uses, and its free-form text if any. */
export function scopeTags(workScope: V | undefined, store: Store): {tags: AtRecord[]; text?: string} {
  if (!workScope) return {tags: []}
  if (workScope.$type === 'org.hypercerts.claim.activity#workScopeString') return {tags: [], text: workScope.scope}
  const tags = (workScope.usedTags ?? [])
    .filter(isStrongRef)
    .map((r: {uri: string}) => store.get(r.uri))
    .filter(Boolean) as AtRecord[]
  return {tags}
}

/** Compact form for list items: tag names, or the scope string. */
export function ScopeLine({workScope}: {workScope: V | undefined}) {
  const store = useStore()
  const {tags, text} = scopeTags(workScope, store)
  if (text) return <Pill label={text} />
  if (!tags.length) return null
  return (
    <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
      {tags.map(tag => (
        <Pill key={tag.uri} label={tag.value.name} />
      ))}
    </View>
  )
}

export function WorkScopeView({workScope}: {workScope: V | undefined}) {
  const t = useTheme()
  const store = useStore()
  if (!workScope) return null
  const {tags, text} = scopeTags(workScope, store)
  if (text) return <Text style={[a.text_md]}>{text}</Text>
  return (
    <View style={[a.gap_sm]}>
      <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
        {tags.map(tag => (
          <TagPill key={tag.uri} tag={tag} />
        ))}
      </View>
      {workScope.expression ? (
        <View style={[a.gap_2xs]}>
          <Text style={[a.text_2xs, a.font_medium, t.atoms.text_contrast_medium]}>
            {propertyName('expression')}
            {workScope.version ? ` · ${propertyName('version').toLowerCase()} ${workScope.version}` : ''}
          </Text>
          <Text mono selectable style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>
            {workScope.expression}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
