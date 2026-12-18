import { describe, expect, it } from 'vitest'
import {
  auditCsv,
  auditHeatmap,
  auditRecordColumns,
  auditRecords,
  filterAuditRecords,
  AUDIT_UI,
} from '@/data/audit-logs'
import { WORKBENCH_SOURCE, WORKBENCH_RANGES } from '@/data/workbench'
import { buildWorkbenchSnapshot, rangeWindow, buildBuckets } from '@/data/workbenchStats'

const logins = auditRecords('login')
const operations = auditRecords('operation')
const week = rangeWindow(WORKBENCH_RANGES[1])

describe('日志筛选、分时计数与导出', () => {
  it('只包含窗口起点至终点之前的记录，整点归入下一格', () => {
    const input = [week.from - 1, week.from, week.from + 3600000, week.to - 1, week.to].map(
      (occurredAt, index) => ({ ...logins[index], occurredAt }),
    )
    const cells = auditHeatmap(input, week).flat()
    expect(cells.filter((c) => c.count).map((c) => c.start)).toEqual([
      week.from,
      week.from + 3600000,
      week.to - 3600000,
    ])
    expect(filterAuditRecords(input, week, '', '').map((row) => row.occurredAt)).toEqual([
      week.to - 1,
      week.from + 3600000,
      week.from,
    ])
  })
  it.each(WORKBENCH_RANGES)('$label 同一查询下热力、趋势与日志总数一致', (range) => {
    const window = rangeWindow(range)
    for (const filter of ['', 'success', 'failed'] as const) {
      const rows = filterAuditRecords(logins, window, '', filter)
      const cells = auditHeatmap(rows, window).flat()
      expect(cells).toHaveLength(range.hours)
      expect(cells.reduce((n, c) => n + c.count, 0)).toBe(rows.length)
      expect(cells.reduce((n, c) => n + c.failures, 0)).toBe(
        rows.filter((r) => r.result === 'failed').length,
      )
      expect(buildBuckets(rows, range).reduce((n, c) => n + c.count, 0)).toBe(rows.length)
    }
  })
  it('7 天包含四个色阶，高峰标到样本当天 17 点', () => {
    const cells = auditHeatmap(logins, week).flat()
    expect(new Set(cells.map((c) => c.level))).toEqual(new Set([0, 1, 2, 3]))
    expect(cells.reduce((best, c) => (best.count < c.count ? c : best))).toMatchObject({
      label: '12/09 17:00',
      level: 3,
    })
  })
  it('空查询的格子和失败次数全为零，CSV 只有标题', () => {
    const rows = filterAuditRecords(logins, week, 'no-such-event', '')
    expect(rows).toHaveLength(0)
    expect(
      auditHeatmap(rows, week)
        .flat()
        .every((c) => !c.count && !c.failures && !c.level),
    ).toBe(true)
    expect(auditCsv(rows).split('\r\n')).toHaveLength(1)
  })
  it('按地址和结果过滤，导出所有命中行，保留排序并转义双引号', () => {
    const rows = filterAuditRecords(operations, week, '  /API/  ', 'failed')
    const expected = operations.filter(
      (r) =>
        r.result === 'failed' &&
        r.occurredAt >= week.from &&
        r.occurredAt < week.to &&
        r.action.includes('/api/'),
    )
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.map((r) => r.id)).toEqual(
      expected
        .sort((a, b) => b.occurredAt - a.occurredAt || b.id.localeCompare(a.id))
        .map((r) => r.id),
    )
    const lines = auditCsv(rows).split('\r\n')
    expect(lines).toHaveLength(rows.length + 1)
    expect(lines[0]).toContain(AUDIT_UI.headers[0])
    expect(lines.slice(1)).toEqual(rows.map((r) => '"' + auditRecordColumns(r).join('","') + '"'))
    expect(auditCsv([{ ...rows[0], actor: 'test,"a"' }])).toContain('"test,""a"""')
    expect(
      auditCsv(filterAuditRecords(operations, week, '', '')).split('\r\n').length,
    ).toBeGreaterThan(16)
  })
})

it('成功率卡与操作日志的失败 ID 和统计数量一致', () => {
  const day = rangeWindow(WORKBENCH_RANGES[0])
  const { operationSuccess } = buildWorkbenchSnapshot(WORKBENCH_SOURCE, WORKBENCH_RANGES[2])
  const rows = filterAuditRecords(operations, day, '', 'failed')
  expect(rows).toHaveLength(operationSuccess.total - operationSuccess.ok)
  expect(rows.map((row) => row.id)).toEqual(
    WORKBENCH_SOURCE.operationEvents
      .filter((e) => e.occurredAt >= day.from && e.occurredAt < day.to && e.result === 'failed')
      .map((e) => e.id),
  )
})
