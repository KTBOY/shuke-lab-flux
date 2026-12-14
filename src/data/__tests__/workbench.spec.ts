/**
 * @Author: zlc
 * @Description: 工作台数据层单测 —— 固定样本的验收数（合计 66 / 290 / 750、峰值 38、均值 2.8、
 *               近一小时 8 人、近 24 小时 54 次操作且 53 次成功、近 7 天 344 次）逐项按计划手写，
 *               再用合成记录压口径：左闭右开、等值时间排序、零记录与去重分母。
 */
import { describe, expect, it } from 'vitest'
import { PERMISSION_USERS } from '@/data/permissions'
import { WORKBENCH_ANCHOR_MS, WORKBENCH_RANGES, WORKBENCH_SOURCE } from '@/data/workbench'
import type {
  LoginEvent,
  WorkbenchRange,
  WorkbenchRangeId,
  WorkbenchSource,
} from '@/data/workbench'
import {
  buildWorkbenchSnapshot,
  countRecords,
  dailyBuckets,
  distinctUserCount,
  formatDelta,
  hoursWindow,
  rangeWindow,
  recordsInWindow,
  startOfDay,
  successRate,
  summarizeRange,
  summarizeScopes,
} from '@/data/workbenchStats'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

function rangeOf(id: WorkbenchRangeId): WorkbenchRange {
  const range = WORKBENCH_RANGES.find((item) => item.id === id)
  if (!range) throw new Error(`范围 ${id} 不在 WORKBENCH_RANGES 里，用例前提不成立`)
  return range
}

function emptySource(): WorkbenchSource {
  return { loginEvents: [], operationEvents: [], dataScopes: [] }
}

function login(id: string, userId: string, occurredAt: number): LoginEvent {
  return { id, userId, occurredAt }
}

describe('固定样本的验收数', () => {
  it('24 小时档：合计 66、峰值 38 落在 17:00 桶、均值 2.8，逐小时序列与计划一致', () => {
    const snapshot = buildWorkbenchSnapshot(WORKBENCH_SOURCE, rangeOf('24h'))

    expect(snapshot.pulse.total).toBe(66)
    expect(snapshot.pulse.buckets.map((bucket) => bucket.count)).toEqual([
      0, 0, 1, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 38, 8, 3, 2, 2, 1, 8,
    ])
    expect(snapshot.pulse.peak).toEqual({ count: 38, label: '17:00' })
    expect(snapshot.pulse.mean.toFixed(1)).toBe('2.8')
  })

  it('7 天档合计 290、30 天档合计 750，30 天的上一周期是可比周期', () => {
    const week = buildWorkbenchSnapshot(WORKBENCH_SOURCE, rangeOf('7d'))
    const month = buildWorkbenchSnapshot(WORKBENCH_SOURCE, rangeOf('30d'))

    expect(week.pulse.total).toBe(290)
    expect(week.pulse.buckets).toHaveLength(7)
    expect(month.pulse.total).toBe(750)
    expect(month.pulse.buckets).toHaveLength(30)

    expect(month.pulse.previousTotal).toBe(700)
    const delta = month.pulse.deltaPercent
    if (delta === null) throw new Error('上一周期有 700 条记录，环比不该为空')
    expect(formatDelta(delta)).toBe('+7.1%')
  })

  it('侧卡口径：近一小时 8 位不同用户、近 24 小时 54 次操作且 53 次成功、近 7 天 344 次', () => {
    const snapshot = buildWorkbenchSnapshot(WORKBENCH_SOURCE, rangeOf('24h'))

    expect(snapshot.onlineUsers).toBe(8)
    expect(snapshot.apiCalls).toBe(54)
    expect(snapshot.operationSuccess.ok).toBe(53)
    expect(snapshot.operationSuccess.total).toBe(54)
    expect(snapshot.operationSuccess.percent?.toFixed(1)).toBe('98.1')
    expect(snapshot.operationVolume.total).toBe(344)
    expect(snapshot.operationVolume.buckets).toHaveLength(7)
  })

  it('样本记录本身：id 全局唯一、登录用户都来自演示身份、没有任何记录越过锚点', () => {
    const loginIds = new Set(WORKBENCH_SOURCE.loginEvents.map((event) => event.id))
    const operationIds = new Set(WORKBENCH_SOURCE.operationEvents.map((event) => event.id))
    const demoIds = new Set(PERMISSION_USERS.map((user) => user.id))

    expect(loginIds.size).toBe(WORKBENCH_SOURCE.loginEvents.length)
    expect(operationIds.size).toBe(WORKBENCH_SOURCE.operationEvents.length)
    expect(WORKBENCH_SOURCE.loginEvents.every((event) => demoIds.has(event.userId))).toBe(true)
    expect(
      WORKBENCH_SOURCE.loginEvents.every((event) => event.occurredAt < WORKBENCH_ANCHOR_MS),
    ).toBe(true)
    expect(
      WORKBENCH_SOURCE.operationEvents.every((event) => event.occurredAt < WORKBENCH_ANCHOR_MS),
    ).toBe(true)
  })

  it('数据范围分布：分母是映射里的去重人数，各行人数合计等于分母', () => {
    const snapshot = buildWorkbenchSnapshot(WORKBENCH_SOURCE, rangeOf('24h'))
    const users = new Set(WORKBENCH_SOURCE.dataScopes.map((entry) => entry.userId))

    expect(snapshot.dataScopeUsers).toBe(users.size)
    expect(snapshot.dataScopes.reduce((sum, row) => sum + row.users, 0)).toBe(users.size)
    expect(snapshot.dataScopes.every((row) => row.percent > 0)).toBe(true)
  })
})

