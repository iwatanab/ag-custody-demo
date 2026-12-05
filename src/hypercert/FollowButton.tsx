/**
 * Follow an account (app.certified.graph.follow): one press, and one press to
 * take it back, as on Bluesky. The signed-in account's own profile gets no
 * button.
 */
import {Button, ButtonIcon, ButtonText, type ButtonSize} from '#/components/Button'
import {Following, Plus} from '#/components/icons'
import {FOLLOW, mineAbout, togglePointer} from '#/hypercert/social'
import {useStore} from '#/state/store'

export function FollowButton({did, size = 'small'}: {did: string; size?: ButtonSize}) {
  const store = useStore()
  if (did === store.viewer) return null
  const followed = !!mineAbout(store, FOLLOW, did)
  const name = store.displayName(did)
  return (
    <Button
      label={followed ? `Unfollow ${name}` : `Follow ${name}`}
      size={size}
      color={followed ? 'secondary' : 'primary'}
      shape="default"
      aria-selected={followed}
      onPress={() => togglePointer(store, FOLLOW, did)}>
      <ButtonIcon icon={followed ? Following : Plus} />
      <ButtonText>{followed ? 'Following' : 'Follow'}</ButtonText>
    </Button>
  )
}
