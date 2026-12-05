import {readFileSync} from 'node:fs'
import {join} from 'node:path'

import {describe, expect, it} from 'vitest'

import {DEFAULT_COLOR_MODE, DEFAULT_DARK_THEME, themeFor} from '#/lib/appearance'

describe('appearance', () => {
  it('is light on a new device, even when the operating system is dark', () => {
    expect(themeFor(DEFAULT_COLOR_MODE, DEFAULT_DARK_THEME, 'dark')).toBe('light')
    expect(themeFor(DEFAULT_COLOR_MODE, DEFAULT_DARK_THEME, 'light')).toBe('light')
  })
  it('follows the operating system only when System is chosen, and Dark uses the chosen dark theme', () => {
    expect(themeFor('system', 'dim', 'dark')).toBe('dim')
    expect(themeFor('system', 'dim', 'light')).toBe('light')
    expect(themeFor('dark', 'dark', 'light')).toBe('dark')
  })
  it('paints the same defaults before the app loads', () => {
    const page = readFileSync(join(__dirname, '../public/index.html'), 'utf8')
    expect(page).toContain(`read('appearance.colorMode', '${DEFAULT_COLOR_MODE}')`)
    expect(page).toContain(`read('appearance.darkTheme', '${DEFAULT_DARK_THEME}')`)
  })
})
