/** Text search over record values. Pure, with tests. */

/** Every string in a value that reads as text, not as an identifier. */
export function textOf(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach(v => textOf(v, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '$type' || k === 'cid' || k === 'uri' || k === '$link') continue
      textOf(v, out)
    }
  } else if (typeof value === 'string' && !/^(at:\/\/|did:|bafy|0x)/.test(value) && !/^\d{4}-\d\d-\d\dT/.test(value)) {
    out.push(value)
  }
  return out
}

/** Whether every word of the query appears in the record's text (or its author's name). */
export function matches(value: unknown, query: string, author = '') {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return false
  const text = [...textOf(value), author].join(' ').toLowerCase()
  return words.every(w => text.includes(w))
}
