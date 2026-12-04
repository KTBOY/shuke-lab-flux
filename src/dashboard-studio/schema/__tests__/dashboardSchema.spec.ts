import { describe, expect, it } from 'vitest'
import {
  createDashboardSchema,
  DASHBOARD_SCHEMA_VERSION,
} from '@/dashboard-studio/schema/dashboardSchema'
import type {
  DashboardPageSchema,
  DashboardSchema,
} from '@/dashboard-studio/schema/dashboardSchema'
import {
  DashboardSchemaMigrator,
  parseDashboardSchema,
} from '@/dashboard-studio/schema/dashboardSchemaMigration'
import { validateDashboardSchema } from '@/dashboard-studio/schema/dashboardSchemaValidation'

function makePage(id = 'workspace'): DashboardPageSchema {
  return {
    id,
    title: 'Workspace',
    widgets: [
      {
        id: 'widget-1',
        type: 'metric',
        version: 1,
        config: { label: 'Themes' },
        layout: { x: 0, y: 0, w: 4, h: 2, minW: 2, minH: 1 },
      },
    ],
  }
}

function makeSchema(): DashboardSchema {
  return createDashboardSchema({
    id: 'studio',
    name: 'Studio',
    themeId: 'flux-claude',
    pages: [makePage()],
  })
}

describe('createDashboardSchema', () => {
  it('creates a current-version schema with empty pages by default', () => {
    const schema = createDashboardSchema({
      id: 'studio',
      name: 'Studio',
      themeId: 'flux-claude',
    })

    expect(schema.schemaVersion).toBe(DASHBOARD_SCHEMA_VERSION)
    expect(schema.pages).toEqual([])
  })
})

describe('validateDashboardSchema', () => {
  it('accepts a valid schema without mutating it', () => {
    const schema = makeSchema()
    const snapshot = JSON.stringify(schema)

    const result = validateDashboardSchema(schema)

    expect(result).toMatchObject({ ok: true, value: schema })
    expect(JSON.stringify(schema)).toBe(snapshot)
  })

  it('rejects non-object input', () => {
    const result = validateDashboardSchema([])

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({ path: '$', code: 'invalid-type' })
    }
  })

  it('reports missing fields, empty strings and invalid schema versions', () => {
    const result = validateDashboardSchema({
      schemaVersion: 2,
      id: '',
      themeId: 4,
      pages: 'nope',
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        'unsupported-version',
        'invalid-type',
        'missing-field',
        'invalid-type',
      ]),
    )
    expect(result.issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(['schemaVersion', 'id', 'name', 'themeId', 'pages']),
    )
  })

  it('rejects duplicate page ids', () => {
    const result = validateDashboardSchema(
      createDashboardSchema({
        id: 'studio',
        name: 'Studio',
        themeId: 'flux-claude',
        pages: [makePage('same'), makePage('same')],
      }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues).toContainEqual(
        expect.objectContaining({ path: 'pages[1].id', code: 'duplicate-id' }),
      )
    }
  })

  it('rejects duplicate widget ids across pages', () => {
    const secondPage: DashboardPageSchema = {
      ...makePage('second'),
      widgets: [
        {
          id: 'widget-1',
          type: 'other',
          version: 1,
          config: {},
          layout: { x: 0, y: 0, w: 2, h: 2 },
        },
      ],
    }

    const result = validateDashboardSchema(
      createDashboardSchema({
        id: 'studio',
        name: 'Studio',
        themeId: 'flux-claude',
        pages: [makePage(), secondPage],
      }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          path: 'pages[1].widgets[0].id',
          code: 'duplicate-id',
        }),
      )
    }
  })

  it.each([
    [{ x: -1, y: 0, w: 4, h: 2 }, 'x'],
    [{ x: 0, y: 0, w: 0, h: 2 }, 'w'],
    [{ x: 0, y: 0, w: 4.5, h: 2 }, 'w'],
    [{ x: 0, y: 0, w: 4, h: 2, minH: 0 }, 'minH'],
  ])('rejects invalid layout %o', (layout, field) => {
    const page = makePage()
    const widget = page.widgets[0]
    const result = validateDashboardSchema(
      createDashboardSchema({
        id: 'studio',
        name: 'Studio',
        themeId: 'flux-claude',
        pages: [
          {
            ...page,
            widgets: [{ ...widget, layout }],
          },
        ],
      }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          path: `pages[0].widgets[0].layout.${field}`,
          code: 'invalid-layout',
        }),
      )
    }
  })

  it('rejects non-object config and invalid widget versions', () => {
    const page = makePage()
    const widget = page.widgets[0]
    const result = validateDashboardSchema(
      createDashboardSchema({
        id: 'studio',
        name: 'Studio',
        themeId: 'flux-claude',
        pages: [
          {
            ...page,
            widgets: [{ ...widget, config: [], version: 0 }],
          } as unknown as DashboardPageSchema,
        ],
      }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.map((issue) => issue.path)).toEqual(
        expect.arrayContaining(['pages[0].widgets[0].version', 'pages[0].widgets[0].config']),
      )
    }
  })
})

describe('parseDashboardSchema', () => {
  it('accepts the current schema version', () => {
    expect(parseDashboardSchema(makeSchema()).ok).toBe(true)
  })

  it('rejects a future schema version', () => {
    const result = parseDashboardSchema({ ...makeSchema(), schemaVersion: 2 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          path: 'schemaVersion',
          code: 'unsupported-version',
        }),
      )
    }
  })

  it('rejects an old schema when no migration exists', () => {
    const result = parseDashboardSchema({ ...makeSchema(), schemaVersion: 0 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({
        path: 'schemaVersion',
        code: 'unsupported-version',
      })
    }
  })

  it('rejects a non-numeric version before validation', () => {
    const result = parseDashboardSchema({ ...makeSchema(), schemaVersion: '1' })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({
        path: 'schemaVersion',
        code: 'invalid-version',
      })
    }
  })

  it('rejects non-object input', () => {
    const result = parseDashboardSchema(null)

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({ path: '$', code: 'invalid-type' })
    }
  })

  it('runs registered migrations before validation', () => {
    const migrator = new DashboardSchemaMigrator(1, [
      {
        from: 0,
        to: 1,
        migrate: (input) => ({ ...input, schemaVersion: 1 }),
      },
    ])
    const result = migrator.parse({ ...makeSchema(), schemaVersion: 0 })

    expect(result.ok).toBe(true)
  })

  it('reports a failed migration', () => {
    const migrator = new DashboardSchemaMigrator(1, [
      {
        from: 0,
        to: 1,
        migrate: () => {
          throw new Error('broken migration')
        },
      },
    ])
    const result = migrator.parse({ ...makeSchema(), schemaVersion: 0 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({ code: 'migration-failed' })
    }
  })

  it('rejects a migration that does not increase the version', () => {
    const migrator = new DashboardSchemaMigrator(1, [
      {
        from: 0,
        to: 0,
        migrate: (input) => input,
      },
    ])
    const result = migrator.parse({ ...makeSchema(), schemaVersion: 0 })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues[0]).toMatchObject({ code: 'migration-failed' })
    }
  })
})
