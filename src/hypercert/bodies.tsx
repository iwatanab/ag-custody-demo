/**
 * The body of a record in a list, per record type. Each shows the properties
 * that say what the record is; the full record is one tap away.
 */
import {type ReactNode} from 'react'
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {ArrowRight, Check, Close} from '#/components/icons'
import {Text} from '#/components/Typography'
import {PeriodText} from '#/hypercert/Period'
import {Pill} from '#/hypercert/Pills'
import {AccountChip, RecordChip} from '#/hypercert/RecordChip'
import {ExternalUri} from '#/hypercert/Value'
import {propertyName} from '#/lexicon'
import {type AtRecord, isStrongRef} from '#/lib/at'
import {formatDate, formatNumber} from '#/lib/format'
import {headline, subline} from '#/lib/summary'
import {useStore} from '#/state/store'

type V = Record<string, any>

export function Figure({value, unit, label}: {value: string; unit?: string; label?: string}) {
  const t = useTheme()
  return (
    <View style={[a.gap_2xs]}>
      <View style={[a.flex_row, a.align_baseline, a.gap_xs, a.flex_wrap]}>
        <Text style={[a.text_3xl, a.font_bold, a.leading_tight, {fontVariant: ['tabular-nums']}]}>{formatNumber(value)}</Text>
        {unit ? <Text style={[a.text_md, a.font_medium, t.atoms.text_contrast_medium]}>{unit}</Text> : null}
      </View>
      {label ? <Text style={[a.text_sm, t.atoms.text_contrast_high]}>{label}</Text> : null}
    </View>
  )
}

/** An evaluation score on its own scale, with the numbers spelled out. */
export function ScoreBar({score}: {score: {min?: string; max?: string; value?: string}}) {
  const t = useTheme()
  const min = Number(score.min ?? 0)
  const max = Number(score.max ?? 0)
  const value = Number(score.value)
  const ok = Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(value) && max > min
  const frac = ok ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0
  return (
    <View style={[a.gap_xs]}>
      <View style={[a.flex_row, a.align_baseline, a.gap_xs]}>
        <Text style={[a.text_2xl, a.font_bold, a.leading_tight, {fontVariant: ['tabular-nums']}]}>{score.value}</Text>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          on a scale of {score.min} to {score.max}
        </Text>
      </View>
      {ok && (
        <View style={[a.w_full, a.rounded_full, a.overflow_hidden, {height: 6, backgroundColor: t.palette.contrast_50}]}>
          <View style={[a.rounded_full, {height: 6, width: `${frac * 100}%`, backgroundColor: t.palette.primary_500}]} />
        </View>
      )}
    </View>
  )
}

/** The sender, recipient or intermediary of a funding receipt. */
export function Party({value}: {value: unknown}) {
  const v = value as V | undefined
  if (!v) return null
  if (isStrongRef(v)) return <RecordChip value={v} />
  if (typeof v.did === 'string') return <AccountChip did={v.did} />
  if (typeof v.value === 'string') return <Text style={[a.text_sm, a.font_medium]}>{v.value}</Text>
  return null
}

function Muted({children}: {children: ReactNode}) {
  const t = useTheme()
  return <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>{children}</Text>
}

/**
 * A record's body. `titled` says the record's title is already shown just
 * above it (on the record's own page), so the body leaves out the property
 * that title is made from rather than repeat it.
 */
