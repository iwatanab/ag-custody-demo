/**
 * The architecture, as tests (docs/ARCHITECTURE.md). The source is in
 * layers, and each layer may use only the layers below it; what each layer
 * holds is fixed; routes, colours and type sizes are each decided in one
 * place. A failure names the file and the rule. Fix it by moving the code to
 * where it belongs. Change a rule only with its reason, here and in
 * docs/ARCHITECTURE.md.
 */
import {readdirSync, readFileSync, statSync} from 'node:fs'
import {basename, join, relative} from 'node:path'
import {describe, expect, it} from 'vitest'

const ROOT = join(__dirname, '..')
const SRC = join(ROOT, 'src')

/**
 * Each layer, lowest first, and the layers it may import (packages aside).
 *
 * - demo: the demo network's data, built by `npm run demo:build`.
 * - env: the platform. alf: Bluesky's design tokens, themes and `tones`.
 * - lexicon: the record types, their names and validation.
 * - lib: pure functions, each with tests.
 * - state: what is kept: the session, records, conversations, the device.
 * - components: Bluesky-style primitives. They draw; they read no records.
 * - hypercert: views of records, from their lexicons.
 * - shell: the frame around the screens: navigation and Explore's chrome.
 * - screens: one per route. app: the routes, one file each.
 */
const LAYERS: Record<string, string[]> = {
  demo: [],
  env: [],
  alf: ['env'],
  lexicon: [],
  lib: ['lexicon'],
  state: ['demo', 'env', 'lexicon', 'lib'],
  components: ['alf', 'env', 'lib', 'state'],
  hypercert: ['alf', 'components', 'env', 'lexicon', 'lib', 'state'],
  shell: ['alf', 'components', 'env', 'hypercert', 'lexicon', 'lib', 'state'],
  screens: ['alf', 'components', 'env', 'hypercert', 'lexicon', 'lib', 'shell', 'state'],
  app: ['alf', 'components', 'env', 'screens', 'shell', 'state'],
}
/** The state components may use: the frame, the device and blob files. Never records or conversations. */
const COMPONENT_STATE = ['#/state/shell', '#/state/storage', '#/state/blobs']
/** Packages that draw or run on a platform, which pure functions never import. */
const UI_PACKAGES = /^(react|react-native|react-dom|expo|expo-[\w-]+|@expo\/[\w-]+|@bsky\.app\/[\w-]+|@react-native[\w-]*\/[\w-]+|lucide-react-native|react-native-[\w-]+)(\/|$)/

type Source = {path: string; layer: string; text: string; code: string; imports: string[]}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

/** The source with its comments blanked, keeping line numbers. */
function withoutComments(text: string) {
  return text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
}

const SOURCES: Source[] = walk(SRC)
  .filter(p => /\.tsx?$/.test(p))
  .map(abs => {
    const path = relative(SRC, abs)
    const layer = path.includes('/') ? path.split('/')[0] : basename(path).replace(/\.tsx?$/, '')
    const text = readFileSync(abs, 'utf8')
    const imports = [...text.matchAll(/(?:from|import)\s+'([^']+)'/g)].map(m => m[1])
    return {path, layer, text, code: withoutComments(text), imports}
  })
const code = SOURCES.filter(s => s.layer !== 'demo')
const layerOf = (spec: string) => spec.slice(2).split('/')[0]

/** Lines of a file's code that match, as "file:line: text". */
function matching(s: Source, re: RegExp) {
  return s.code.split('\n').flatMap((line, i) => (re.test(line) ? [`src/${s.path}:${i + 1}: ${line.trim().slice(0, 120)}`] : []))
}

describe('layers', () => {
  it('knows every folder of src as a layer', () => {
    for (const s of SOURCES) expect(LAYERS[s.layer], `src/${s.path} is in no layer`).toBeDefined()
  })

  it('imports only from the layers below', () => {
    const wrong = code.flatMap(s =>
      s.imports.filter(i => i.startsWith('#/') && layerOf(i) !== s.layer && !LAYERS[s.layer].includes(layerOf(i))).map(i => `src/${s.path} (${s.layer}) imports ${i}`),
    )
    expect(wrong).toEqual([])
  })

  it('keeps records and conversations out of components', () => {
    const wrong = code
      .filter(s => s.layer === 'components')
      .flatMap(s => s.imports.filter(i => i.startsWith('#/state/') && !COMPONENT_STATE.includes(i)).map(i => `src/${s.path} imports ${i}`))
    expect(wrong).toEqual([])
  })

  it('has no screen import another screen', () => {
    const wrong = code.filter(s => s.layer === 'screens').flatMap(s => s.imports.filter(i => i.startsWith('#/screens/')).map(i => `src/${s.path} imports ${i}`))
    expect(wrong).toEqual([])
  })
})

