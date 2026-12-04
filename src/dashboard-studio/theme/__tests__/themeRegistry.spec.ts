import { describe, expect, it } from 'vitest'
import {
  FLUX_STUDIO_THEME,
  FLUX_STUDIO_THEME_ID,
  StudioThemeRegistry,
  studioThemeRegistry,
} from '@/dashboard-studio/theme/themeRegistry'
import type { StudioThemeDefinition } from '@/dashboard-studio/theme/themeRegistry'

function makeTheme(id = 'test-theme'): StudioThemeDefinition {
  return {
    id,
    name: 'Test Theme',
    version: 1,
    tokens: {
      '--studio-canvas': 'var(--c-canvas)',
      '--studio-accent': 'var(--c-accent)',
    },
    chartSeries: ['var(--c-accent-deep)', 'var(--c-ink-2)'],
  }
}

describe('studioThemeRegistry', () => {
  it('exposes the built-in FLUX Claude theme from existing tokens', () => {
    const resolution = studioThemeRegistry.resolve(FLUX_STUDIO_THEME_ID)

    expect(resolution.fallback).toBe(false)
    expect(resolution.theme.id).toBe(FLUX_STUDIO_THEME_ID)
    expect(resolution.theme.tokens['--studio-canvas']).toBe('var(--c-canvas)')
    expect(resolution.theme.tokens['--studio-accent']).toBe('var(--c-accent)')
    expect(resolution.theme.chartSeries.length).toBeGreaterThan(0)
  })

  it('falls back to the built-in theme for an unknown id', () => {
    const resolution = studioThemeRegistry.resolve('missing')

    expect(resolution.fallback).toBe(true)
    expect(resolution.theme.id).toBe(FLUX_STUDIO_THEME_ID)
  })
})

describe('StudioThemeRegistry', () => {
  it('registers, lists and removes a theme', () => {
    const registry = new StudioThemeRegistry()
    const theme = makeTheme()

    registry.register(theme)
    expect(registry.get(theme.id)).toEqual(theme)
    expect(registry.list().map((item) => item.id)).toContain(theme.id)
    expect(registry.unregister(theme.id)).toBe(true)
    expect(registry.get(theme.id)).toBeUndefined()
    expect(registry.unregister(theme.id)).toBe(false)
  })

  it('rejects duplicate ids unless replace is explicit', () => {
    const registry = new StudioThemeRegistry()
    const theme = makeTheme()
    registry.register(theme)

    expect(() => registry.register({ ...theme, name: 'Duplicate' })).toThrow(/already registered/)
    expect(() =>
      registry.register({ ...theme, name: 'Replacement' }, { replace: true }),
    ).not.toThrow()
    expect(registry.get(theme.id)?.name).toBe('Replacement')
  })

  it.each([
    [{ ...makeTheme(), id: ' ' }, /id/],
    [{ ...makeTheme(), version: 0 }, /version/],
    [{ ...makeTheme(), tokens: {} }, /tokens/],
    [{ ...makeTheme(), tokens: { '--studio-bad': '' } }, /token/i],
    [{ ...makeTheme(), tokens: { 'studio-bad': 'value' } }, /--/],
    [{ ...makeTheme(), chartSeries: [] }, /chartSeries/],
  ])('rejects invalid theme configuration', (theme, expected) => {
    const registry = new StudioThemeRegistry()

    expect(() => registry.register(theme)).toThrow(expected)
  })

  it('does not expose mutable token or palette references', () => {
    const registry = new StudioThemeRegistry()
    const tokens: Record<string, string> = {
      '--studio-canvas': 'var(--c-canvas)',
      '--studio-accent': 'var(--c-accent)',
    }
    const chartSeries = ['var(--c-accent-deep)', 'var(--c-ink-2)']
    const theme: StudioThemeDefinition = {
      id: 'test-theme',
      name: 'Test Theme',
      version: 1,
      tokens,
      chartSeries,
    }
    registry.register(theme)

    tokens['--studio-canvas'] = 'red'
    chartSeries.push('red')

    const stored = registry.get('test-theme')
    expect(stored?.tokens['--studio-canvas']).toBe('var(--c-canvas)')
    expect(stored?.chartSeries).toHaveLength(2)
  })

  it('keeps a built-in fallback when a registry has no themes', () => {
    const registry = new StudioThemeRegistry()
    const resolution = registry.resolve('anything')

    expect(resolution.fallback).toBe(true)
    expect(resolution.theme).toEqual(FLUX_STUDIO_THEME)
  })
})
