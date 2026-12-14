/**
 * @Author: zlc
 * @Description: 工作台统计 —— 纯函数层：把带时间戳的记录聚合成窗口、桶、峰值、均值、环比与整屏快照。
 *               口径（窗口边界、桶粒度、上一周期、时区）全部收口在这里，卡片只读结果，屏上不再各算各的。
 */
import {
  DATA_SCOPE_LABELS,
  DATA_SCOPE_ORDER,
  WORKBENCH_ANCHOR_MS,
  WORKBENCH_TIME_ZONE,
} from '@/data/workbench'
import type {
  DataScopeEntry,
  DataScopeId,
  LoginEvent,
  OperationEvent,
  WorkbenchRange,
  WorkbenchRangeId,
  WorkbenchSource,
} from '@/data/workbench'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS
/** 东八区偏移：样本所在地的自然日边界 */
const ZONE_OFFSET_MS = 8 * HOUR_MS

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: WORKBENCH_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

/** 按样本时区拆出年月日时分：展示与自然日边界都认东八区，与运行机器的时区无关 */
function zonedParts(ms: number): ZonedParts {
  const parts = partsFormatter.formatToParts(new Date(ms))
  const read = (type: string): number => Number(parts.find((part) => part.type === type)?.value)
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 样本时区下的自然日零点 */
export function startOfDay(ms: number): number {
  const { year, month, day } = zonedParts(ms)
  return Date.UTC(year, month - 1, day) - ZONE_OFFSET_MS
}

/** 整点小时标签，如 09:00 */
export function formatHour(ms: number): string {
  return `${pad(zonedParts(ms).hour)}:00`
}

/** 自然日标签，如 12/08 */
export function formatDay(ms: number): string {
  const { month, day } = zonedParts(ms)
  return `${pad(month)}/${pad(day)}`
}

/** 日志明细用的时刻标签，如 12/08 09:24 */
export function formatDateTime(ms: number): string {
  const parts = zonedParts(ms)
  return `${pad(parts.month)}/${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}`
}

/** 基准时刻标签，如 12月10日 00:00 */
export function formatAnchorTime(ms: number): string {
  const parts = zonedParts(ms)
  return `${parts.month}月${parts.day}日 ${pad(parts.hour)}:${pad(parts.minute)}`
}

const WEEKDAY_LABELS: readonly string[] = ['日', '一', '二', '三', '四', '五', '六']

/** 问候行的完整日期，如 2026年12月10日 星期四 */
export function formatFullDate(ms: number): string {
  const { year, month, day } = zonedParts(ms)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return `${year}年${month}月${day}日 星期${WEEKDAY_LABELS[weekday]}`
}

/** 问候行的日期：读设备当前时间，与样本时区无关（样本统计才认东八区） */
export function formatDeviceFullDate(ms: number): string {
  const date = new Date(ms)
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 星期${WEEKDAY_LABELS[date.getDay()]}`
}

/** 千分位分组：滚动数字与静态读数共用一个写法 */
export function formatCount(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** 环比文案：正负号 + 一位小数；上一周期为 0 时不调用，走「无可比周期」分支 */
export function formatDelta(percent: number): string {
  const rounded = Number(percent.toFixed(1))
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%`
}

/* ---------------- 窗口与桶 ---------------- */

export interface WorkbenchWindow {
  /** 窗口起止（毫秒），左闭右开 */
  from: number
  to: number
  /** 上一周期：与当前窗口等长，环比的分母 */
  previousFrom: number
  previousTo: number
}

export interface WorkbenchBucket {
  /** 桶起点（毫秒） */
  start: number
  count: number
  /** 横轴标签 */
  label: string
}

/**
 * 时间范围 → 窗口：小时档按整点回溯，天档从样本时区的自然日零点回溯整桶数；
 * 上一周期取同样长度的紧邻窗口。
 */
export function rangeWindow(
  range: WorkbenchRange,
  asOf: number = WORKBENCH_ANCHOR_MS,
): WorkbenchWindow {
  const to = asOf
  const from =
    range.bucket === 'hour'
      ? to - range.hours * HOUR_MS
      : startOfDay(to) - range.bucketCount * DAY_MS
  const span = range.hours * HOUR_MS
  return { from, to, previousFrom: from - span, previousTo: from }
}

/** 固定小时窗口：侧卡的口径（近 1 小时 / 近 24 小时） */
export function hoursWindow(hours: number, asOf: number = WORKBENCH_ANCHOR_MS): WorkbenchWindow {
  const span = hours * HOUR_MS
  return { from: asOf - span, to: asOf, previousFrom: asOf - span * 2, previousTo: asOf - span }
}

/** 固定自然日窗口：近 N 天 */
export function daysWindow(days: number, asOf: number = WORKBENCH_ANCHOR_MS): WorkbenchWindow {
  const to = asOf
  const from = startOfDay(to) - days * DAY_MS
  return { from, to, previousFrom: from - days * DAY_MS, previousTo: from }
}

export function recordsInWindow<T extends { occurredAt: number }>(
  records: readonly T[],
  from: number,
  to: number,
): T[] {
  return records.filter((record) => record.occurredAt >= from && record.occurredAt < to)
}

export function countRecords<T extends { occurredAt: number }>(
  records: readonly T[],
  from: number,
  to: number,
): number {
  let count = 0
  for (const record of records) {
    if (record.occurredAt >= from && record.occurredAt < to) count += 1
  }
  return count
}

/** 窗口内去重后的登录用户数：在线用户卡的口径 */
export function distinctUserCount(
  records: readonly LoginEvent[],
  from: number,
  to: number,
): number {
  const users = new Set<string>()
  for (const record of records) {
    if (record.occurredAt >= from && record.occurredAt < to) users.add(record.userId)
  }
  return users.size
}

/** 按范围粒度分桶：小时档每桶 1 小时，天档每桶 1 个自然日 */
export function buildBuckets<T extends { occurredAt: number }>(
  records: readonly T[],
  range: WorkbenchRange,
  asOf: number = WORKBENCH_ANCHOR_MS,
): WorkbenchBucket[] {
  const { from, to } = rangeWindow(range, asOf)
  const size = range.bucket === 'hour' ? HOUR_MS : DAY_MS
  const counts = new Array<number>(range.bucketCount).fill(0)

  for (const record of records) {
    if (record.occurredAt < from || record.occurredAt >= to) continue
    const index = Math.floor((record.occurredAt - from) / size)
    if (index >= 0 && index < counts.length) counts[index] += 1
  }

  return counts.map((count, index) => {
    const start = from + index * size
    return {
      start,
      count,
      label: range.bucket === 'hour' ? formatHour(start) : formatDay(start),
    }
  })
}

export interface OperationBucket extends WorkbenchBucket {
  failed: number
}

/** 近 7 天操作量和失败条数共用相同的自然日边界。 */
export function dailyBuckets(
  records: readonly OperationEvent[],
  days: number,
  asOf: number = WORKBENCH_ANCHOR_MS,
): OperationBucket[] {
  const { from, to } = daysWindow(days, asOf)
  const buckets = Array.from({ length: days }, (_, index) => {
    const start = from + index * DAY_MS
    return { start, count: 0, failed: 0, label: formatDay(start) }
  })
  for (const record of records) {
    if (record.occurredAt < from || record.occurredAt >= to) continue
    const bucket = buckets[Math.floor((record.occurredAt - from) / DAY_MS)]
    bucket.count++
    if (record.result === 'failed') bucket.failed++
  }
  return buckets
}

/* ---------------- 主卡汇总 ---------------- */

export interface WorkbenchRangeSummary {
  rangeId: WorkbenchRangeId
  window: WorkbenchWindow
  buckets: readonly WorkbenchBucket[]
  total: number
  /** 峰值桶；窗口内一条记录都没有时为 null（走空状态） */
  peak: { count: number; label: string } | null
  /** 每桶均值 */
  mean: number
  previousTotal: number
  /** 环比百分比；上一周期为 0 时无法计算，为 null */
  deltaPercent: number | null
}

/** 次数、峰值、均值、环比一次算齐：主卡的四个读数与折线同源 */
export function summarizeRange(
  records: readonly LoginEvent[],
  range: WorkbenchRange,
  asOf: number = WORKBENCH_ANCHOR_MS,
): WorkbenchRangeSummary {
  const window = rangeWindow(range, asOf)
  const buckets = buildBuckets(records, range, asOf)
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0)
  const previousTotal = countRecords(records, window.previousFrom, window.previousTo)

  const peakBucket = buckets.reduce<WorkbenchBucket | null>(
    (best, bucket) => (best === null || bucket.count > best.count ? bucket : best),
    null,
  )

  return {
    rangeId: range.id,
    window,
    buckets,
    total,
    peak: total > 0 && peakBucket ? { count: peakBucket.count, label: peakBucket.label } : null,
    mean: total / range.bucketCount,
    previousTotal,
    deltaPercent: previousTotal > 0 ? ((total - previousTotal) / previousTotal) * 100 : null,
  }
}

