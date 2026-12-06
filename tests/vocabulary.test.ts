/**
 * Vocabulary policy: the app speaks only Hypercerts and AT Protocol.
 *
 * Record types and properties are named as the lexicons name them, and
 * nothing else in the code (identifiers, comments, strings, interface text)
 * may use the words of any subject matter. The demo data may be about
 * anything; its words must not leak into the app.
 *
 * Two lists decide what is off limits:
 * - tests/vocabulary/denied.txt: subject-matter words, banned outright.
 * - the demo data's own nouns (src/demo/*) that the Hypercerts lexicons do
 *   not use, unless tests/vocabulary/allowed.txt lists it with a reason.
 *
 * Run it with `npm run vocab`; `npm test` runs it too.
 */
import {readdirSync, readFileSync, statSync} from 'node:fs'
import {join, relative} from 'node:path'
import {describe, expect, it} from 'vitest'

const root = join(__dirname, '..')

/** Files that make up the app and its tooling, minus data and these lists. */
const SCAN_DIRS = ['src', 'tests', 'scripts', 'public']
const SCAN_FILES = ['app.json', 'package.json', 'metro.config.js', 'vitest.config.mts', 'tsconfig.json']
const SKIP = [/^src\/demo\//, /^src\/lexicon\/lexicons\.json$/, /^tests\/vocabulary\//, /\.(png|woff2?|ttf|otf|ico)$/, /OFL\.txt$/, /(^|\/)__pycache__\//]

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(join(root, dir))) {
    const p = join(dir, name)
    if (statSync(join(root, p)).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}
const files = [...SCAN_DIRS.flatMap(d => walk(d)), ...SCAN_FILES].filter(f => !SKIP.some(re => re.test(f)))

/** Splits text into lowercase words, breaking identifiers at case changes. */
export function words(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map(w => w.toLowerCase())
}

function list(file: string) {
  return readFileSync(join(root, file), 'utf8')
    .split('\n')
    .map(l => l.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map(l => l.split(/\s+/)[0].toLowerCase())
}

function stringsOf(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) v.forEach(x => stringsOf(x, out))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) (out.push(k), stringsOf(x, out))
  return out
}
const json = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8'))

const denied = list('tests/vocabulary/denied.txt')
const allowed = new Set(list('tests/vocabulary/allowed.txt'))
const lexiconWords = new Set(stringsOf(json('src/lexicon/lexicons.json')).flatMap(words))
/**
 * The demo data's own nouns: the words of the properties that name things
 * (titles, names, metrics, units, keys, roles) and of the account handles.
 * Long free text is left out, since it is mostly ordinary English.
 */
const NAMING = new Set(['title', 'name', 'displayName', 'legalName', 'metric', 'unit', 'key', 'role', 'rightsName', 'methodType', 'category'])
function namingStrings(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach(x => namingStrings(x, out))
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      if (NAMING.has(k) && typeof x === 'string') out.push(x)
      else namingStrings(x, out)
    }
  return out
}
const identities = json('src/demo/identities.json') as Record<string, {handle: string}>
const dataWords = new Set(
  [...namingStrings([json('src/demo/records.json'), json('src/demo/history.json')]), ...Object.values(identities).map(i => i.handle)]
    .flatMap(words)
    .filter(w => w.length >= 3 && !lexiconWords.has(w) && !allowed.has(w)),
)

function deniedBy(word: string): string | undefined {
  for (const d of denied) {
    if (d.endsWith('*')) {
      const stem = d.slice(0, -1)
      if (word.startsWith(stem) || (stem.length >= 5 && word.includes(stem))) return d
    } else if (word === d) return d
  }
}

type Hit = {word: string; rule: string; where: string}
function scan(): Hit[] {
  const hits: Hit[] = []
  for (const f of files) {
    const lines = readFileSync(join(root, f), 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const w of words(line)) {
        const rule = deniedBy(w) ?? (dataWords.has(w) ? 'demo data' : undefined)
        if (rule) hits.push({word: w, rule, where: `${relative(root, join(root, f))}:${i + 1}`})
      }
    })
  }
  return hits
}

describe('vocabulary', () => {
  it('splits identifiers into words', () => {
    expect(words('propertyName TextInput HTMLElement work_scope kebab-case')).toEqual([
      'property', 'name', 'text', 'input', 'html', 'element', 'work', 'scope', 'kebab', 'case',
    ])
  })

  it('reads the demo data', () => {
    expect(dataWords.size).toBeGreaterThan(20)
  })

  it('keeps subject-matter words out of the app', () => {
    const hits = scan()
    const byWord = new Map<string, Hit[]>()
    for (const h of hits) byWord.set(h.word, [...(byWord.get(h.word) ?? []), h])
    const report = [...byWord.entries()].map(
      ([w, hs]) => `${w} (${hs[0].rule}): ${hs.slice(0, 4).map(h => h.where).join(', ')}${hs.length > 4 ? ` and ${hs.length - 4} more` : ''}`,
    )
    expect(
      report,
      'Use the lexicons’ names (src/lexicon/names.ts, propertyName()) or neutral words. ' +
        'If a flagged word is a general word of software or the interface, add it to tests/vocabulary/allowed.txt with the reason.',
    ).toEqual([])
  })
})
