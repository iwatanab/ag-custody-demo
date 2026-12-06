/**
 * Explore: every collection on the network (`/collections`), each drawn as
 * it is in any list (src/hypercert/CollectionItem.tsx).
 */
import * as Layout from '#/components/Layout'
import {CollectionItem} from '#/hypercert/CollectionItem'
import {typeName} from '#/lexicon'
import {ExploreViews} from '#/shell/ExploreViews'
import {useStore} from '#/state/store'

export function CollectionsScreen() {
  const store = useStore()
  const list = store.list('org.hypercerts.collection')
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{typeName('org.hypercerts.collection', 2)}</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>{`${list.length} records`}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <ExploreViews />
        {list.map((r, i) => (
          <CollectionItem key={r.uri} record={r} first={i === 0} />
        ))}
      </Layout.Content>
    </Layout.Screen>
  )
}