/* ---------------- 侧卡汇总 ---------------- */

export interface WorkbenchSuccessRate {
  ok: number
  total: number
  /** 百分比（0–100）；窗口内没有记录时为 null */
  percent: number | null
}

export function successRate(
  records: readonly OperationEvent[],
  from: number,
  to: number,
): WorkbenchSuccessRate {
  let ok = 0
  let total = 0
  for (const record of records) {
    if (record.occurredAt < from || record.occurredAt >= to) continue
    total += 1
    if (record.result === 'success') ok += 1
  }
  return { ok, total, percent: total > 0 ? (ok / total) * 100 : null }
}

export interface WorkbenchScopeRow {
  scope: DataScopeId
  label: string
  users: number
  /** 占映射去重人数的百分比（0–100） */
  percent: number
}

/** 数据范围分布：按范围聚合去重人数，分母是映射里的去重总人数 */
export function summarizeScopes(entries: readonly DataScopeEntry[]): {
  rows: WorkbenchScopeRow[]
  users: number
} {
  const byScope = new Map<DataScopeId, Set<string>>()
  const everyone = new Set<string>()
  entries.forEach((entry) => {
    everyone.add(entry.userId)
    const bucket = byScope.get(entry.scope) ?? new Set<string>()
    bucket.add(entry.userId)
    byScope.set(entry.scope, bucket)
  })

  const users = everyone.size
  const rows = DATA_SCOPE_ORDER.map((scope) => {
    const count = byScope.get(scope)?.size ?? 0
    return {
      scope,
      label: DATA_SCOPE_LABELS[scope],
      users: count,
      percent: users > 0 ? (count / users) * 100 : 0,
    }
  })

  return { rows, users }
}

