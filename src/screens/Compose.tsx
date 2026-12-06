/**
 * Writing records. `/new` lists every record type the lexicons define, in
 * the documentation's sections; with `?about=` it lists only the types that
 * can point at that record or account. `/new/{nsid}` writes one, and
 * `/at/{repo}/{collection}/{rkey}/edit` updates one in place. Every record is
 * checked against its lexicon as it is written, and shown exactly as it will
 * be stored before anything is written to the repo.
 */
import {useEffect, useMemo, useRef, useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams, useRouter} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {ArrowLeft, Check, ChevronRight, Clock, Close, Globe, typeIcon, Warning} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {useToast} from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {RecordEditor} from '#/hypercert/editor/RecordEditor'
import {RecordChip} from '#/hypercert/RecordChip'
import {Json} from '#/hypercert/Value'
import {propertyName, recordType, SECTIONS, typeName} from '#/lexicon'
import {prune, validateRecord} from '#/lexicon/validate'
import {standingOf} from '#/lib/answers'
import {isDid, parseAtUri, tid} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'
import {errorPath, finishValue, startValue, typesAbout} from '#/lib/compose'
import {firstSentence} from '#/lib/format'
import {routes} from '#/lib/routes'
import {POINTERS} from '#/lib/social'
import {recentTypes} from '#/lib/suggest'
import {read, readNow, write} from '#/state/storage'
import {useStore} from '#/state/store'

const literalKey = (nsid: string) => {
  const k = recordType(nsid)?.key ?? 'tid'
  return k.startsWith('literal:') ? k.slice('literal:'.length) : undefined
}

/** `/new`: choose a record type. */
export function NewRecordScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {about} = useLocalSearchParams<{about?: string}>()
  const target = about ? String(about) : undefined
  // Likes, reposts and follows are one press from the action bar, not forms.
  const allowed = useMemo(() => (target ? new Set(typesAbout(target).map(x => x.nsid).filter(n => !POINTERS.has(n))) : undefined), [target])
  const targetRecord = target && !isDid(target) ? store.get(target) : undefined
  // What this account writes most, learned from its repo (never from a role).
  const recent = useMemo(
    () => recentTypes(store.repo(store.viewer), new Set([...POINTERS, 'org.hypercerts.context.acknowledgement', 'app.certified.badge.response'])).filter(n => !allowed || allowed.has(n)),
    [store, allowed],
  )
  const sections = recent.length ? [{title: 'Recently used', types: recent}, ...SECTIONS] : SECTIONS

  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{target ? 'Write a record about this' : 'New record'}</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.pt_lg, a.pb_md, a.gap_sm]}>
          <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>
            {target
              ? 'These record types can point at it. The new record goes in your repo and references it.'
              : 'Every record type in the Hypercerts lexicons. The record goes in your repo.'}
          </Text>
          {targetRecord ? (
            <RecordChip value={{uri: targetRecord.uri, cid: targetRecord.cid}} />
          ) : target && isDid(target) ? (
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              <Avatar image={store.profile(target)?.value.avatar} size={28} colorKey={target} name={store.displayName(target)} />
              <Text style={[a.text_md, a.font_semi_bold]}>{store.displayName(target)}</Text>
            </View>
          ) : null}
        </View>
        {sections.map(section => {
          const types = section.types.filter(nsid => !allowed || allowed.has(nsid))
          if (!types.length) return null
          return (
            <View key={section.title} style={[a.pt_md, a.border_t, t.atoms.border_contrast_low]}>
              <Text style={[gutters, a.text_sm, a.font_semi_bold, t.atoms.text_contrast_medium, a.pb_xs]}>{section.title}</Text>
              {types.map(nsid => {
                const Icon = typeIcon(nsid)
                const key = literalKey(nsid)
                const existing = key ? store.get(`at://${store.viewer}/${nsid}/${key}`) : undefined
                const href = existing
                  ? routes.edit(existing.uri)
                  : routes.composeType(nsid, {about: target})
                return (
                  <Link
                    key={nsid}
                    to={href}
                    label={`${existing ? 'Edit' : 'New'} ${typeName(nsid).toLowerCase()}`}
                    style={[gutters, a.py_md, a.flex_row, a.align_center, a.gap_md]}
                    hoverStyle={t.atoms.bg_contrast_25}>
                    <View style={[a.rounded_sm, a.align_center, a.justify_center, t.atoms.bg_contrast_50, {width: 40, height: 40}]}>
                      <Icon size="md" style={t.atoms.text} />
                    </View>
                    <View style={[a.flex_1, a.gap_2xs, {minWidth: 0}]}>
                      <Text style={[a.text_md, a.font_semi_bold]}>
                        {typeName(nsid)}
                        {existing ? <Text style={[a.text_sm, a.font_normal, t.atoms.text_contrast_medium]}> · yours, edit it</Text> : null}
                      </Text>
                      <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]} numberOfLines={2}>
                        {firstSentence(recordType(nsid)?.description ?? '')}
                      </Text>
                    </View>
                    <ChevronRight size="sm" style={t.atoms.text_contrast_low} />
                  </Link>
                )
              })}
            </View>
          )
        })}
      </Layout.Content>
    </Layout.Screen>
  )
}

