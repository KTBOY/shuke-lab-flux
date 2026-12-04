export const DASHBOARD_SCHEMA_VERSION = 1 as const

export interface WidgetLayoutSchema {
  x: number
  y: number
  w: number
  h: number
  minW?: number
  minH?: number
}

export interface WidgetInstanceSchema {
  id: string
  type: string
  version: number
  config: Readonly<Record<string, unknown>>
  layout: WidgetLayoutSchema
}

export interface DashboardPageSchema {
  id: string
  title: string
  widgets: readonly WidgetInstanceSchema[]
}

export interface DashboardSchema {
  schemaVersion: typeof DASHBOARD_SCHEMA_VERSION
  id: string
  name: string
  themeId: string
  pages: readonly DashboardPageSchema[]
}

export interface CreateDashboardSchemaInput {
  id: string
  name: string
  themeId: string
  pages?: readonly DashboardPageSchema[]
}

export function createDashboardSchema(input: CreateDashboardSchemaInput): DashboardSchema {
  return {
    schemaVersion: DASHBOARD_SCHEMA_VERSION,
    id: input.id,
    name: input.name,
    themeId: input.themeId,
    pages: input.pages ?? [],
  }
}