describe('what each layer holds', () => {
  it('keeps lib pure: no interface, no platform, no device', () => {
    const lib = code.filter(s => s.layer === 'lib')
    expect(lib.filter(s => s.path.endsWith('.tsx')).map(s => s.path)).toEqual([])
    expect(lib.flatMap(s => s.imports.filter(i => UI_PACKAGES.test(i)).map(i => `src/${s.path} imports ${i}`))).toEqual([])
    expect(lib.flatMap(s => matching(s, /\b(document|window|localStorage|navigator)\./))).toEqual([])
  })

  it('tests every lib module', () => {
    const tests = walk(join(ROOT, 'tests'))
      .filter(p => p.endsWith('.test.ts'))
      .map(p => readFileSync(p, 'utf8'))
      .join('\n')
    const untested = code.filter(s => s.layer === 'lib').filter(s => !tests.includes(`'#/lib/${s.path.slice('lib/'.length).replace(/\.ts$/, '')}'`))
    expect(untested.map(s => `src/${s.path}`)).toEqual([])
  })

  it('keeps views of records as views', () => {
    expect(code.filter(s => s.layer === 'hypercert' && !s.path.endsWith('.tsx')).map(s => s.path)).toEqual([])
  })

  it('makes every route file one line: the screen it renders', () => {
    const routes = code.filter(s => s.layer === 'app' && !basename(s.path).startsWith('_'))
    const thick = routes.filter(s => !/^import \{(\w+)\} from '#\/screens\/\w+'\n\nexport default \1\n$/.test(s.text))
    expect(thick.map(s => `src/${s.path}`)).toEqual([])
  })

  it('renders every screen from a route', () => {
    const app = code.filter(s => s.layer === 'app')
    const used = new Set(app.flatMap(s => s.imports))
    const orphans = code.filter(s => s.layer === 'screens').filter(s => !used.has(`#/${s.path.replace(/\.tsx?$/, '')}`))
    expect(orphans.map(s => `src/${s.path}`)).toEqual([])
  })

  it('opens every file with a comment saying what it holds', () => {
    const routes = (s: Source) => s.layer === 'app' && !basename(s.path).startsWith('_')
    const bare = code.filter(s => !routes(s) && !s.text.startsWith('/**'))
    expect(bare.map(s => `src/${s.path}`)).toEqual([])
  })
})

describe('one place for each decision', () => {
  it('writes routes only in src/lib/routes.ts', () => {
    const first = [
      ...new Set(
        walk(join(SRC, 'app')).map(p =>
          relative(join(SRC, 'app'), p)
            .split('/')[0]
            .replace(/\.tsx$/, ''),
        ),
      ),
    ].filter(n => !n.startsWith('_') && n !== 'index')
    const route = new RegExp(`['"\`]/(${first.join('|')})\\b|\\b(to|href)=["']/["']|\\b(push|replace|navigate)\\(['"]/['"]\\)|\\bhref: ['"]/['"]`)
    const written = code.filter(s => s.path !== 'lib/routes.ts').flatMap(s => matching(s, route))
    expect(written).toEqual([])
  })

  it('chooses colours only in src/alf', () => {
    const colour = /['"`]#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/
    expect(code.filter(s => s.layer !== 'alf').flatMap(s => matching(s, colour))).toEqual([])
  })

  it('sets type only in src/alf and src/components', () => {
    const type = /\b(fontSize|lineHeight|letterSpacing|fontWeight|fontFamily)\s*:\s*['"\d]/
    expect(code.filter(s => s.layer !== 'alf' && s.layer !== 'components').flatMap(s => matching(s, type))).toEqual([])
  })
})
