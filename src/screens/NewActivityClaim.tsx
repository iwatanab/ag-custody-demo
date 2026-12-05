/**
 * Creates an `org.hypercerts.claim.activity` record. The form follows the
 * lexicon's property order; each label is the property name and each hint is
 * the lexicon's description. The record is validated as it is written, and
 * shown exactly as it will be stored before it is created.
 */
import {useEffect, useMemo, useRef, useState} from 'react'
import {Pressable, View} from 'react-native'
import {useRouter} from 'expo-router'

import {atoms as a, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {ArrowLeft, Check, Close, Plus, Warning} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {TextField} from '#/components/TextField'
import {H2, Text} from '#/components/Typography'
import {Section} from '#/hypercert/Section'
import {Json} from '#/hypercert/Value'
import {fieldName, propertyOf, typeName} from '#/lexicon'
import {prune, validateRecord} from '#/lexicon/validate'
import {type AtRecord, recordHref} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'
import {IS_WEB} from '#/env'
import {useStore} from '#/state/store'

const NSID = 'org.hypercerts.claim.activity'
const hint = (p: string) => propertyOf(NSID, p)?.description

type Contributor = {identity: string; role: string; weight: string}

function Label({name, required}: {name: string; required?: boolean}) {
  const t = useTheme()
  return (
    <View style={[a.gap_2xs, a.pb_xs]}>
      <Text style={[a.text_sm, a.font_semi_bold]}>
        {fieldName(name)}
        {required ? <Text style={[a.text_sm, {color: t.palette.negative_500}]}> required</Text> : null}
      </Text>
      {hint(name) ? <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>{hint(name)}</Text> : null}
    </View>
  )
}

function Choice({label, selected, onPress}: {label: string; selected: boolean; onPress: () => void}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{checked: selected}}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        a.flex_row,
        a.align_center,
        a.gap_xs,
        a.rounded_full,
        a.border,
        {paddingHorizontal: 12, paddingVertical: 6},
        selected ? {backgroundColor: t.palette.primary_50, borderColor: t.palette.primary_500} : t.atoms.border_contrast_low,
      ]}>
      {selected ? <Check size="xs" style={{color: t.palette.primary_600}} /> : null}
      <Text style={[a.text_sm, a.font_medium, selected ? {color: t.palette.primary_600} : t.atoms.text_contrast_high]}>{label}</Text>
    </Pressable>
  )
}

