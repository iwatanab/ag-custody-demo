/**
 * The lexicons: every record type under the documentation's section headings,
 * and for each type its records and its schema, read from the lexicon itself.
 */
import {useState} from 'react'
import {View} from 'react-native'
import {useLocalSearchParams} from 'expo-router'

import {atoms as a, useBreakpoints, useGutters, useTheme} from '#/alf'
import {typeIcon} from '#/components/icons'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {TabBar} from '#/components/TabBar'
import {H1, H2, Text} from '#/components/Typography'
import {ActivityClaimItem} from '#/hypercert/ActivityClaimItem'
import {Pill} from '#/hypercert/Pills'
import {RecordRow} from '#/hypercert/RecordRow'
import {propertyName, type LexProp, lexiconDoc, recordType, SECTIONS, typeLabel, typeName} from '#/lexicon'
import {routes} from '#/lib/routes'
import {useStore} from '#/state/store'

export function LexiconsScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.MenuButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Lexicons</Layout.Header.TitleText>
          <Layout.Header.SubtitleText>@hypercerts-org/lexicon 2.1.0</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        {SECTIONS.map((section, si) => (
          <View key={section.title} style={[si > 0 && [a.border_t, t.atoms.border_contrast_low]]}>
            <View style={[gutters, a.pt_lg, a.pb_sm, a.flex_row, a.align_baseline, a.gap_sm, a.flex_wrap]}>
              <H2 style={[a.text_lg, a.font_semi_bold]}>{section.title}</H2>
              <Text mono style={[a.text_xs, t.atoms.text_contrast_medium]}>
                {section.namespace}
              </Text>
            </View>
            {section.types.map(nsid => {
              const type = recordType(nsid)
              const Icon = typeIcon(nsid)
              const n = store.list(nsid).length
              return (
                <Link
                  key={nsid}
                  to={routes.lexicon(nsid)}
                  label={typeName(nsid)}
                  style={[gutters, a.py_md, a.flex_row, a.gap_md]}
                  hoverStyle={t.atoms.bg_contrast_25}>
                  <View style={[a.pt_2xs]}>
                    <Icon size="lg" style={t.atoms.text_contrast_medium} />
                  </View>
                  <View style={[a.flex_1, a.gap_2xs, {minWidth: 0}]}>
                    <View style={[a.flex_row, a.align_baseline, a.gap_sm]}>
                      <Text style={[a.text_md, a.font_semi_bold, a.flex_shrink]}>{typeName(nsid)}</Text>
                      <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{n}</Text>
                    </View>
                    <Text mono style={[a.text_xs, t.atoms.text_contrast_medium]} numberOfLines={1}>
                      {nsid}
                    </Text>
                    {type?.description ? (
                      <Text style={[a.text_sm, a.leading_snug, t.atoms.text_contrast_high]} numberOfLines={2}>
                        {type.description}
                      </Text>
                    ) : null}
                  </View>
                </Link>
              )
            })}
          </View>
        ))}
      </Layout.Content>
    </Layout.Screen>
  )
}

function Constraint({children}: {children: string}) {
  const t = useTheme()
  return <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>{children}</Text>
}

/** One property of a schema: name, type, whether required, and its description. */
function SchemaPropertyRow({name, prop, required, base, first}: {name: string; prop: LexProp; required: boolean; base: string; first: boolean}) {
  const t = useTheme()
  const {gtPhone} = useBreakpoints()
  const gutters = useGutters([0, 'base'])
  const limits = [
    prop.maxLength !== undefined && `maxLength ${prop.maxLength}`,
    prop.maxGraphemes !== undefined && `maxGraphemes ${prop.maxGraphemes}`,
    prop.minimum !== undefined && `minimum ${prop.minimum}`,
    prop.maximum !== undefined && `maximum ${prop.maximum}`,
    prop.maxSize !== undefined && `maxSize ${prop.maxSize}`,
    prop.items?.maxLength !== undefined && `items maxLength ${prop.items.maxLength}`,
    prop.accept && `accept ${prop.accept.join(', ')}`,
  ].filter(Boolean) as string[]
  const known = prop.knownValues ?? prop.items?.knownValues ?? prop.enum
  return (
    <View style={[gutters, a.py_md, gtPhone ? [a.flex_row, a.gap_lg] : a.gap_xs, !first && [a.border_t, t.atoms.border_contrast_low]]}>
      <View style={[gtPhone && {width: 180}, a.gap_2xs]}>
        <Text mono selectable style={[a.text_sm, a.font_semi_bold]}>
          {name}
        </Text>
        <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>{propertyName(name)}</Text>
        {required ? (
          <View style={[a.flex_row, a.pt_2xs]}>
            <Pill label="required" tone="primary" />
          </View>
        ) : null}
      </View>
      <View style={[a.flex_1, a.gap_xs, {minWidth: 0}]}>
        <Text mono style={[a.text_xs, t.atoms.text_contrast_high]}>
          {typeLabel(prop, base)}
        </Text>
        {prop.description ? <Text style={[a.text_sm, a.leading_snug]}>{prop.description}</Text> : null}
        {known?.length ? (
          <View style={[a.flex_row, a.flex_wrap, a.gap_xs, a.pt_2xs]}>
            {known.map(k => (
              <Pill key={k} label={k} mono />
            ))}
          </View>
        ) : null}
        {limits.length ? <Constraint>{limits.join(' · ')}</Constraint> : null}
      </View>
    </View>
  )
}

