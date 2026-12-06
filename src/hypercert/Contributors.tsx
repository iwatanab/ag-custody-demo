/**
 * An activity claim's `contributors`: each contributor's identity (inline, or
 * a contributor information record), their contribution details (an inline
 * role, or a contribution record), their weight as a share of the total, and
 * their answer to being named (docs/PRINCIPLES.md, 6): acknowledged,
 * rejected, not yet answered, or unable to answer because they are named by a
 * web address and not on the network.
 */
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Avatar} from '#/components/Avatar'
import {CircleCheck, CircleX, Clock, Globe} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {PeriodText} from '#/hypercert/Period'
import {propertyName} from '#/lexicon'
import {answerFor, askFor} from '#/lib/answers'
import {type AtRecord, isDid, isStrongRef, parseAtUri} from '#/lib/at'
import {percent, shares} from '#/lib/format'
import {routes} from '#/lib/routes'
import {type Store, useStore} from '#/state/store'

type V = Record<string, any>

export type ResolvedContributor = {
  name: string
  /** The contributor's account, when it is on the network. */
  did?: string
  secondary?: string
  image?: unknown
  href?: string
  colorKey: string
  role?: string
  roleDescription?: string
  period?: {startDate?: string; endDate?: string}
  weight?: string
  share: number
}

export function resolveContributors(contributors: V[] | undefined, store: Store): ResolvedContributor[] {
  const list = contributors ?? []
  const s = shares(list.map(c => c.contributionWeight))
  return list.map((c, i) => {
    const id = c.contributorIdentity as V | undefined
    let name = 'Contributor'
    let secondary: string | undefined
    let image: unknown
    let href: string | undefined
    let did: string | undefined
    let colorKey = String(i)
    if (id && isStrongRef(id)) {
      const info = store.get(id.uri)?.value
      const identifier = info?.identifier as string | undefined
      name = info?.displayName ?? identifier ?? 'Contributor'
      image = info?.image ?? (identifier && isDid(identifier) ? store.profile(identifier)?.value.avatar : undefined)
      secondary = identifier && isDid(identifier) ? `@${store.handle(identifier)}` : identifier
      href = routes.record(id.uri)
      colorKey = identifier ?? id.uri
      if (identifier && isDid(identifier)) did = identifier
    } else if (id && typeof id.identity === 'string') {
      colorKey = id.identity
      if (isDid(id.identity)) {
        name = store.displayName(id.identity)
        secondary = `@${store.handle(id.identity)}`
        image = store.profile(id.identity)?.value.avatar
        href = routes.account(id.identity)
        did = id.identity
      } else {
        name = id.identity
      }
    }
    const d = c.contributionDetails as V | undefined
    let role: string | undefined
    let roleDescription: string | undefined
    let period: ResolvedContributor['period']
    if (d && isStrongRef(d)) {
      const rec = store.get(d.uri)?.value
      role = rec?.role
      roleDescription = rec?.contributionDescription
      if (rec?.startDate || rec?.endDate) period = {startDate: rec.startDate, endDate: rec.endDate}
    } else if (d && typeof d.role === 'string') {
      role = d.role
    }
    return {name, did, secondary, image, href, colorKey, role, roleDescription, period, weight: c.contributionWeight, share: s[i]}
  })
}

/**
 * Whether the contributor list says more than a one-line summary can. A sole
 * contributor's role and weight fit on the summary line.
 */
export function hasContributorDetail(list: ResolvedContributor[]): boolean {
  if (list.length === 1) return Boolean(list[0].roleDescription || list[0].period)
  return list.length > 3 || list.some(c => c.role || c.roleDescription || c.period || c.weight)
}