describe('窗口与桶', () => {
  it('小时档按整点回溯，天档从样本时区的自然日零点回溯', () => {
    const asOf = WORKBENCH_ANCHOR_MS + 5 * HOUR_MS
    const hour = rangeWindow(rangeOf('24h'), asOf)
    const week = rangeWindow(rangeOf('7d'), asOf)

    expect(startOfDay(WORKBENCH_ANCHOR_MS)).toBe(WORKBENCH_ANCHOR_MS)
    expect(hour.from).toBe(asOf - 24 * HOUR_MS)
    expect(week.from).toBe(startOfDay(asOf) - 7 * DAY_MS)
    expect(week.to).toBe(asOf)
  })

  it('窗口左闭右开：边界时刻只落在一个窗口里', () => {
    const range = rangeOf('24h')
    const window = rangeWindow(range)
    const records = [
      login('L0001', 'zhou-mingyuan', window.from),
      login('L0002', 'zhou-mingyuan', window.from - 1),
      login('L0003', 'zhou-mingyuan', window.to),
    ]

    expect(recordsInWindow(records, window.from, window.to).map((record) => record.id)).toEqual([
      'L0001',
    ])
    expect(countRecords(records, window.previousFrom, window.previousTo)).toBe(1)
  })

  it('均值按全部桶计，空桶也进分母', () => {
    const range = rangeOf('24h')
    const window = rangeWindow(range)
    const summary = summarizeRange([login('L0001', 'zhou-mingyuan', window.from)], range)

    expect(summary.total).toBe(1)
    expect(summary.buckets.filter((bucket) => bucket.count === 0)).toHaveLength(23)
    expect(summary.mean).toBeCloseTo(1 / 24, 10)
  })

  it('自然日桶的标签按样本时区排，跨时区运行结果不变', () => {
    const buckets = dailyBuckets(WORKBENCH_SOURCE.operationEvents, 7)

    for (const bucket of buckets) {
      const day = WORKBENCH_SOURCE.operationEvents.filter(
        (event) => event.occurredAt >= bucket.start && event.occurredAt < bucket.start + 86_400_000,
      )
      expect(bucket.failed).toBe(day.filter((event) => event.result === 'failed').length)
      expect(bucket.count - bucket.failed).toBe(
        day.filter((event) => event.result === 'success').length,
      )
    }
    expect(buckets.map((bucket) => bucket.label)).toEqual([
      '12/03',
      '12/04',
      '12/05',
      '12/06',
      '12/07',
      '12/08',
      '12/09',
    ])
  })
})

describe('明细与去重', () => {
  it('明细时间倒序，等值时间按 id 稳定排序', () => {
    const window = rangeWindow(rangeOf('24h'))
    const source: WorkbenchSource = {
      ...emptySource(),
      loginEvents: [
        login('L0002', 'lin-xiaolu', window.from + HOUR_MS),
        login('L0001', 'lin-xiaolu', window.from + HOUR_MS),
        login('L0003', 'lin-xiaolu', window.from + 2 * HOUR_MS),
      ],
    }

    const first = buildWorkbenchSnapshot(source, rangeOf('24h')).logRecords.map(
      (record) => record.id,
    )
    const second = buildWorkbenchSnapshot(source, rangeOf('24h')).logRecords.map(
      (record) => record.id,
    )

    expect(first).toEqual(['L0003', 'L0002', 'L0001'])
    expect(second).toEqual(first)
  })

  it('近一小时按人去重，同一用户连登三次只算一人', () => {
    const window = hoursWindow(1)
    const records = [
      login('L0001', 'lin-xiaolu', window.from + 1),
      login('L0002', 'lin-xiaolu', window.from + 2),
      login('L0003', 'lin-xiaolu', window.from + 3),
      login('L0004', 'zhou-mingyuan', window.from + 4),
      login('L0005', 'zhou-mingyuan', window.from - 1),
    ]

    expect(distinctUserCount(records, window.from, window.to)).toBe(2)
  })

  it('数据范围分母按去重人数，同一人挂两个范围时各行分别计数', () => {
    const scopes = summarizeScopes([
      { userId: 'u1', scope: 'all' },
      { userId: 'u1', scope: 'self' },
      { userId: 'u2', scope: 'self' },
    ])

    expect(scopes.users).toBe(2)
    expect(scopes.rows.find((row) => row.scope === 'all')).toMatchObject({ users: 1, percent: 50 })
    expect(scopes.rows.find((row) => row.scope === 'self')).toMatchObject({
      users: 2,
      percent: 100,
    })
  })
})

describe('零记录', () => {
  it('数值归零、明细为空，峰值、环比与成功率留空而不是写 0', () => {
    const snapshot = buildWorkbenchSnapshot(emptySource(), rangeOf('24h'))

    expect(snapshot.pulse.total).toBe(0)
    expect(snapshot.pulse.mean).toBe(0)
    expect(snapshot.pulse.peak).toBeNull()
    expect(snapshot.pulse.previousTotal).toBe(0)
    expect(snapshot.pulse.deltaPercent).toBeNull()
    expect(snapshot.logRecords).toEqual([])
    expect(snapshot.onlineUsers).toBe(0)
    expect(snapshot.apiCalls).toBe(0)
    expect(snapshot.operationVolume.total).toBe(0)
    expect(snapshot.operationSuccess).toEqual({ ok: 0, total: 0, percent: null })
    expect(snapshot.dataScopeUsers).toBe(0)
    expect(snapshot.dataScopes.every((row) => row.users === 0 && row.percent === 0)).toBe(true)
  })

  it('成功率窗口里一条记录都没有时返回 null', () => {
    const window = hoursWindow(24)

    expect(successRate([], window.from, window.to)).toEqual({ ok: 0, total: 0, percent: null })
  })
})