export function RecordBody({record, titled = false}: {record: AtRecord; titled?: boolean}) {
  const t = useTheme()
  const store = useStore()
  const v = record.value as V
  switch (v.$type) {
    case 'org.hypercerts.context.measurement':
      return (
        <View style={[a.gap_sm]}>
          <Figure value={String(v.value)} unit={v.unit} label={titled ? undefined : v.metric} />
          <PeriodText startDate={v.startDate} endDate={v.endDate} />
          {v.comment ? <Muted>{v.comment}</Muted> : null}
          {v.methodType ? (
            <View style={[a.flex_row, a.align_center, a.gap_xs]}>
              <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>{propertyName('methodType')}</Text>
              <Pill label={v.methodType} />
            </View>
          ) : null}
        </View>
      )
    case 'org.hypercerts.context.evaluation':
      return (
        <View style={[a.gap_sm]}>
          {v.score ? <ScoreBar score={v.score} /> : null}
          <Text style={[a.text_md, a.leading_snug]}>{v.summary}</Text>
          {(v.evaluators ?? []).length > 0 && (
            <View style={[a.flex_row, a.flex_wrap, a.align_center, a.gap_sm]}>
              <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>{propertyName('evaluators')}</Text>
              {(v.evaluators as {did: string}[]).map(e => (
                <AccountChip key={e.did} did={e.did} size={16} />
              ))}
            </View>
          )}
        </View>
      )
    case 'org.hypercerts.context.attachment':
      return (
        <View style={[a.gap_xs]}>
          <View style={[a.flex_row, a.align_center, a.gap_sm, a.flex_wrap]}>
            {v.contentType ? <Pill label={v.contentType} tone="primary" /> : null}
            {v.capturedAt ? <Muted>{`${propertyName('capturedAt')} ${formatDate(v.capturedAt)}`}</Muted> : null}
          </View>
          {titled ? null : <Text style={[a.text_md, a.font_semi_bold, a.leading_snug]}>{v.title}</Text>}
          {v.shortDescription ? <Muted>{v.shortDescription}</Muted> : null}
          {(v.content ?? []).map((c: V, i: number) =>
            typeof c.uri === 'string' ? <ExternalUri key={i} uri={c.uri} /> : null,
          )}
        </View>
      )
    case 'org.hypercerts.context.acknowledgement':
      return (
        <View style={[a.gap_xs]}>
          <View style={[a.flex_row]}>
            <Pill
              label={v.acknowledged ? 'Acknowledged' : 'Rejected'}
              icon={v.acknowledged ? Check : Close}
              tone={v.acknowledged ? 'positive' : 'negative'}
            />
          </View>
          {v.comment ? <Text style={[a.text_md, a.leading_snug]}>{v.comment}</Text> : null}
        </View>
      )
    case 'org.hypercerts.funding.receipt':
      return (
        <View style={[a.gap_sm]}>
          <View style={[a.flex_row, a.align_center, a.gap_sm, a.flex_wrap]}>
            {v.amount ? <Figure value={String(v.amount)} unit={v.currency} /> : null}
            {v.type ? <Pill label={v.type} tone="primary" /> : null}
          </View>
          <View style={[a.flex_row, a.align_center, a.gap_sm, a.flex_wrap]}>
            {v.from ? <Party value={v.from} /> : <Muted>{propertyName('from')} not given</Muted>}
            <ArrowRight size="sm" style={t.atoms.text_contrast_medium} />
            <Party value={v.to} />
          </View>
          <Muted>
            {[v.occurredAt ? formatDate(v.occurredAt) : undefined, v.paymentRail, v.netAmount ? `${propertyName('netAmount')} ${formatNumber(v.netAmount)} ${v.netCurrency ?? ''}` : undefined]
              .filter(Boolean)
              .join(' · ')}
          </Muted>
        </View>
      )
    case 'app.certified.badge.award': {
      const def = isStrongRef(v.badge) ? store.get(v.badge.uri)?.value : undefined
      return (
        <View style={[a.gap_sm]}>
          <View style={[a.flex_row, a.align_center, a.gap_sm]}>
            <Avatar image={def?.icon} size={36} shape="record" colorKey={v.badge?.uri ?? ''} name={def?.title} />
            <View style={[a.flex_1]}>
              <Text style={[a.text_md, a.font_semi_bold]}>{def?.title ?? 'Badge'}</Text>
              {def?.badgeType ? <Muted>{def.badgeType}</Muted> : null}
            </View>
          </View>
          {v.note ? <Text style={[a.text_md, a.leading_snug]}>{v.note}</Text> : null}
          <PeriodText startDate={v.validFrom} endDate={v.validUntil} withDuration={false} />
        </View>
      )
    }
    case 'org.hypercerts.claim.contribution':
      return (
        <View style={[a.gap_xs]}>
          <Text style={[a.text_md, a.font_semi_bold]}>{v.role}</Text>
          {v.contributionDescription ? <Muted>{v.contributionDescription}</Muted> : null}
          <PeriodText startDate={v.startDate} endDate={v.endDate} />
        </View>
      )
    case 'org.hypercerts.claim.rights':
      return (
        <View style={[a.gap_xs]}>
          <View style={[a.flex_row, a.align_center, a.gap_sm, a.flex_wrap]}>
            <Text style={[a.text_md, a.font_semi_bold]}>{v.rightsName}</Text>
            <Pill label={v.rightsType} mono />
          </View>
          <Muted>{v.rightsDescription}</Muted>
        </View>
      )
    case 'app.certified.feed.like':
    case 'app.certified.feed.repost':
    case 'app.certified.graph.entityFollow':
      return null
    case 'app.certified.badge.response':
      return (
        <View style={[a.flex_row]}>
          <Pill label={v.response} icon={v.response === 'accepted' ? Check : Close} tone={v.response === 'accepted' ? 'positive' : 'negative'} />
        </View>
      )
    default: {
      const h = headline(record)
      const s = subline(record)
      return (
        <View style={[a.gap_xs]}>
          <Text style={[a.text_md, a.font_semi_bold, a.leading_snug]} numberOfLines={2}>
            {h}
          </Text>
          {s ? <Muted>{s}</Muted> : null}
        </View>
      )
    }
  }
}
