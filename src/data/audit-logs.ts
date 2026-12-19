import { USER_BY_ID } from '@/data/permissions'
import { WORKBENCH_SOURCE } from '@/data/workbench'
import type { LoginEvent, OperationEvent, OperationResult } from '@/data/workbench'
import { formatDateTime, formatDay, formatHour, recordsInWindow } from '@/data/workbenchStats'
import type { WorkbenchWindow } from '@/data/workbenchStats'

export type AuditKind = 'login' | 'operation'

export interface AuditRecord extends OperationEvent {
  actor: string
  source: string
  action: string
  elapsed: number | null
  params: Readonly<Record<string, boolean | number | string>>
}

const SAMPLE_SOURCES = ['192.0.2.18', '192.0.2.25', '198.51.100.44', '203.0.113.9']
const SAMPLE_OPERATIONS = [
  ['GET', '/api/dashboard/overview'],
  ['PUT', '/api/settings/appearance'],
  ['GET', '/api/roles'],
  ['POST', '/api/dictionary/items'],
  ['GET', '/api/teams'],
] as const

export const AUDIT_UI = {
  login: {
    title: '登录日志',
    description: '查看演示登录结果、来源与活动时段。',
  },
  operation: {
    title: '操作日志',
    description: '按操作人、请求地址或结果查询演示记录。',
  },
  sample: '演示数据 · Asia/Shanghai',
  period: '日志周期',
  query: '查询日志',
  queryHint: '账号、来源或请求地址',
  result: '执行结果',
  all: '全部结果',
  success: '成功',
  failed: '失败',
  apply: '查询',
  reset: '重置',
  download: '导出 CSV',
  count: '总次数',
  rate: '成功率',
  failures: '失败数',
  receipt: {
    rate: '操作成功率',
    ok: '次成功',
    total: '共',
    accounts: '个账号',
    sources: '个来源',
    failed: '次失败',
    latest: '最近失败',
    inspect: '查看失败记录 ↗',
    all: '查看全部结果 ↗',
    clear: '未发现失败记录',
  },
  actors: '不同账号',
  sources: '不同来源',
  activity: '登录活动',
  display: '活动显示',
  heatmap: '热力',
  trend: '趋势',
  heatmapHint: '选择小时格查看计数，方向键可在格子间切换。',
  peak: '高峰',
  levels: ['0', '1', '2–3', '4+'],
  withFailures: '含失败',
  records: '条记录',
  record: '记录编号',
  dayHour: '日期 / 小时',
  times: '次',
  detail: '查看详情',
  details: '操作详情',
  close: '关闭',
  params: '请求参数',
  empty: '当前条件下没有日志。',
  previous: '上一页',
  next: '下一页',
  loginAction: '登录',
  headers: ['时间', '账号', '事件 / 请求', '来源', '结果', '耗时'],
}

function loginRecord(event: LoginEvent, result: OperationResult): AuditRecord {
  return {
    ...event,
    result,
    actor: USER_BY_ID.get(event.userId)?.name ?? event.userId,
    source: SAMPLE_SOURCES[Number(event.id.slice(1)) % SAMPLE_SOURCES.length],
    action: AUDIT_UI.loginAction,
    elapsed: null,
    params: {},
  }
}

// 保留工作台的成功登录源，再为审计页补充独立的失败样本。
export function auditRecords(kind: AuditKind): AuditRecord[] {
  if (kind === 'login') {
    const sessions = WORKBENCH_SOURCE.loginEvents
    const failed = sessions
      .filter((_event, index) => index % 23 === 0)
      .map((event) =>
        loginRecord(
          { ...event, id: 'F' + event.id.slice(1), occurredAt: event.occurredAt - 1 },
          'failed',
        ),
      )
    return [...sessions.map((event) => loginRecord(event, 'success')), ...failed]
  }
  const users = [...USER_BY_ID.values()]
  return WORKBENCH_SOURCE.operationEvents.map((event, index) => {
    const [method, path] = SAMPLE_OPERATIONS[index % SAMPLE_OPERATIONS.length]
    return {
      ...event,
      actor: users[(index * 3) % users.length].name,
      source: SAMPLE_SOURCES[index % SAMPLE_SOURCES.length],
      action: method + ' ' + path,
      elapsed: 12 + ((index * 17) % 91),
      params: { sample: true, record: event.id, revision: 1 + (index % 4) },
    }
  })
}

export function auditRecordColumns(record: AuditRecord): string[] {
  return [
    formatDateTime(record.occurredAt),
    record.actor,
    record.action,
    record.source,
    AUDIT_UI[record.result],
    record.elapsed === null ? '—' : record.elapsed + ' ms',
  ]
}

export function filterAuditRecords(
  source: readonly AuditRecord[],
  window: WorkbenchWindow,
  query: string,
  result: OperationResult | '',
): AuditRecord[] {
  const keyword = query.trim().toLowerCase()
  return recordsInWindow(source, window.from, window.to)
    .filter(
      (record) =>
        (!result || record.result === result) &&
        [record.actor, record.source, record.action].join(' ').toLowerCase().includes(keyword),
    )
    .sort((a, b) => b.occurredAt - a.occurredAt || b.id.localeCompare(a.id))
}

export interface AuditHeatCell {
  readonly failures: number
  readonly level: number
  readonly start: number
  readonly count: number
  readonly label: string
}

export function auditHeatmap(
  records: readonly AuditRecord[],
  window: WorkbenchWindow,
): AuditHeatCell[][] {
  const hourMs = 3_600_000
  const hours = Math.ceil((window.to - window.from) / hourMs)
  const counts = new Array<number>(hours).fill(0)
  const failures = new Array<number>(hours).fill(0)
  for (const record of records) {
    if (record.occurredAt < window.from || record.occurredAt >= window.to) continue
    const hour = Math.floor((record.occurredAt - window.from) / hourMs)
    counts[hour] += 1
    if (record.result === 'failed') failures[hour] += 1
  }
  return Array.from({ length: Math.ceil(hours / 24) }, (_, day) =>
    counts.slice(day * 24, day * 24 + 24).map((count, index) => {
      const start = window.from + (day * 24 + index) * hourMs
      // 固定分档让同样的次数在各个周期保持同色，避免单小时峰值冲淡其他时段。
      const level = count >= 4 ? 3 : count >= 2 ? 2 : count
      return {
        start,
        count,
        level,
        failures: failures[day * 24 + index],
        label: formatDay(start) + ' ' + formatHour(start),
      }
    }),
  )
}

export function auditCsv(records: readonly AuditRecord[]): string {
  return [AUDIT_UI.headers, ...records.map(auditRecordColumns)]
    .map((row) => row.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
}
