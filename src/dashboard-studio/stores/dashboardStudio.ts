import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { createDashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'
import type {
  DashboardPageSchema,
  DashboardSchema,
} from '@/dashboard-studio/schema/dashboardSchema'
import { parseDashboardSchema } from '@/dashboard-studio/schema/dashboardSchemaMigration'
import type { DashboardSchemaIssue } from '@/dashboard-studio/schema/dashboardSchemaValidation'
import { FLUX_STUDIO_THEME_ID, studioThemeRegistry } from '@/dashboard-studio/theme/themeRegistry'
import { DASHBOARD_STUDIO_DEFAULTS } from '@/data/dashboardStudio'

function createDefaultSchema(): DashboardSchema {
  return createDashboardSchema({
    id: DASHBOARD_STUDIO_DEFAULTS.dashboardId,
    name: DASHBOARD_STUDIO_DEFAULTS.dashboardName,
    themeId: FLUX_STUDIO_THEME_ID,
    pages: [
      {
        id: DASHBOARD_STUDIO_DEFAULTS.pageId,
        title: DASHBOARD_STUDIO_DEFAULTS.pageTitle,
        widgets: [],
      },
    ],
  })
}

export const useDashboardStudioStore = defineStore('dashboard-studio', () => {
  const schema = shallowRef<DashboardSchema>(createDefaultSchema())
  const activePageId = ref(schema.value.pages[0]?.id ?? '')
  const schemaIssues = shallowRef<readonly DashboardSchemaIssue[]>([])

  const activePage = computed<DashboardPageSchema | undefined>(() =>
    schema.value.pages.find((page) => page.id === activePageId.value),
  )
  const themeResolution = computed(() => studioThemeRegistry.resolve(schema.value.themeId))
  const theme = computed(() => themeResolution.value.theme)
  const themeFallback = computed(() => themeResolution.value.fallback)

  function loadSchema(input: unknown): boolean {
    const result = parseDashboardSchema(input)
    if (!result.ok) {
      schemaIssues.value = result.issues
      return false
    }

    schema.value = result.value
    schemaIssues.value = []

    if (!result.value.pages.some((page) => page.id === activePageId.value)) {
      activePageId.value = result.value.pages[0]?.id ?? ''
    }

    return true
  }

  function selectPage(pageId: string): void {
    if (schema.value.pages.some((page) => page.id === pageId)) {
      activePageId.value = pageId
    }
  }

  function reset(): void {
    schema.value = createDefaultSchema()
    activePageId.value = schema.value.pages[0]?.id ?? ''
    schemaIssues.value = []
  }

  return {
    schema,
    activePageId,
    schemaIssues,
    activePage,
    theme,
    themeFallback,
    loadSchema,
    selectPage,
    reset,
  }
})