/* ---------------- 整屏快照 ---------------- */

export interface WorkbenchSnapshot {
  rangeId: WorkbenchRangeId
  asOf: number
  window: WorkbenchWindow
  /** 主卡：次数、峰值、均值、环比与折线桶 */
  pulse: WorkbenchRangeSummary
  /** 与主卡同窗口的登录明细：时间倒序，等值时间按 id 稳定排序 */
  logRecords: readonly LoginEvent[]
  /** 近 1 小时去重登录人数 */
  onlineUsers: number
  /** 近 24 小时接口调用条数 */
  apiCalls: number
  operationVolume: { total: number; buckets: readonly OperationBucket[] }
  operationSuccess: WorkbenchSuccessRate
  dataScopes: readonly WorkbenchScopeRow[]
  dataScopeUsers: number
}

/**
 * 一次提交同一次切换的全部读数：主卡、折线、日志与四张侧卡都读这一份快照，
 * 标签、统计、曲线与明细因此不会各说各话。
 */
export function buildWorkbenchSnapshot(
  source: WorkbenchSource,
  range: WorkbenchRange,
  asOf: number = WORKBENCH_ANCHOR_MS,
): WorkbenchSnapshot {
  const pulse = summarizeRange(source.loginEvents, range, asOf)
  const logRecords = recordsInWindow(source.loginEvents, pulse.window.from, pulse.window.to).sort(
    (left, right) =>
      right.occurredAt - left.occurredAt || (left.id < right.id ? 1 : left.id > right.id ? -1 : 0),
  )

  const hour = hoursWindow(1, asOf)
  const day = hoursWindow(24, asOf)
  const volumeBuckets = dailyBuckets(source.operationEvents, 7, asOf)
  const scopes = summarizeScopes(source.dataScopes)

  return {
    rangeId: range.id,
    asOf,
    window: pulse.window,
    pulse,
    logRecords,
    onlineUsers: distinctUserCount(source.loginEvents, hour.from, hour.to),
    apiCalls: countRecords(source.operationEvents, day.from, day.to),
    operationVolume: {
      total: volumeBuckets.reduce((sum, bucket) => sum + bucket.count, 0),
      buckets: volumeBuckets,
    },
    operationSuccess: successRate(source.operationEvents, day.from, day.to),
    dataScopes: scopes.rows,
    dataScopeUsers: scopes.users,
  }
}