/** `/new/{nsid}` */
export function NewRecordOfTypeScreen() {
  const {nsid, about, cid} = useLocalSearchParams<{nsid: string; about?: string; cid?: string}>()
  const store = useStore()
  const target = about ? String(about) : undefined
  const targetCid = cid ? String(cid) : target && !isDid(target) ? store.get(target)?.cid : undefined
  const initial = useMemo(() => startValue(String(nsid), target ? {target, cid: targetCid} : undefined), [nsid, target, targetCid])
  return <ComposeScreen nsid={String(nsid)} initial={initial} draftKey={`draft:${nsid}:${target ?? ''}`} />
}

/** `/at/{repo}/{collection}/{rkey}/edit` */
export function EditRecordScreen() {
  const params = useLocalSearchParams<{repo: string; collection: string; rkey: string}>()
  const store = useStore()
  const uri = `at://${decodeURIComponent(String(params.repo))}/${params.collection}/${decodeURIComponent(String(params.rkey))}`
  const record = store.get(uri)
  const gutters = useGutters([0, 'base'])
  if (!record || parseAtUri(uri).repo !== store.viewer) {
    return (
      <Layout.Screen>
        <Layout.Header.Outer>
          <Layout.Header.BackButton />
          <Layout.Header.Content>
            <Layout.Header.TitleText>Edit record</Layout.Header.TitleText>
          </Layout.Header.Content>
          <Layout.Header.Slot />
        </Layout.Header.Outer>
        <Layout.Content>
          <Text style={[gutters, a.py_2xl, a.text_md]}>Only records in your own repo can be edited.</Text>
        </Layout.Content>
      </Layout.Screen>
    )
  }
  const {$type: _type, ...value} = record.value
  return <ComposeScreen nsid={String(params.collection)} initial={value} editing={record.uri} />
}

/**
 * Keeps an unfinished new record on the device as it is typed, and offers it
 * back when the same form is opened again, as social apps keep drafts.
 */
function useDraft(key: string | undefined, initial: Record<string, unknown>, value: Record<string, unknown>, setValue: (v: Record<string, unknown>) => void) {
  const toast = useToast()
  const asked = useRef(false)
  // Saving starts only once the saved draft has been read, so an empty form
  // never overwrites a draft that is still being read (native reads are async).
  const [loaded, setLoaded] = useState(!key)
  useEffect(() => {
    if (!key || asked.current) return
    asked.current = true
    const offer = (saved: Record<string, unknown> | null | undefined) => {
      if (saved && JSON.stringify(saved) !== JSON.stringify(initial)) {
        setValue(saved)
        toast.show('Draft restored', {
          label: 'Discard',
          onPress: () => {
            setValue(initial)
            write(key, null)
          },
        })
      }
      setLoaded(true)
    }
    if (IS_WEB) offer(readNow<Record<string, unknown> | null>(key))
    else read<Record<string, unknown> | null>(key).then(offer)
  }, [key, initial, setValue, toast])
  useEffect(() => {
    if (!key || !loaded) return
    const id = setTimeout(() => write(key, JSON.stringify(value) === JSON.stringify(initial) ? null : value), 400)
    return () => clearTimeout(id)
  }, [key, loaded, value, initial])
  return () => key && write(key, null)
}

