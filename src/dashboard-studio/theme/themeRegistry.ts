export interface StudioThemeDefinition {
  readonly id: string
  readonly name: string
  readonly version: number
  readonly tokens: Readonly<Record<string, string>>
  readonly chartSeries: readonly string[]
}

export interface StudioThemeResolution {
  readonly theme: StudioThemeDefinition
  readonly fallback: boolean
}

export const FLUX_STUDIO_THEME_ID = 'flux-claude'

export const FLUX_STUDIO_THEME: StudioThemeDefinition = {
  id: FLUX_STUDIO_THEME_ID,
  name: 'FLUX Claude',
  version: 1,
  tokens: {
    '--studio-canvas': 'var(--c-canvas)',
    '--studio-surface-card': 'var(--c-surface-card)',
    '--studio-surface': 'var(--c-surface)',
    '--studio-surface-dark': 'var(--c-dark)',
    '--studio-surface-dark-raised': 'var(--c-dark-2)',
    '--studio-ink': 'var(--c-ink)',
    '--studio-ink-muted': 'var(--c-ink-3)',
    '--studio-line': 'var(--c-line)',
    '--studio-accent': 'var(--c-accent)',
    '--studio-accent-strong': 'var(--c-accent-deep)',
    '--studio-accent-soft': 'var(--c-accent-soft)',
  },
  // Chart adapters resolve these variables at render time instead of duplicating hex values.
  chartSeries: ['var(--c-accent-deep)', 'var(--c-ink-2)', 'var(--c-ink-3)', 'var(--c-line-dash)'],
}

function cloneTheme(theme: StudioThemeDefinition): StudioThemeDefinition {
  return {
    ...theme,
    tokens: { ...theme.tokens },
    chartSeries: [...theme.chartSeries],
  }
}

function assertValidTheme(theme: StudioThemeDefinition): void {
  if (theme.id.trim() === '') {
    throw new Error('Theme id must be a non-empty string.')
  }
  if (theme.name.trim() === '') {
    throw new Error('Theme name must be a non-empty string.')
  }
  if (!Number.isInteger(theme.version) || theme.version <= 0) {
    throw new Error('Theme version must be a positive integer.')
  }

  const tokenEntries = Object.entries(theme.tokens)
  if (tokenEntries.length === 0) {
    throw new Error('Theme tokens must not be empty.')
  }
  tokenEntries.forEach(([key, value]) => {
    if (!key.startsWith('--')) {
      throw new Error('Theme token keys must start with --.')
    }
    if (value.trim() === '') {
      throw new Error('Theme token values must not be empty.')
    }
  })

  if (theme.chartSeries.length === 0) {
    throw new Error('Theme chartSeries must not be empty.')
  }
  if (theme.chartSeries.some((color) => color.trim() === '')) {
    throw new Error('Theme chartSeries values must not be empty.')
  }
}

export class StudioThemeRegistry {
  private readonly themes = new Map<string, StudioThemeDefinition>()
  private readonly fallbackTheme: StudioThemeDefinition

  constructor(fallbackTheme: StudioThemeDefinition = FLUX_STUDIO_THEME) {
    this.fallbackTheme = cloneTheme(fallbackTheme)
  }

  register(theme: StudioThemeDefinition, options: { replace?: boolean } = {}): void {
    assertValidTheme(theme)
    if (this.themes.has(theme.id) && options.replace !== true) {
      throw new Error(`Theme "${theme.id}" is already registered.`)
    }
    this.themes.set(theme.id, cloneTheme(theme))
  }

  unregister(id: string): boolean {
    return this.themes.delete(id)
  }

  get(id: string): StudioThemeDefinition | undefined {
    return this.themes.get(id)
  }

  list(): readonly StudioThemeDefinition[] {
    return Array.from(this.themes.values())
  }

  resolve(id: string): StudioThemeResolution {
    const theme = this.themes.get(id)
    if (theme) {
      return { theme, fallback: false }
    }

    return {
      theme: this.themes.get(this.fallbackTheme.id) ?? this.fallbackTheme,
      fallback: true,
    }
  }
}

export const studioThemeRegistry = new StudioThemeRegistry()
studioThemeRegistry.register(FLUX_STUDIO_THEME)
