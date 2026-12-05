/** Saves text as a file from the browser. Web only; callers check IS_WEB. */
export function download(name: string, text: string, type = 'application/json') {
  const blob = new Blob([text], {type})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** A file name from any text: lowercase words joined by hyphens. */
export const fileName = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'records'
