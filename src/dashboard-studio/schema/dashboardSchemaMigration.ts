import { DASHBOARD_SCHEMA_VERSION } from '@/dashboard-studio/schema/dashboardSchema'
import {
  isPlainRecord,
  validateDashboardSchema,
} from '@/dashboard-studio/schema/dashboardSchemaValidation'
import type {
  DashboardSchemaIssue,
  DashboardSchemaResult,
} from '@/dashboard-studio/schema/dashboardSchemaValidation'

export interface DashboardSchemaMigration {
  from: number
  to: number
  migrate(input: Readonly<Record<string, unknown>>): Record<string, unknown>
}

function failure(code: DashboardSchemaIssue['code'], message: string): DashboardSchemaResult {
  return {
    ok: false,
    issues: [{ path: 'schemaVersion', code, message }],
  }
}

export class DashboardSchemaMigrator {
  private readonly currentVersion: number
  private readonly migrations: readonly DashboardSchemaMigration[]

  constructor(
    currentVersion: number = DASHBOARD_SCHEMA_VERSION,
    migrations: readonly DashboardSchemaMigration[] = [],
  ) {
    this.currentVersion = currentVersion
    this.migrations = migrations
  }

  parse(input: unknown): DashboardSchemaResult {
    if (!isPlainRecord(input)) {
      return validateDashboardSchema(input)
    }

    const initialVersion = input.schemaVersion
    if (typeof initialVersion !== 'number' || !Number.isInteger(initialVersion)) {
      return failure('invalid-version', 'Schema version must be an integer.')
    }
    if (initialVersion > this.currentVersion) {
      return failure(
        'unsupported-version',
        `Schema version ${initialVersion} is newer than supported version ${this.currentVersion}.`,
      )
    }

    let candidate = input
    let version = initialVersion

    while (version < this.currentVersion) {
      const migration = this.migrations.find((item) => item.from === version)
      if (!migration) {
        return failure(
          'unsupported-version',
          `No migration is registered from schema version ${version}.`,
        )
      }

      try {
        candidate = migration.migrate(candidate)
      } catch {
        return failure('migration-failed', `Migration from schema version ${version} failed.`)
      }

      if (migration.to <= version) {
        return failure('migration-failed', 'Schema migration must increase the version.')
      }
      version = migration.to
    }

    if (version !== this.currentVersion) {
      return failure(
        'unsupported-version',
        `Schema version ${version} does not match supported version ${this.currentVersion}.`,
      )
    }

    return validateDashboardSchema(candidate)
  }
}

export const dashboardSchemaMigrator = new DashboardSchemaMigrator()

export function parseDashboardSchema(input: unknown): DashboardSchemaResult {
  return dashboardSchemaMigrator.parse(input)
}