/** A contributor's answer to being named in a claim, in words and an icon, never colour alone. */
function ContributorAnswer({claim, contributor}: {claim: AtRecord; contributor: ResolvedContributor}) {
  const t = useTheme()
  const store = useStore()
  const author = parseAtUri(claim.uri).repo
  if (contributor.did === author) return null
  let Icon = Globe
  let word = 'Not on the network to answer'
  let color = t.atoms.text_contrast_medium.color
  if (contributor.did) {
    const ask = askFor(claim, contributor.did, store)
    const answer = ask ? answerFor(ask, contributor.did, store) : undefined
    if (!ask) return null
    const yes = answer?.value.acknowledged === true
    Icon = !answer ? Clock : yes ? CircleCheck : CircleX
    word = !answer ? 'Not answered yet' : yes ? 'Acknowledged' : 'Rejected'
    color = !answer ? t.atoms.text_contrast_medium.color : yes ? tones(t).positiveText : tones(t).negativeText
  }
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Icon size="xs" style={{color}} />
      <Text style={[a.text_xs, a.font_medium, {color}]}>{word}</Text>
    </View>
  )
}

export function ContributorList({contributors, claim}: {contributors: V[] | undefined; claim?: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const list = resolveContributors(contributors, store)
  const weighted = list.length > 1 && list.some(c => c.weight)
  return (
    <View style={[a.gap_lg]}>
      {list.map((c, i) => {
        const body = (
          <View style={[a.flex_row, a.gap_md, a.align_start]}>
            <Avatar image={c.image} size={40} colorKey={c.colorKey} name={c.name} />
            <View style={[a.flex_1, a.gap_xs, {minWidth: 0}]}>
              <View style={[a.flex_row, a.align_baseline, a.gap_xs, a.flex_wrap]}>
                <Text style={[a.text_md, a.font_semi_bold]} numberOfLines={1}>
                  {c.name}
                </Text>
                {c.secondary ? (
                  <Text style={[a.text_sm, t.atoms.text_contrast_medium, a.flex_shrink]} numberOfLines={1}>
                    {c.secondary}
                  </Text>
                ) : null}
              </View>
              {claim ? <ContributorAnswer claim={claim} contributor={c} /> : null}
              {c.role ? <Text style={[a.text_sm, a.font_medium, t.atoms.text_contrast_high]}>{c.role}</Text> : null}
              {c.roleDescription ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{c.roleDescription}</Text> : null}
              {c.period ? <PeriodText {...c.period} /> : null}
              {weighted && (
                <View style={[a.flex_row, a.align_center, a.gap_sm, a.pt_2xs]}>
                  <View style={[a.flex_1, a.rounded_full, a.overflow_hidden, {height: 6, backgroundColor: t.palette.contrast_50}]}>
                    <View style={[a.rounded_full, {height: 6, width: `${c.share * 100}%`, backgroundColor: t.palette.primary_500}]} />
                  </View>
                  <Text style={[a.text_xs, a.font_medium, {fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'right'}]}>
                    {c.weight ? percent(c.share) : '—'}
                  </Text>
                </View>
              )}
              {c.weight ? (
                <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
                  {propertyName('contributionWeight')} {c.weight}
                </Text>
              ) : null}
            </View>
          </View>
        )
        return c.href ? (
          <Link key={i} to={c.href} label={c.name} style={[a.rounded_md]}>
            {body}
          </Link>
        ) : (
          <View key={i}>{body}</View>
        )
      })}
    </View>
  )
}

/** Overlapping avatars, for list items. */
export function AvatarStack({contributors, size = 20}: {contributors: V[] | undefined; size?: number}) {
  const t = useTheme()
  const store = useStore()
  const list = resolveContributors(contributors, store).slice(0, 4)
  return (
    <View style={[a.flex_row]}>
      {list.map((c, i) => (
        <View key={i} style={[a.rounded_full, {marginLeft: i ? -size / 3 : 0, borderWidth: 1.5, borderColor: t.atoms.bg.backgroundColor}]}>
          <Avatar image={c.image} size={size} colorKey={c.colorKey} name={c.name} />
        </View>
      ))}
    </View>
  )
}
