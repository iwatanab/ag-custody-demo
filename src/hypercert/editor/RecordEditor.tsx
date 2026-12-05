/**
 * Edits any record from its lexicon. Each property gets the input its schema
 * calls for: text by length and format, dates as datetimes, known values as
 * choices, references through a record or account picker, unions by member,
 * lists item by item, objects as nested groups, blobs by upload. Labels are
 * the property names (propertyName) and the help text is the lexicon's own
 * description.
 */
import {createContext, useContext, useState} from 'react'
import {Pressable, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {tones} from '#/alf/tones'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import {ChevronDown, ChevronRight, Close, Plus} from '#/components/icons'
import {Input, Labeled} from '#/components/Input'
import {Text} from '#/components/Typography'
import {BlobInput} from '#/hypercert/editor/BlobInput'
import {AccountPicker, RecordPicker} from '#/hypercert/editor/Pickers'
import {absoluteRef, type LexProp, propertyName, recordType, resolveRef, STRONG_REF} from '#/lexicon'
import {DID_REF, fromDatetime, objectDef, refTargets, toDatetime} from '#/lib/compose'
import {firstSentence} from '#/lib/format'
import {matching, valuesInUse} from '#/lib/suggest'
import {useStore} from '#/state/store'

type Change = (v: unknown) => void

/** The record type being edited, so a property's editor can offer the values already in use for it. */
const EditingType = createContext<string | undefined>(undefined)

/** Properties set by the app rather than by hand. */
const AUTOMATIC = new Set(['createdAt'])
/** Properties this editor does not write: rich-text facets and signatures need other tools. */
const UNSUPPORTED_REFS = ['app.bsky.richtext.facet', 'app.certified.signature.defs#list', 'pub.leaflet.pages.linearDocument']

const unsupported = (p: LexProp, base: string): boolean => {
  if (p.type === 'array' && p.items) return unsupported(p.items, base)
  if (p.type === 'ref') return UNSUPPORTED_REFS.includes(absoluteRef(p.ref ?? '', base))
  if (p.type === 'union') return (p.refs ?? []).every(r => UNSUPPORTED_REFS.includes(absoluteRef(r, base)))
  return ['unknown', 'bytes', 'cid-link'].includes(p.type)
}

/** The first sentence of a description, for help text under a label. */
const brief = (d?: string) => (d ? firstSentence(d) : undefined)

export function RecordEditor({
  nsid,
  value,
  onChange,
  errorAt,
  error,
  showAll,
}: {
  nsid: string
  value: Record<string, unknown>
  onChange: (v: Record<string, unknown>) => void
  /** The property path the current validation problem points at. */
  errorAt: string[]
  error: string | null
  /** Show the problem even on properties not yet edited (after a review attempt). */
  showAll?: boolean
}) {
  const t = useTheme()
  const type = recordType(nsid)
  const [more, setMore] = useState(false)
  // A property's problem shows once it has been edited, so an empty form
  // does not open with errors.
  const [touched, setTouched] = useState<Set<string>>(() => new Set())
  if (!type) return null
  const required = new Set(type.schema.required ?? [])
  const entries = Object.entries(type.schema.properties).filter(([k, p]) => !AUTOMATIC.has(k) && !unsupported(p, nsid))
  const req = entries.filter(([k]) => required.has(k))
  const opt = entries.filter(([k]) => !required.has(k))
  const setKey = (k: string) => (v: unknown) => {
    if (!touched.has(k)) setTouched(new Set(touched).add(k))
    onChange({...value, [k]: v})
  }
  const optionalSet = opt.filter(([k]) => value[k] !== undefined && value[k] !== '').length
  const showOptional = more || opt.length <= 3

  const row = ([k, p]: [string, LexProp]) => (
    <PropertyEditor
      key={k}
      name={k}
      prop={p}
      base={nsid}
      value={value[k]}
      onChange={setKey(k)}
      required={required.has(k)}
      error={errorAt[0] === k && (showAll || touched.has(k)) ? error : null}
    />
  )

  return (
    <EditingType.Provider value={nsid}>
    <View style={[a.gap_xl]}>
      {req.map(row)}
      {opt.length > 0 && (
        <View style={[a.gap_xl]}>
          {opt.length > 3 && (
            <Pressable
              accessibilityRole="button"
              aria-expanded={showOptional}
              accessibilityLabel={`Optional properties, ${optionalSet} of ${opt.length} set`}
              onPress={() => setMore(!more)}
              style={[a.flex_row, a.align_center, a.gap_sm, a.py_sm, a.border_t, t.atoms.border_contrast_low]}>
              {showOptional ? <ChevronDown size="sm" style={t.atoms.text_contrast_medium} /> : <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />}
              <Text style={[a.text_md, a.font_semi_bold]}>Optional properties</Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                {optionalSet} of {opt.length} set
              </Text>
            </Pressable>
          )}
          {showOptional && opt.map(row)}
        </View>
      )}
    </View>
    </EditingType.Provider>
  )
}

export function PropertyEditor({
  name,
  prop,
  base,
  value,
  onChange,
  required,
  error,
  nested,
}: {
  name: string
  prop: LexProp
  base: string
  value: unknown
  onChange: Change
  required?: boolean
  error?: string | null
  nested?: boolean
}) {
  const label = propertyName(name)
  return (
    <Labeled label={label} hint={nested ? undefined : brief(prop.description)} error={error} required={required}>
      <ValueEditor label={label} prop={prop} base={base} value={value} onChange={onChange} property={nested ? undefined : name} />
    </Labeled>
  )
}

function ValueEditor({label, prop, base, value, onChange, property}: {label: string; prop: LexProp; base: string; value: unknown; onChange: Change; property?: string}) {
  switch (prop.type) {
    case 'string':
      return <StringEditor label={label} prop={prop} value={value} onChange={onChange} property={property} />
    case 'integer':
      return (
        <Input
          label={label}
          value={value === undefined ? '' : String(value)}
          onChangeText={s => onChange(s.trim() === '' ? undefined : /^-?\d+$/.test(s.trim()) ? Number(s.trim()) : s)}
          keyboardType="number-pad"
          placeholder={prop.minimum !== undefined && prop.maximum !== undefined ? `${prop.minimum}–${prop.maximum}` : undefined}
        />
      )
    case 'boolean':
      return <Choices label={label} options={['true', 'false']} labels={{true: 'Yes', false: 'No'}} value={value === undefined ? undefined : String(value)} onChange={v => onChange(v === undefined ? undefined : v === 'true')} />
    case 'blob':
      return <BlobInput label={label} accept={prop.accept} maxSize={prop.maxSize} value={value} onChange={onChange} />
    case 'array':
      return <ArrayEditor label={label} prop={prop} base={base} value={value} onChange={onChange} />
    case 'ref':
      return <RefEditor label={label} prop={prop} base={base} value={value} onChange={onChange} />
    case 'union':
      return <UnionEditor label={label} prop={prop} base={base} value={value} onChange={onChange} />
    case 'object':
      return <ObjectEditor def={prop} base={base} value={value} onChange={onChange} />
    default:
      return <Unsupported />
  }
}

function Unsupported() {
  const t = useTheme()
  return <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>This app does not edit this kind of value.</Text>
}

/** Chips that fill a property with a value: "Today" for dates, values in use for text. */
function Suggestions({label, values, onPick, describe}: {label: string; values: string[]; onPick: (v: string) => void; describe?: (v: string) => string}) {
  const t = useTheme()
  if (!values.length) return null
  return (
    <View accessibilityLabel={label} style={[a.flex_row, a.flex_wrap, a.gap_xs, a.align_center]}>
      {values.map(v => (
        <Pressable
          key={v}
          accessibilityRole="button"
          accessibilityLabel={describe ? describe(v) : `Use ${v}`}
          onPress={() => onPick(v)}
          style={({hovered, pressed}: any) => [
            a.rounded_full,
            a.border,
            t.atoms.border_contrast_low,
            {paddingHorizontal: 10, paddingVertical: 5},
            (hovered || pressed) && t.atoms.bg_contrast_50,
          ]}>
          <Text style={[a.text_sm, t.atoms.text_contrast_high]} numberOfLines={1}>
            {v}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

const today = () => new Date().toISOString().slice(0, 10)

function StringEditor({label, prop, value, onChange, property}: {label: string; prop: LexProp; value: unknown; onChange: Change; property?: string}) {
  const store = useStore()
  const nsid = useContext(EditingType)
  const text = typeof value === 'string' ? value : ''
  const set = (s: string) => onChange(s === '' ? undefined : s)
  if (prop.enum || prop.knownValues) {
    const options = prop.enum ?? prop.knownValues ?? []
    return (
      <View style={[a.gap_sm]}>
        <Choices label={label} options={options} value={options.includes(text) ? text : undefined} onChange={v => onChange(v)} />
        {!prop.enum && (
          <Input label={`${label}, another value`} value={options.includes(text) ? '' : text} onChangeText={set} placeholder="Another value" />
        )}
      </View>
    )
  }
  if (prop.format === 'datetime') {
    const date = fromDatetime(value)
    return (
      <View style={[a.gap_sm]}>
        <Input
          label={label}
          value={date}
          onChangeText={s => onChange(s.trim() === '' ? undefined : toDatetime(s))}
          placeholder="YYYY-MM-DD"
          mono
          autoCapitalize="none"
        />
        {date !== today() ? (
          <Suggestions label={`${label}: quick values`} values={['Today']} describe={() => `${label}: today`} onPick={() => onChange(toDatetime(today()))} />
        ) : null}
      </View>
    )
  }
  const long = (prop.maxGraphemes ?? 0) > 300 || (prop.maxLength ?? 0) > 3000
  const mono = ['uri', 'at-uri', 'did', 'cid', 'nsid', 'tid', 'record-key', 'handle', 'at-identifier'].includes(prop.format ?? '')
  // The network's own values for this property, narrowed by what is typed.
  const inUse = nsid && property && !prop.format && !long ? matching(valuesInUse(store.records, nsid, property), text) : []
  return (
    <View style={[a.gap_sm]}>
      <Input
        label={label}
        value={text}
        onChangeText={set}
        multiline={long}
        mono={mono}
        autoCapitalize={mono ? 'none' : 'sentences'}
        keyboardType={prop.format === 'uri' ? 'url' : 'default'}
        placeholder={prop.format === 'uri' ? 'https://' : prop.format === 'language' ? 'en' : undefined}
      />
      <Suggestions label={`${label}: values in use`} values={inUse} onPick={set} />
    </View>
  )
}

/** One choice from a set, shown as pills; choosing the selected one clears it. */
export function Choices({label, options, labels, value, onChange}: {label: string; options: string[]; labels?: Record<string, string>; value: string | undefined; onChange: (v: string | undefined) => void}) {
  const t = useTheme()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
      {options.map(o => {
        const selected = o === value
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={labels?.[o] ?? o}
            onPress={() => onChange(selected ? undefined : o)}
            style={[
              a.flex_row,
              a.align_center,
              a.gap_xs,
              a.rounded_full,
              a.border,
              {paddingHorizontal: 12, paddingVertical: 7},
              selected ? {backgroundColor: tones(t).primarySolid, borderColor: tones(t).primarySolid} : t.atoms.border_contrast_medium,
            ]}>
            {selected && <CheckDot />}
            <Text style={[a.text_sm, a.font_medium, selected ? {color: t.palette.white} : t.atoms.text]}>{labels?.[o] ?? o}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
function CheckDot() {
  const t = useTheme()
  return <View style={[{width: 6, height: 6, borderRadius: 3, backgroundColor: t.palette.white}]} />
}

function ArrayEditor({label, prop, base, value, onChange}: {label: string; prop: LexProp; base: string; value: unknown; onChange: Change}) {
  const t = useTheme()
  const items = Array.isArray(value) ? value : []
  const item = prop.items ?? {type: 'unknown'}
  const set = (next: unknown[]) => onChange(next.length ? next : undefined)
  // A list of strong references is one multi-select picker.
  if (item.type === 'ref' && absoluteRef(item.ref ?? '', base) === STRONG_REF) {
    return <RecordPicker label={label} targets={refTargets(prop)} value={items as {uri: string; cid: string}[]} multiple onChange={v => set(v as unknown[])} />
  }
  if (item.type === 'ref' && absoluteRef(item.ref ?? '', base) === DID_REF) {
    return (
      <AccountPicker
        label={label}
        value={(items as {did: string}[]).map(x => x.did)}
        multiple
        onChange={dids => set((dids as string[]).map(did => ({did})))}
      />
    )
  }
  const max = prop.maxLength
  return (
    <View style={[a.gap_sm]}>
      {items.map((x, i) => (
        <View key={i} style={[a.flex_row, a.gap_sm, a.align_start]}>
          <View style={[a.flex_1, item.type === 'string' ? undefined : [a.border_l, a.pl_md, t.atoms.border_contrast_medium, a.gap_sm]]}>
            {item.type !== 'string' && <Text style={[a.text_xs, a.font_semi_bold, t.atoms.text_contrast_medium]}>{`${label} ${i + 1}`}</Text>}
            <ValueEditor label={`${label} ${i + 1}`} prop={item} base={base} value={x} onChange={v => set(items.map((y, j) => (j === i ? v : y)).filter(y => y !== undefined))} />
          </View>
          <Button label={`Remove ${label.toLowerCase()} ${i + 1}`} variant="ghost" color="secondary" size="small" shape="round" onPress={() => set(items.filter((_, j) => j !== i))}>
            <ButtonIcon icon={Close} />
          </Button>
        </View>
      ))}
      {(max === undefined || items.length < max) && (
        <View style={[a.flex_row]}>
          <Button label={`Add to ${label.toLowerCase()}`} variant="solid" color="secondary" size="small" onPress={() => set([...items, item.type === 'string' ? '' : {}])}>
            <ButtonIcon icon={Plus} />
            <ButtonText>{items.length ? 'Add another' : 'Add'}</ButtonText>
          </Button>
        </View>
      )}
    </View>
  )
}

function RefEditor({label, prop, base, value, onChange}: {label: string; prop: LexProp; base: string; value: unknown; onChange: Change}) {
  const ref = absoluteRef(prop.ref ?? '', base)
  if (ref === STRONG_REF) {
    const v = value as {uri: string; cid: string} | undefined
    return <RecordPicker label={label} targets={refTargets(prop)} value={v ? [v] : []} onChange={r => onChange((r as {uri: string; cid: string}[])[0])} />
  }
  if (ref === DID_REF) {
    const v = value as {did: string} | undefined
    return <AccountPicker label={label} value={v?.did ? [v.did] : []} onChange={d => onChange((d as string[])[0] ? {did: (d as string[])[0]} : undefined)} />
  }
  const def = objectDef(prop.ref ?? '', base)
  if (!def) return <Unsupported />
  return <ObjectEditor def={def.def} base={def.id} value={value} onChange={onChange} />
}

/** An object's properties, required first, as a nested group. */
function ObjectEditor({def, base, value, onChange, typeName}: {def: LexProp; base: string; value: unknown; onChange: Change; typeName?: string}) {
  const t = useTheme()
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const required = new Set(def.required ?? [])
  const entries = Object.entries(def.properties ?? {})
    .filter(([, p]) => !unsupported(p, base))
    .sort(([x], [y]) => Number(required.has(y)) - Number(required.has(x)))
  const set = (k: string) => (x: unknown) => {
    const next = {...v, [k]: x}
    if (x === undefined) delete next[k]
    const keys = Object.keys(next).filter(key => key !== '$type')
    onChange(keys.length ? {...(typeName ? {$type: typeName} : {}), ...next} : undefined)
  }
  return (
    <View style={[a.gap_md, a.border_l, a.pl_md, t.atoms.border_contrast_medium]}>
      {entries.map(([k, p]) => (
        <PropertyEditor key={k} name={k} prop={p} base={base} value={v[k]} onChange={set(k)} required={required.has(k)} nested />
      ))}
    </View>
  )
}

/** A union: choose which member, then edit it. Members are named by their definition. */
function UnionEditor({label, prop, base, value, onChange}: {label: string; prop: LexProp; base: string; value: unknown; onChange: Change}) {
  const refs = (prop.refs ?? []).map(r => absoluteRef(r, base)).filter(r => !UNSUPPORTED_REFS.includes(r))
  const current = (value as {$type?: string} | undefined)?.$type
  const memberName = (r: string) => {
    if (r === STRONG_REF) return 'Record'
    if (r === DID_REF) return 'Account'
    const name = r.includes('#') ? r.slice(r.indexOf('#') + 1) : r.split('.').pop()!
    return propertyName(name)
  }
  const chosen = current && refs.includes(current) ? current : refs.length === 1 ? refs[0] : undefined
  return (
    <View style={[a.gap_sm]}>
      {refs.length > 1 && (
        <Choices
          label={`${label}: kind`}
          options={refs}
          labels={Object.fromEntries(refs.map(r => [r, memberName(r)]))}
          value={chosen}
          onChange={r => onChange(r ? {$type: r} : undefined)}
        />
      )}
      {chosen === STRONG_REF ? (
        <RecordPicker
          label={label}
          targets={refTargets(prop)}
          value={value && (value as {uri?: string}).uri ? [value as {uri: string; cid: string}] : []}
          onChange={r => {
            const ref = (r as {uri: string; cid: string}[])[0]
            onChange(ref ? {$type: STRONG_REF, ...ref} : {$type: STRONG_REF})
          }}
        />
      ) : chosen === DID_REF ? (
        <AccountPicker
          label={label}
          value={(value as {did?: string} | undefined)?.did ? [(value as {did: string}).did] : []}
          onChange={d => onChange({$type: DID_REF, did: (d as string[])[0]})}
        />
      ) : chosen ? (
        (() => {
          const def = resolveRef(chosen, base)
          return def && def.def.type === 'object' ? (
            <ObjectEditor def={def.def} base={def.id} value={value} onChange={x => onChange(x ?? {$type: chosen})} typeName={chosen} />
          ) : (
            <Unsupported />
          )
        })()
      ) : null}
    </View>
  )
}