/** "A", "A and B", "A, B and C". */
const inWords = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

function ComposeScreen({nsid, initial, editing, draftKey}: {nsid: string; initial: Record<string, unknown>; editing?: string; draftKey?: string}) {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const store = useStore()
  const router = useRouter()
  const gutters = useGutters([0, 'base'])
  const type = recordType(nsid)
  const [value, setValue] = useState<Record<string, unknown>>(initial)
  const clearDraft = useDraft(draftKey, initial, value, setValue)
  const toast = useToast()
  const [reviewing, setReviewing] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [rkey] = useState(() => (editing ? parseAtUri(editing).rkey : literalKey(nsid) ?? tid()))
  const [now] = useState(() => new Date())
  const editY = useRef(0)

  const review = (on: boolean) => {
    if (IS_WEB && on) editY.current = window.scrollY
    setReviewing(on)
  }
  useEffect(() => {
    if (IS_WEB) requestAnimationFrame(() => window.scrollTo(0, reviewing ? 0 : editY.current))
  }, [reviewing])

  const full = useMemo(() => finishValue(nsid, (prune(value) ?? {}) as Record<string, unknown>, now), [nsid, value, now])
  const problem = type ? validateRecord(nsid, full) : 'Unknown record type.'
  const cid = problem ? undefined : cidForRecord(full)
  const uri = `at://${store.viewer}/${nsid}/${rkey}`
  const verb = editing ? 'Update' : 'Create'
  // Who the record will wait on (docs/PRINCIPLES.md, 6): the accounts it is about or names, where the lexicons ask them.
  const asks = useMemo(() => (reviewing && cid ? standingOf({uri, cid, value: {...full, $type: nsid}}, store).map(s => s.did) : []), [reviewing, cid, uri, full, store])

  const close = () => (router.canGoBack() ? router.back() : router.replace(routes.home()))
  const save = () => {
    const {$type: _t, ...v} = full
    const record = editing ? store.putRecord(editing, v) : store.createRecord(nsid, v, rkey)
    clearDraft()
    router.replace(routes.record(record.uri))
    toast.show(`${typeName(nsid)} ${editing ? 'updated' : 'created'}`)
  }

  if (!type) {
    return (
      <Layout.Screen>
        <Layout.Header.Outer>
          <Layout.Header.BackButton />
          <Layout.Header.Content>
            <Layout.Header.TitleText>New record</Layout.Header.TitleText>
          </Layout.Header.Content>
          <Layout.Header.Slot />
        </Layout.Header.Outer>
        <Layout.Content>
          <Text style={[gutters, a.py_2xl, a.text_md]}>No record type is called {nsid}.</Text>
        </Layout.Content>
      </Layout.Screen>
    )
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
            onPress={() => (reviewing ? review(false) : close())}>
            <ButtonIcon icon={reviewing ? ArrowLeft : Close} size="lg" />
          </Button>
        </Layout.Header.Slot>
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            {reviewing ? 'Review record' : `${editing ? 'Edit' : 'New'} ${typeName(nsid).toLowerCase()}`}
          </Layout.Header.TitleText>
          <Layout.Header.SubtitleText mono>{nsid}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        {!reviewing && gtMobile ? (
          <Layout.Header.Action>
            <Button label="Review record" size="small" color="primary" onPress={() => (problem ? setAttempted(true) : review(true))}>
              <ButtonText>Review</ButtonText>
            </Button>
          </Layout.Header.Action>
        ) : (
          <Layout.Header.Slot />
        )}
      </Layout.Header.Outer>
      <Layout.Content key={reviewing ? 'review' : 'edit'}>
        {reviewing ? (
          <View style={[gutters, a.py_lg, a.gap_lg]}>
            <Text style={[a.text_md, a.leading_snug]}>
              {editing
                ? 'The record will be replaced in your repo under the same AT-URI, with a new CID. Strong references pinned to the old CID will show it as an earlier version.'
                : 'This record will be written to your repo. It is shown exactly as it will be stored.'}
            </Text>
            <View style={[a.gap_sm]}>
              <View style={[a.flex_row, a.gap_sm, a.align_start]}>
                <Globe size="sm" style={[t.atoms.text_contrast_medium, {marginTop: 2}]} />
                <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_high]}>
                  <Text style={[a.text_sm, a.font_semi_bold]}>Public. </Text>
                  Anyone can read it, in any app on the network, as soon as it is written. You can update or delete it later, but others may keep copies.
                </Text>
              </View>
              {asks.length ? (
                <View style={[a.flex_row, a.gap_sm, a.align_start]}>
                  <Clock size="sm" style={[t.atoms.text_contrast_medium, {marginTop: 2}]} />
                  <Text style={[a.flex_1, a.text_sm, a.leading_snug, t.atoms.text_contrast_high]}>
                    <Text style={[a.text_sm, a.font_semi_bold]}>Asks for an answer. </Text>
                    {`${inWords(asks.map(d => store.displayName(d)))} will see it waiting for their answer, and the answer will show with it.`}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={[a.gap_sm, a.p_md, a.rounded_md, a.border, t.atoms.border_contrast_low]}>
              <Detail label="Repo">
                <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                  <Avatar image={store.profile(store.viewer)?.value.avatar} size={24} colorKey={store.viewer} name={store.displayName(store.viewer)} />
                  <Text style={[a.text_sm, a.font_semi_bold]}>{store.displayName(store.viewer)}</Text>
                  <Text mono style={[a.text_xs, t.atoms.text_contrast_medium, a.flex_shrink]} numberOfLines={1}>
                    {store.viewer}
                  </Text>
                </View>
              </Detail>
              <Detail label={propertyName('uri')}>
                <Text mono selectable style={[a.text_sm]}>
                  {uri}
                </Text>
              </Detail>
              <Detail label={propertyName('cid')}>
                <Text mono selectable style={[a.text_sm]}>
                  {cid}
                </Text>
              </Detail>
            </View>
            <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
              <Button label={`${verb} record`} size="large" color="primary" onPress={save}>
                <ButtonText>{`${verb} record`}</ButtonText>
              </Button>
              <Button label="Back to editing" size="large" color="secondary" onPress={() => review(false)}>
                <ButtonText>Back to editing</ButtonText>
              </Button>
            </View>
            <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{propertyName('record')}</Text>
            <View style={[a.rounded_md, a.p_md, t.atoms.bg_contrast_25, a.border, t.atoms.border_contrast_low]}>
              <Json value={full} />
            </View>
          </View>
        ) : (
          <View style={[gutters, a.py_lg, a.gap_xl]}>
            <Text style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}>{firstSentence(type.description)}</Text>
            <RecordEditor nsid={nsid} value={value} onChange={setValue} errorAt={errorPath(problem)} error={problem} showAll={attempted} />
            <LexiconCheck problem={problem} nsid={nsid} />
            <View style={[a.flex_row, a.gap_sm]}>
              <Button label="Review record" size="large" color="primary" onPress={() => (problem ? setAttempted(true) : review(true))}>
                <ButtonText>Review record</ButtonText>
              </Button>
            </View>
          </View>
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}

function Detail({label, children}: {label: string; children: React.ReactNode}) {
  const t = useTheme()
  return (
    <View style={[a.gap_2xs]}>
      <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>{label}</Text>
      {children}
    </View>
  )
}

/** The record's standing against its lexicon, in words and with an icon. */
function LexiconCheck({problem, nsid}: {problem: string | null; nsid: string}) {
  const t = useTheme()
  const ok = !problem
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        a.flex_row,
        a.gap_sm,
        a.p_md,
        a.rounded_md,
        a.border,
        ok ? {borderColor: t.palette.positive_500, backgroundColor: t.palette.positive_25} : {borderColor: t.palette.contrast_200, backgroundColor: t.palette.contrast_25},
      ]}>
      {ok ? <Check size="md" style={{color: t.palette.positive_600}} /> : <Warning size="md" style={t.atoms.text_contrast_medium} />}
      <View style={[a.flex_1, a.gap_2xs]}>
        <Text style={[a.text_sm, a.font_semi_bold]}>{ok ? `Valid ${nsid} record` : `Not yet a valid ${nsid} record`}</Text>
        {problem && <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_medium]}>{problem.replace(/^Record\/?/, '')}</Text>}
      </View>
    </View>
  )
}
