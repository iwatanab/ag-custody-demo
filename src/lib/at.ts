export type AtRecord = {uri: string; cid: string; value: Record<string, any> & {$type: string}}
export type StrongRef = {uri: string; cid: string}

export function parseAtUri(uri: string) {
  const [repo = '', collection = '', rkey = ''] = uri.slice('at://'.length).split('/')
  return {repo, collection, rkey}
}

/** App routes mirror AT-URIs: `at://did/collection/rkey` opens `/at/did/collection/rkey`. */
export const recordHref = (uri: string) => {
  const {repo, collection, rkey} = parseAtUri(uri)
  return `/at/${repo}/${collection}/${encodeURIComponent(rkey)}`
}
export const accountHref = (did: string) => `/at/${did}`
export const lexiconHref = (nsid: string) => `/lexicons/${nsid}`

export const isAtUri = (v: unknown): v is string => typeof v === 'string' && v.startsWith('at://')
export const isDid = (v: unknown): v is string => typeof v === 'string' && /^did:[a-z]+:[a-zA-Z0-9._:%-]+$/.test(v)
export const isStrongRef = (v: unknown): v is StrongRef =>
  !!v && typeof v === 'object' && isAtUri((v as StrongRef).uri) && typeof (v as StrongRef).cid === 'string'

const B32 = '234567abcdefghijklmnopqrstuvwxyz'
let lastTid = 0
/** A timestamp identifier, the record key most collections use. */
export function tid(now = Date.now()) {
  let micros = now * 1000
  if (micros <= lastTid) micros = lastTid + 1
  lastTid = micros
  let n = (BigInt(micros) << 10n) | 1n
  let out = ''
  for (let i = 0; i < 13; i++) {
    out = B32[Number(n & 31n)] + out
    n >>= 5n
  }
  return out
}

export const shorten = (s: string, head = 10, tail = 6) =>
  s.length <= head + tail + 1 ? s : `${s.slice(0, head)}…${s.slice(-tail)}`
