/**
 * An activity claim, laid out as the lexicon describes a hypercert: the claim
 * itself (title, period, work scope, contributors, locations, rights), then
 * the records other accounts have written about it, grouped by type.
 */
import {View} from 'react-native'

import {atoms as a, useBreakpoints, useTheme} from '#/alf'
import {Calendar, Contribution, Location, Rights, WorkScope as WorkScopeIcon} from '#/components/icons'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {ContextCounts} from '#/hypercert/ActivityClaimItem'
import {BacklinkSections} from '#/hypercert/Backlinks'
import {RecordBody} from '#/hypercert/bodies'
import {AvatarStack, ContributorList, resolveContributors} from '#/hypercert/Contributors'
import {Fields, hasFields} from '#/hypercert/Fields'
import {Hero} from '#/hypercert/Hero'
import {LocationCard} from '#/hypercert/LocationCard'
import {PeriodBar} from '#/hypercert/Period'
import {RecordChip} from '#/hypercert/RecordChip'
import {RecordPanel} from '#/hypercert/RecordPanel'
import {Section} from '#/hypercert/Section'
import {ScopeLine, WorkScopeView} from '#/hypercert/WorkScope'
import {fieldName} from '#/lexicon'
import {type AtRecord, isStrongRef, recordHref} from '#/lib/at'
import {formatDate, formatDuration} from '#/lib/format'
import {useStore} from '#/state/store'

const SHOWN = ['title', 'shortDescription', 'shortDescriptionFacets', 'description', 'image', 'contributors', 'workScope', 'startDate', 'endDate', 'locations', 'rights']

function Fact({icon: Icon, label, children}: {icon: typeof Calendar; label: string; children: React.ReactNode}) {
  const t = useTheme()
  return (
    <View style={[a.flex_row, a.gap_md, a.align_start]}>
      <View style={[a.pt_2xs]}>
        <Icon size="md" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_xs, {minWidth: 0}]}>
        <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{label}</Text>
        {children}
      </View>
    </View>
  )
}

/** Description values: an inline string, or a reference to another record. */
function Description({value}: {value: any}) {
  const t = useTheme()
  if (!value) return null
  if (isStrongRef(value)) return <RecordChip value={value} />
  if (typeof value.value === 'string') {
    return (
      <View style={[a.gap_md]}>
        {value.value.split(/\n{2,}/).map((p: string, i: number) => (
          <Text key={i} selectable style={[a.text_md, a.leading_relaxed, t.atoms.text_contrast_high]}>
            {p}
          </Text>
        ))}
      </View>
    )
  }
  return <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{value.$type}</Text>
}

export function ActivityClaimView({record}: {record: AtRecord}) {
  const t = useTheme()
  const store = useStore()
  const {gtPhone} = useBreakpoints()
  const v = record.value
  const contributors = resolveContributors(v.contributors, store)
  const locations = (v.locations ?? []).filter(isStrongRef)
  const rights = isStrongRef(v.rights) ? store.get(v.rights.uri) : undefined
  const duration = formatDuration(v.startDate, v.endDate)

  return (
    <View>
      <Hero record={record} title={v.title} text={v.shortDescription} image={v.image}>
        <View style={[a.gap_lg, a.pt_sm]}>
          {(v.startDate || v.endDate) && (
            <Fact icon={Calendar} label={`${fieldName('startDate')} – ${fieldName('endDate').toLowerCase()}`}>
              <Text style={[a.text_md, a.font_medium]}>
                {v.startDate ? formatDate(v.startDate) : '—'} – {v.endDate ? formatDate(v.endDate) : '—'}
                {duration ? <Text style={[a.text_md, t.atoms.text_contrast_medium]}>{` · ${duration}`}</Text> : null}
              </Text>
              <PeriodBar startDate={v.startDate} endDate={v.endDate} showScale />
            </Fact>
          )}
          {v.workScope && (
            <Fact icon={WorkScopeIcon} label={fieldName('workScope')}>
              <ScopeLine workScope={v.workScope} />
            </Fact>
          )}
          {contributors.length > 0 && (
            <Fact icon={Contribution} label={fieldName('contributors')}>
              <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                <AvatarStack contributors={v.contributors} size={22} />
                <Text style={[a.text_md, a.flex_1]} numberOfLines={2}>
                  {contributors.map(c => c.name).join(', ')}
                </Text>
              </View>
            </Fact>
          )}
          {locations.length > 0 && (
            <Fact icon={Location} label={fieldName('locations')}>
              <Text style={[a.text_md]} numberOfLines={2}>
                {locations.map((l: {uri: string}) => store.get(l.uri)?.value.name ?? 'Location').join(', ')}
              </Text>
            </Fact>
          )}
          {rights && (
            <Fact icon={Rights} label={fieldName('rights')}>
              <Text style={[a.text_md]}>
                {rights.value.rightsName} <Text style={[a.text_md, t.atoms.text_contrast_medium]}>({rights.value.rightsType})</Text>
              </Text>
            </Fact>
          )}
          <ContextCounts uri={record.uri} />
        </View>
      </Hero>

      {v.description && (
        <Section title={fieldName('description')}>
          <Description value={v.description} />
        </Section>
      )}

      {contributors.length > 0 && (
        <Section title={fieldName('contributors')} count={contributors.length} icon={Contribution}>
          <ContributorList contributors={v.contributors} />
        </Section>
      )}

      {v.workScope && v.workScope.$type !== 'org.hypercerts.claim.activity#workScopeString' && (
        <Section title={fieldName('workScope')} icon={WorkScopeIcon}>
          <WorkScopeView workScope={v.workScope} />
        </Section>
      )}

      {locations.length > 0 && (
        <Section title={fieldName('locations')} count={locations.length} icon={Location}>
          <View style={[gtPhone && [a.flex_row, a.flex_wrap], a.gap_md]}>
            {locations.map((l: {uri: string; cid: string}) => (
              <View key={l.uri} style={[gtPhone && {width: locations.length > 1 ? '48.5%' : '100%'}]}>
                <LocationCard value={l} />
              </View>
            ))}
          </View>
        </Section>
      )}

      {rights && (
        <Section title={fieldName('rights')} icon={Rights}>
          <Link
            to={recordHref(rights.uri)}
            label={`${fieldName('rights')}: ${rights.value.rightsName}`}
            style={[a.rounded_md, a.border, t.atoms.border_contrast_low, a.p_md]}
            hoverStyle={t.atoms.bg_contrast_25}>
            <RecordBody record={rights} />
          </Link>
        </Section>
      )}

      <BacklinkSections target={record.uri} />

      {hasFields(record, SHOWN) && (
        <Section title="Other properties">
          <Fields record={record} omit={SHOWN} />
        </Section>
      )}

      <RecordPanel record={record} />
    </View>
  )
}
