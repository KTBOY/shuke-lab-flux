import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'
import type { DashboardPageSchema } from '@/dashboard-studio/schema/dashboardSchema'
import { useDashboardStudioStore } from '@/dashboard-studio/stores/dashboardStudio'
import { DASHBOARD_STUDIO_DEFAULTS } from '@/data/dashboardStudio'

function makePage(id: string, title = id): DashboardPageSchema {
  return { id, title, widgets: [] }
}

describe('useDashboardStudioStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts with a validated default schema and theme', () => {
    const store = useDashboardStudioStore()

    expect(store.schema.id).toBe(DASHBOARD_STUDIO_DEFAULTS.dashboardId)
    expect(store.schema.pages).toHaveLength(1)
    expect(store.activePage?.title).toBe(DASHBOARD_STUDIO_DEFAULTS.pageTitle)
    expect(store.schemaIssues).toEqual([])
    expect(store.theme.id).toBe('flux-claude')
    expect(store.themeFallback).toBe(false)
  })

  it('loads a valid schema and selects its first page', () => {
    const store = useDashboardStudioStore()
    const schema = createDashboardSchema({
      id: 'next',
      name: 'Next',
      themeId: 'flux-claude',
      pages: [makePage('summary'), makePage('details')],
    })

    expect(store.loadSchema(schema)).toBe(true)

    expect(store.schema.id).toBe('next')
    expect(store.activePageId).toBe('summary')
    expect(store.activePage?.id).toBe('summary')
    expect(store.schemaIssues).toEqual([])
  })

  it('keeps the current schema when validation fails', () => {
    const store = useDashboardStudioStore()
    const current = store.schema

    const loaded = store.loadSchema({ schemaVersion: 1, id: '', name: '', pages: [] })

    expect(loaded).toBe(false)
    expect(store.schema).toBe(current)
    expect(store.schemaIssues.length).toBeGreaterThan(0)
  })

  it('switches pages only when the target exists', () => {
    const store = useDashboardStudioStore()
    store.loadSchema(
      createDashboardSchema({
        id: 'pages',
        name: 'Pages',
        themeId: 'flux-claude',
        pages: [makePage('first'), makePage('second')],
      }),
    )

    store.selectPage('second')
    expect(store.activePage?.id).toBe('second')

    store.selectPage('missing')
    expect(store.activePage?.id).toBe('second')
  })

  it('falls back to the first page when a reload removes the active page', () => {
    const store = useDashboardStudioStore()
    store.loadSchema(
      createDashboardSchema({
        id: 'first',
        name: 'First',
        themeId: 'flux-claude',
        pages: [makePage('old')],
      }),
    )

    store.loadSchema(
      createDashboardSchema({
        id: 'second',
        name: 'Second',
        themeId: 'flux-claude',
        pages: [makePage('new')],
      }),
    )

    expect(store.activePageId).toBe('new')
    expect(store.activePage?.id).toBe('new')
  })

  it('marks an unknown theme as a fallback without rejecting the schema', () => {
    const store = useDashboardStudioStore()
    const loaded = store.loadSchema(
      createDashboardSchema({
        id: 'themed',
        name: 'Themed',
        themeId: 'missing-theme',
        pages: [makePage('page')],
      }),
    )

    expect(loaded).toBe(true)
    expect(store.themeFallback).toBe(true)
    expect(store.theme.id).toBe('flux-claude')
  })

  it('resets schema, issues and page selection', () => {
    const store = useDashboardStudioStore()
    store.loadSchema({ invalid: true })
    store.loadSchema(
      createDashboardSchema({
        id: 'next',
        name: 'Next',
        themeId: 'flux-claude',
        pages: [makePage('other')],
      }),
    )

    store.reset()

    expect(store.schema.id).toBe(DASHBOARD_STUDIO_DEFAULTS.dashboardId)
    expect(store.activePage?.title).toBe(DASHBOARD_STUDIO_DEFAULTS.pageTitle)
    expect(store.schemaIssues).toEqual([])
    expect(store.themeFallback).toBe(false)
  })
})
