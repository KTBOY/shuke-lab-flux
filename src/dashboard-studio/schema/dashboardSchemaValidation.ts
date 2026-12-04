import { DASHBOARD_SCHEMA_VERSION } from '@/dashboard-studio/schema/dashboardSchema'
import type { DashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'

export type DashboardSchemaIssueCode =
  | 'invalid-type'
  | 'missing-field'
  | 'invalid-version'
  | 'unsupported-version'
  | 'migration-failed'
  | 'duplicate-id'
  | 'invalid-layout'

export interface DashboardSchemaIssue {
  path: string
  code: DashboardSchemaIssueCode
  message: string
}

export type DashboardSchemaResult =
  { ok: true; value: DashboardSchema } | { ok: false; issues: readonly DashboardSchemaIssue[] }

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function addIssue(
  issues: DashboardSchemaIssue[],
  path: string,
  code: DashboardSchemaIssueCode,
  message: string,
): void {
  issues.push({ path, code, message })
}

function readString(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: DashboardSchemaIssue[],
): string | undefined {
  const value = record[key]
  if (value === undefined) {
    addIssue(issues, path, 'missing-field', 'Required string is missing.')
    return undefined
  }
  if (typeof value !== 'string' || value.trim() === '') {
    addIssue(issues, path, 'invalid-type', 'Expected a non-empty string.')
    return undefined
  }
  return value
}

function readPositiveInteger(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: DashboardSchemaIssue[],
): number | undefined {
  const value = record[key]
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    addIssue(issues, path, 'invalid-layout', 'Expected a positive integer.')
    return undefined
  }
  return value
}

function readNonNegativeInteger(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: DashboardSchemaIssue[],
): number | undefined {
  const value = record[key]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    addIssue(issues, path, 'invalid-layout', 'Expected a non-negative integer.')
    return undefined
  }
  return value
}

function validateLayout(value: unknown, path: string, issues: DashboardSchemaIssue[]): void {
  if (!isPlainRecord(value)) {
    addIssue(issues, path, 'invalid-layout', 'Layout must be an object.')
    return
  }

  readNonNegativeInteger(value, 'x', `${path}.x`, issues)
  readNonNegativeInteger(value, 'y', `${path}.y`, issues)
  readPositiveInteger(value, 'w', `${path}.w`, issues)
  readPositiveInteger(value, 'h', `${path}.h`, issues)

  if (value.minW !== undefined) {
    readPositiveInteger(value, 'minW', `${path}.minW`, issues)
  }
  if (value.minH !== undefined) {
    readPositiveInteger(value, 'minH', `${path}.minH`, issues)
  }
}

function validateWidget(
  value: unknown,
  path: string,
  widgetIds: Set<string>,
  issues: DashboardSchemaIssue[],
): void {
  if (!isPlainRecord(value)) {
    addIssue(issues, path, 'invalid-type', 'Widget must be an object.')
    return
  }

  const id = readString(value, 'id', `${path}.id`, issues)
  readString(value, 'type', `${path}.type`, issues)

  if (id !== undefined) {
    if (widgetIds.has(id)) {
      addIssue(issues, `${path}.id`, 'duplicate-id', 'Widget id must be unique.')
    } else {
      widgetIds.add(id)
    }
  }

  const version = value.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version <= 0) {
    addIssue(issues, `${path}.version`, 'invalid-version', 'Expected a positive integer version.')
  }

  if (!isPlainRecord(value.config)) {
    addIssue(issues, `${path}.config`, 'invalid-type', 'Widget config must be an object.')
  }

  validateLayout(value.layout, `${path}.layout`, issues)
}

function validatePage(
  value: unknown,
  path: string,
  pageIds: Set<string>,
  widgetIds: Set<string>,
  issues: DashboardSchemaIssue[],
): void {
  if (!isPlainRecord(value)) {
    addIssue(issues, path, 'invalid-type', 'Page must be an object.')
    return
  }

  const id = readString(value, 'id', `${path}.id`, issues)
  readString(value, 'title', `${path}.title`, issues)

  if (id !== undefined) {
    if (pageIds.has(id)) {
      addIssue(issues, `${path}.id`, 'duplicate-id', 'Page id must be unique.')
    } else {
      pageIds.add(id)
    }
  }

  if (!Array.isArray(value.widgets)) {
    addIssue(issues, `${path}.widgets`, 'invalid-type', 'Page widgets must be an array.')
    return
  }

  value.widgets.forEach((widget, index) => {
    validateWidget(widget, `${path}.widgets[${index}]`, widgetIds, issues)
  })
}

export function validateDashboardSchema(input: unknown): DashboardSchemaResult {
  if (!isPlainRecord(input)) {
    return {
      ok: false,
      issues: [{ path: '$', code: 'invalid-type', message: 'Dashboard schema must be an object.' }],
    }
  }

  const issues: DashboardSchemaIssue[] = []

  if (input.schemaVersion !== DASHBOARD_SCHEMA_VERSION) {
    if (input.schemaVersion === undefined) {
      addIssue(issues, 'schemaVersion', 'missing-field', 'Schema version is required.')
    } else if (typeof input.schemaVersion !== 'number') {
      addIssue(issues, 'schemaVersion', 'invalid-version', 'Schema version must be a number.')
    } else {
      addIssue(
        issues,
        'schemaVersion',
        'unsupported-version',
        `Expected schema version ${DASHBOARD_SCHEMA_VERSION}.`,
      )
    }
  }

  readString(input, 'id', 'id', issues)
  readString(input, 'name', 'name', issues)
  readString(input, 'themeId', 'themeId', issues)

  if (!Array.isArray(input.pages)) {
    addIssue(issues, 'pages', 'invalid-type', 'Dashboard pages must be an array.')
  } else {
    const pageIds = new Set<string>()
    const widgetIds = new Set<string>()
    input.pages.forEach((page, index) => {
      validatePage(page, `pages[${index}]`, pageIds, widgetIds, issues)
    })
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }

  return { ok: true, value: input as unknown as DashboardSchema }
}