function Schema({nsid}: {nsid: string}) {
  const t = useTheme()
  const gutters = useGutters([0, 'base'])
  const doc = lexiconDoc(nsid)
  const type = recordType(nsid)
  if (!doc || !type) return null
  const required = new Set(type.schema.required ?? [])
  const others = Object.entries(doc.defs).filter(([k]) => k !== 'main')
  return (
    <View>
      {Object.entries(type.schema.properties).map(([k, p], i) => (
        <SchemaPropertyRow key={k} name={k} prop={p} required={required.has(k)} base={nsid} first={i === 0} />
      ))}
      {others.map(([name, def]) => (
        <View key={name} style={[a.border_t, t.atoms.border_contrast_low]}>
          <View style={[gutters, a.pt_lg, a.pb_xs, a.gap_xs]}>
            <Text mono style={[a.text_md, a.font_semi_bold]}>
              #{name}
              <Text style={[a.text_xs, a.font_normal, t.atoms.text_contrast_medium]}>{`  ${def.type}`}</Text>
            </Text>
            {def.description ? <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{def.description}</Text> : null}
          </View>
          {Object.entries(def.properties ?? {}).map(([k, p], i) => (
            <SchemaPropertyRow key={k} name={k} prop={p} required={(def.required ?? []).includes(k)} base={`${nsid}#${name}`} first={i === 0} />
          ))}
        </View>
      ))}
    </View>
  )
}

export function LexiconScreen() {
  const t = useTheme()
  const store = useStore()
  const gutters = useGutters([0, 'base'])
  const {nsid: raw} = useLocalSearchParams<{nsid: string}>()
  const nsid = String(raw)
  const type = recordType(nsid)
  const records = store.list(nsid)
  const [tab, setTab] = useState(records.length ? 'records' : 'schema')
  const Icon = typeIcon(nsid)
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>{typeName(nsid)}</Layout.Header.TitleText>
          <Layout.Header.SubtitleText mono>{nsid}</Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[gutters, a.py_lg, a.gap_sm]}>
          <View style={[a.flex_row, a.align_center, a.gap_sm]}>
            <Icon size="xl" style={t.atoms.text} />
            <H1 style={[a.text_2xl, a.font_bold, a.leading_tight, a.flex_1]}>{typeName(nsid)}</H1>
          </View>
          <Text mono selectable style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {nsid}
          </Text>
          {type?.description ? <Text style={[a.text_md, a.leading_snug]}>{type.description}</Text> : null}
          {type ? (
            <View style={[a.flex_row, a.flex_wrap, a.gap_xs, a.pt_xs]}>
              <Pill label={`key: ${type.key}`} mono />
              <Pill label={`${Object.keys(type.schema.properties).length} properties`} />
              <Pill label={`${(type.schema.required ?? []).length} required`} />
            </View>
          ) : null}
        </View>
        <TabBar
          tabs={[
            {key: 'records', label: typeName(nsid, 2), count: records.length},
            {key: 'schema', label: 'Schema'},
          ]}
          selected={tab}
          onSelect={setTab}
        />
        {tab === 'schema' ? (
          <Schema nsid={nsid} />
        ) : records.length === 0 ? (
          <View style={[gutters, a.py_xl]}>
            <Text style={[a.text_md, t.atoms.text_contrast_medium]}>No records of this type in the demo data.</Text>
          </View>
        ) : (
          records.map((r, i) =>
            nsid === 'org.hypercerts.claim.activity' ? (
              <ActivityClaimItem key={r.uri} record={r} first={i === 0} />
            ) : (
              <RecordRow key={r.uri} record={r} first={i === 0} showType={false} />
            ),
          )
        )}
      </Layout.Content>
    </Layout.Screen>
  )
}