const toDatetime = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00.000Z` : d || undefined)
const ref = (r: AtRecord) => ({uri: r.uri, cid: r.cid})

export function NewActivityClaimScreen() {
  const t = useTheme()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const [title, setTitle] = useState('')
  const [shortDescription, setShortDescription] = useState('')
  const [description, setDescription] = useState('')
  const [scopeTags, setScopeTags] = useState<string[]>([])
  const [scopeText, setScopeText] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [contributors, setContributors] = useState<Contributor[]>([{identity: store.viewer, role: '', weight: ''}])
  const [locations, setLocations] = useState<string[]>([])
  const [rights, setRights] = useState<string | undefined>()
  const [reviewing, setReviewing] = useState(false)
  // The review starts at the top; going back returns to the form where the
  // reader left it.
  const editY = useRef(0)
  const review = (on: boolean) => {
    if (IS_WEB && on) editY.current = window.scrollY
    setReviewing(on)
  }
  useEffect(() => {
    if (IS_WEB) requestAnimationFrame(() => window.scrollTo(0, reviewing ? 0 : editY.current))
  }, [reviewing])
  const [createdAt] = useState(() => new Date().toISOString())

  const tags = store.list('org.hypercerts.workscope.tag')
  const locationRecords = store.list('app.certified.location')
  const rightsRecords = store.list('org.hypercerts.claim.rights')

  const value = useMemo(() => {
    const used = tags.filter(tag => scopeTags.includes(tag.uri))
    const workScope = used.length
      ? {
          $type: 'org.hypercerts.workscope.cel',
          expression: `scope.hasAll([${used.map(u => JSON.stringify(u.value.key)).join(', ')}])`,
          usedTags: used.map(ref),
          version: 'v1',
          createdAt,
        }
      : scopeText.trim()
        ? {$type: 'org.hypercerts.claim.activity#workScopeString', scope: scopeText.trim()}
        : undefined
    const rightsRecord = rightsRecords.find(r => r.uri === rights)
    return prune({
      $type: NSID,
      title: title.trim(),
      shortDescription: shortDescription.trim(),
      description: description.trim() ? {$type: 'org.hypercerts.defs#descriptionString', value: description.trim()} : undefined,
      contributors: contributors
        .filter(c => c.identity.trim())
        .map(c => ({
          contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: c.identity.trim()},
          contributionWeight: c.weight.trim() || undefined,
          contributionDetails: c.role.trim() ? {$type: 'org.hypercerts.claim.activity#contributorRole', role: c.role.trim()} : undefined,
        })),
      workScope,
      startDate: toDatetime(startDate.trim()),
      endDate: toDatetime(endDate.trim()),
      locations: locationRecords.filter(l => locations.includes(l.uri)).map(ref),
      rights: rightsRecord ? ref(rightsRecord) : undefined,
      createdAt,
    }) as Record<string, unknown> & {$type: string}
  }, [title, shortDescription, description, scopeTags, scopeText, startDate, endDate, contributors, locations, rights, createdAt, tags, locationRecords, rightsRecords])

  const problem = validateRecord(NSID, value ?? {$type: NSID})
  const dateProblem =
    startDate && endDate && toDatetime(startDate)! > toDatetime(endDate)! ? `${fieldName('endDate')} is before ${fieldName('startDate').toLowerCase()}.` : null
  const ready = !problem && !dateProblem
  const cid = ready ? cidForRecord(value) : undefined

  const create = () => {
    const record = store.createRecord(NSID, value)
    router.replace(recordHref(record.uri) as never)
  }

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.Slot>
          <Button
            label={reviewing ? 'Back to editing' : 'Cancel'}
            size="small"
            variant="ghost"
            color="secondary"
            shape="round"
            onPress={() => (reviewing ? review(false) : router.canGoBack() ? router.back() : router.replace('/'))}>
            <ButtonIcon icon={reviewing ? ArrowLeft : Close} size="lg" />
          </Button>
        </Layout.Header.Slot>
        <Layout.Header.Content>
          <Layout.Header.TitleText>{reviewing ? 'Review record' : `New ${typeName(NSID).toLowerCase()}`}</Layout.Header.TitleText>
          <Layout.Header.SubtitleText mono>{NSID}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content key={reviewing ? 'review' : 'edit'}>
        {reviewing ? (
          <View>
            <View style={[gutters, a.py_lg, a.gap_md]}>
              <Text style={[a.text_md, a.leading_snug]}>
                This record will be written to your repo. It is shown exactly as it will be stored.
              </Text>
              <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                <Avatar image={store.profile(store.viewer)?.value.avatar} size={32} seed={store.viewer} name={store.displayName(store.viewer)} />
                <View>
                  <Text style={[a.text_sm, a.font_semi_bold]}>{store.displayName(store.viewer)}</Text>
                  <Text mono style={[a.text_xs, t.atoms.text_contrast_medium]}>
                    {store.viewer}
                  </Text>
                </View>
              </View>
              <View style={[a.gap_xs]}>
                <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{fieldName('collection')}</Text>
                <Text mono style={[a.text_sm]}>
                  {NSID}
                </Text>
                <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium, a.pt_xs]}>{fieldName('cid')}</Text>
                <Text mono selectable style={[a.text_sm]}>
                  {cid}
                </Text>
              </View>
              <View style={[a.flex_row, a.flex_wrap, a.gap_sm, a.py_xs]}>
                <Button label="Create record" size="large" color="primary" onPress={create}>
                  <ButtonText>Create record</ButtonText>
                </Button>
                <Button label="Back to editing" size="large" color="secondary" onPress={() => review(false)}>
                  <ButtonText>Back to editing</ButtonText>
                </Button>
              </View>
              <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{fieldName('record')}</Text>
              <View style={[a.rounded_md, a.p_md, t.atoms.bg_contrast_25, a.border, t.atoms.border_contrast_low]}>
                <Json value={value} />
              </View>
            </View>
          </View>
        ) : (
          <View>
            <View style={[gutters, a.py_lg, a.gap_lg]}>
              <View>
                <Label name="title" required />
                <TextField label={fieldName('title')} value={title} onChangeText={setTitle} placeholder={fieldName('title')} />
              </View>
              <View>
                <Label name="shortDescription" required />
                <TextField label={fieldName('shortDescription')} value={shortDescription} onChangeText={setShortDescription} multiline />
              </View>
              <View>
                <Label name="description" />
                <TextField label={fieldName('description')} value={description} onChangeText={setDescription} multiline />
              </View>
            </View>

            <Section title={fieldName('workScope')}>
              <View style={[a.gap_md]}>
                <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>{hint('workScope')}</Text>
                <Text style={[a.text_sm, a.font_semi_bold]}>{typeName('org.hypercerts.workscope.tag', 2)}</Text>
                <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                  {tags.map(tag => (
                    <Choice
                      key={tag.uri}
                      label={tag.value.name}
                      selected={scopeTags.includes(tag.uri)}
                      onPress={() => setScopeTags(s => (s.includes(tag.uri) ? s.filter(x => x !== tag.uri) : [...s, tag.uri]))}
                    />
                  ))}
                </View>
                {scopeTags.length === 0 && (
                  <View>
                    <Text style={[a.text_sm, a.font_semi_bold, a.pb_xs]}>{fieldName('scope')}</Text>
                    <TextField label={fieldName('scope')} value={scopeText} onChangeText={setScopeText} placeholder={fieldName('scope')} />
                  </View>
                )}
              </View>
            </Section>

            <Section title={`${fieldName('startDate')} and ${fieldName('endDate').toLowerCase()}`}>
              <View style={[a.flex_row, a.gap_md]}>
                <View style={[a.flex_1]}>
                  <Label name="startDate" />
                  <TextField label={fieldName('startDate')} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" mono />
                </View>
                <View style={[a.flex_1]}>
                  <Label name="endDate" />
                  <TextField label={fieldName('endDate')} value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" mono invalid={!!dateProblem} />
                </View>
              </View>
            </Section>

            <Section title={fieldName('contributors')} count={contributors.length}>
              <View style={[a.gap_lg]}>
                <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>{hint('contributors')}</Text>
                {contributors.map((c, i) => (
                  <View key={i} style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low]}>
                    <Text style={[a.text_sm, a.font_semi_bold]}>{fieldName('identity')}</Text>
                    <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                      {store.accounts.slice(0, 6).map(did => (
                        <Choice
                          key={did}
                          label={`@${store.handle(did)}`}
                          selected={c.identity === did}
                          onPress={() => setContributors(cs => cs.map((x, j) => (j === i ? {...x, identity: did} : x)))}
                        />
                      ))}
                    </View>
                    <TextField
                      label={fieldName('identity')}
                      value={c.identity}
                      onChangeText={v => setContributors(cs => cs.map((x, j) => (j === i ? {...x, identity: v} : x)))}
                      placeholder="did:plc:… or a URI"
                      mono
                    />
                    <View style={[a.flex_row, a.gap_md]}>
                      <View style={[a.flex_1]}>
                        <Text style={[a.text_sm, a.font_semi_bold, a.pb_xs]}>{fieldName('role')}</Text>
                        <TextField label={fieldName('role')} value={c.role} onChangeText={v => setContributors(cs => cs.map((x, j) => (j === i ? {...x, role: v} : x)))} />
                      </View>
                      <View style={{width: 120}}>
                        <Text style={[a.text_sm, a.font_semi_bold, a.pb_xs]}>{fieldName('contributionWeight')}</Text>
                        <TextField
                          label={fieldName('contributionWeight')}
                          value={c.weight}
                          onChangeText={v => setContributors(cs => cs.map((x, j) => (j === i ? {...x, weight: v} : x)))}
                          keyboardType="decimal-pad"
                          mono
                        />
                      </View>
                    </View>
                    {contributors.length > 1 && (
                      <View style={[a.flex_row]}>
                        <Button label="Remove" size="tiny" variant="ghost" color="secondary" onPress={() => setContributors(cs => cs.filter((_, j) => j !== i))}>
                          <ButtonText>Remove</ButtonText>
                        </Button>
                      </View>
                    )}
                  </View>
                ))}
                <View style={[a.flex_row]}>
                  <Button label="Add contributor" size="small" color="secondary" onPress={() => setContributors(cs => [...cs, {identity: '', role: '', weight: ''}])}>
                    <ButtonIcon icon={Plus} />
                    <ButtonText>Add</ButtonText>
                  </Button>
                </View>
              </View>
            </Section>

            <Section title={fieldName('locations')}>
              <View style={[a.gap_md]}>
                <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>{hint('locations')}</Text>
                <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                  {locationRecords.map(l => (
                    <Choice
                      key={l.uri}
                      label={String(l.value.name ?? l.value.locationType)}
                      selected={locations.includes(l.uri)}
                      onPress={() => setLocations(s => (s.includes(l.uri) ? s.filter(x => x !== l.uri) : [...s, l.uri]))}
                    />
                  ))}
                </View>
              </View>
            </Section>

            <Section title={fieldName('rights')}>
              <View style={[a.gap_md]}>
                <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_medium]}>{hint('rights')}</Text>
                <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                  {rightsRecords.map(r => (
                    <Choice key={r.uri} label={`${r.value.rightsName} (${r.value.rightsType})`} selected={rights === r.uri} onPress={() => setRights(rights === r.uri ? undefined : r.uri)} />
                  ))}
                </View>
              </View>
            </Section>

            <View style={[gutters, a.py_lg, a.gap_md, a.border_t, t.atoms.border_contrast_low]}>
              <H2 style={[a.text_lg, a.font_semi_bold]}>Lexicon check</H2>
              {ready ? (
                <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                  <Check size="md" style={{color: t.palette.positive_600}} />
                  <Text style={[a.text_md]}>Valid against {NSID}</Text>
                </View>
              ) : (
                <View style={[a.flex_row, a.align_start, a.gap_sm]}>
                  <Warning size="md" style={{color: t.palette.negative_500}} />
                  <Text style={[a.text_md, a.flex_1]}>{dateProblem ?? problem}</Text>
                </View>
              )}
              <View style={[a.flex_row]}>
                <Button label="Review record" size="large" color="primary" disabled={!ready} onPress={() => review(true)}>
                  <ButtonText>Review record</ButtonText>
                </Button>
              </View>
            </View>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
