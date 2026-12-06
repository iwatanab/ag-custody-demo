/**
 * The list screens: collections, accounts, and every record of one type.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Collection as CollectionIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {AuthorLine, TypeLine} from '#/hypercert/AuthorLine'
import {propertyName, typeName} from '#/lexicon'
import {accountHref, type AtRecord, parseAtUri, recordHref} from '#/lib/at'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'

function TopHeader({title, subtitle}: {title: string; subtitle?: string}) {
  return (
    <Layout.Header.Outer>
      <Layout.Header.MenuButton />
      <Layout.Header.Content>
        <Layout.Header.TitleText>{title}</Layout.Header.TitleText>
        {subtitle ? <Layout.Header.SubtitleText>{subtitle}</Layout.Header.SubtitleText> : null}
      </Layout.Header.Content>
      <Layout.Header.Slot />
    </Layout.Header.Outer>
  )
}

/**
 * A collection in a list: who gathered it and when come first, as on every
 * record (docs/PRINCIPLES.md, 6); then the collection's own avatar beside its
 * title, which the lexicon makes the collection's avatar; its description and
 * what it holds. `footer` adds the reader's ties to it, from a list of work.
 */
export function CollectionItem({record, first, footer}: {record: AtRecord; first?: boolean; footer?: ReactNode}) {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const v = record.value
  const {repo} = parseAtUri(record.uri)
  const items = (v.items ?? []) as {itemIdentifier: {uri: string}}[]
  const kinds = new Map<string, number>()
  for (const it of items) {
    const c = parseAtUri(it.itemIdentifier.uri).collection
    kinds.set(c, (kinds.get(c) ?? 0) + 1)
  }
  return (
    <Link
      to={recordHref(record.uri)}
      label={`${typeName(v.$type)} by ${store.displayName(repo)}: ${v.title}`}
      style={[gutters, a.py_md, a.flex_row, a.gap_md, !first && [a.border_t, t.atoms.border_contrast_low]]}
      hoverStyle={t.atoms.bg_contrast_25}>
      <Avatar image={store.profile(repo)?.value.avatar} size={42} colorKey={repo} name={store.displayName(repo)} />
      <View style={[a.flex_1, a.gap_sm, {minWidth: 0}]}>
        <View style={[a.gap_2xs]}>
          <AuthorLine did={repo} date={v.createdAt} />
          <TypeLine collection={v.$type} extra={v.type} />
        </View>
        <View style={[a.flex_row, a.align_center, a.gap_sm]}>
          {v.avatar ? <Avatar image={v.avatar} size={32} shape="record" colorKey={record.uri} icon={CollectionIcon} /> : null}
          <Text style={[a.text_lg, a.font_semi_bold, a.leading_snug, a.flex_shrink]} numberOfLines={2}>
            {v.title}
          </Text>
        </View>
        {v.shortDescription ? (
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]} numberOfLines={3}>
            {v.shortDescription}
          </Text>
        ) : null}
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {propertyName('items')}: {[...kinds.entries()].map(([c, n]) => `${n} ${typeName(c, n).toLowerCase()}`).join(', ') || 'none'}
        </Text>
        {footer}
      </View>
    </Link>
  )
}

/** Collections an account wrote, or that include one of its records. */
export function collectionsOf(did: string, store: ReturnType<typeof useStore>) {
  return store
    .list('org.hypercerts.collection')
    .filter(r => parseAtUri(r.uri).repo === did || (r.value.items ?? []).some((i: {itemIdentifier?: {uri?: string}}) => typeof i.itemIdentifier?.uri === 'string' && parseAtUri(i.itemIdentifier.uri).repo === did))
}

export function CollectionsScreen() {
  const store = useStore()
  const list = store.list('org.hypercerts.collection')
  return (
    <Layout.Screen>
      <TopHeader title={typeName('org.hypercerts.collection', 2)} subtitle={`${list.length} records`} />
      <Layout.Content>
        <ExploreViews />
        {list.map((r, i) => (
          <CollectionItem key={r.uri} record={r} first={i === 0} />
        ))}
      </Layout.Content>
    </Layout.Screen>
  )
}

export function AccountsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <Layout.Screen>
      <TopHeader title="Accounts" subtitle={`${store.accounts.length} repos`} />
      <Layout.Content>
        {store.accounts.map((did, i) => {
          const profile = store.profile(did)?.value
          const records = store.repo(did)
          const claims = records.filter(r => r.value.$type === 'org.hypercerts.claim.activity').length
          return (
            <Link
              key={did}
              to={accountHref(did)}
              label={store.displayName(did)}
              style={[gutters, a.py_md, a.flex_row, a.gap_md, i > 0 && [a.border_t, t.atoms.border_contrast_low]]}
              hoverStyle={t.atoms.bg_contrast_25}>
              <Avatar image={profile?.avatar} size={48} colorKey={did} name={store.displayName(did)} />
              <View style={[a.flex_1, a.gap_2xs, {minWidth: 0}]}>
                <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                  {store.displayName(did)}
                </Text>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]} numberOfLines={1}>
                  @{store.handle(did)}
                </Text>
                {profile?.description ? (
                  <Text style={[a.text_sm, a.leading_snug, a.pt_xs]} numberOfLines={2}>
                    {profile.description}
                  </Text>
                ) : null}
                <Text style={[a.text_xs, t.atoms.text_contrast_medium, a.pt_xs]}>
                  {records.length} records{claims ? ` · ${claims} ${typeName('org.hypercerts.claim.activity', claims).toLowerCase()}` : ''}
                </Text>
              </View>
            </Link>
          )
        })}
      </Layout.Content>
    </Layout.Screen>
  )
}
