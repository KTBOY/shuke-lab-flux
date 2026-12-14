/**
 * @Author: zlc
 * @Description: 登录工作台数据层 —— 时间范围、演示登录 / 操作 / 数据范围记录与全部上屏文案。
 *               模板项目无后端：屏上每个数字都由记录现算，不写死常数；记录由固定锚点与固定种子生成，
 *               同一份构建重复渲染的结果逐字节一致（视觉基线靠这条）。
 */
import {
  BRAND,
  COLOR_LAB_NAV_LABEL,
  CONTENT_DASHBOARD_NAV_LABEL,
  LOGIN_UI,
  PERMISSIONS_NAV_LABEL,
  USERS_NAV_LABEL,
  WORKBENCH_NAV_LABEL,
} from '@/data/dashboard'
import { PERMISSION_USERS } from '@/data/permissions'
import { ADMIN_PAGES } from '@/data/admin-pages'
import type { IconName } from '@/data/icons'
import type { ROUTE_NAME } from '@/router'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/* ---------------- 时间范围 ---------------- */

export type WorkbenchRangeId = '24h' | '7d' | '30d'

export interface WorkbenchRange {
  id: WorkbenchRangeId
  /** 切换器上的文案 */
  label: string
  /** 窗口长度（小时）：上一周期取同样长度 */
  hours: number
  /** 聚合粒度：24 小时按整点小时，7 天与 30 天按自然日 */
  bucket: 'hour' | 'day'
  /** 桶数：折线的点数 */
  bucketCount: number
  /** 均值与峰值的单位词 */
  unit: string
  /** 口径说明，上屏 */
  caliber: string
}

export const WORKBENCH_RANGES: readonly WorkbenchRange[] = [
  {
    id: '24h',
    label: '24 小时',
    hours: 24,
    bucket: 'hour',
    bucketCount: 24,
    unit: '小时',
    caliber: '近 24 小时 · 按整点小时聚合',
  },
  {
    id: '7d',
    label: '7 天',
    hours: 24 * 7,
    bucket: 'day',
    bucketCount: 7,
    unit: '天',
    caliber: '近 7 个自然日 · 按天聚合',
  },
  {
    id: '30d',
    label: '30 天',
    hours: 24 * 30,
    bucket: 'day',
    bucketCount: 30,
    unit: '天',
    caliber: '近 30 个自然日 · 按天聚合',
  },
]

export const WORKBENCH_DEFAULT_RANGE_ID: WorkbenchRangeId = '24h'

/* ---------------- 演示锚点 ---------------- */

/** 样本锚点：所有窗口以它为「现在」。取东八区零点，小时桶与自然日桶的边界都落在整点上 */
export const WORKBENCH_ANCHOR_ISO = '2026-12-10T00:00:00+08:00'
export const WORKBENCH_ANCHOR_MS = Date.parse(WORKBENCH_ANCHOR_ISO)

/** 样本统计一律按东八区展示，与运行机器的时区无关 */
export const WORKBENCH_TIME_ZONE = 'Asia/Shanghai'

/* ---------------- 记录类型 ---------------- */

export interface LoginEvent {
  /** 全局唯一，等值时间靠它保证明细排序稳定 */
  id: string
  userId: string
  /** 登录时刻（epoch 毫秒）；一条记录代表一次成功登录 */
  occurredAt: number
}

export type OperationResult = 'success' | 'failed'

export interface OperationEvent {
  id: string
  occurredAt: number
  /** 一条记录代表一次演示接口操作 */
  result: OperationResult
}

export type DataScopeId = 'self' | 'custom' | 'department' | 'department-children' | 'all'

export interface DataScopeEntry {
  userId: string
  scope: DataScopeId
}

export const DATA_SCOPE_LABELS: Readonly<Record<DataScopeId, string>> = {
  self: '仅本人',
  custom: '自定义',
  department: '本部门',
  'department-children': '本部门及下级',
  all: '全部数据',
}

/** 分布条的展示顺序：从最宽的范围排到最窄的 */
export const DATA_SCOPE_ORDER: readonly DataScopeId[] = [
  'all',
  'department-children',
  'department',
  'custom',
  'self',
]

export interface WorkbenchSource {
  loginEvents: readonly LoginEvent[]
  operationEvents: readonly OperationEvent[]
  dataScopes: readonly DataScopeEntry[]
}

/* ---------------- 演示记录 ---------------- */

/** 固定种子的伪随机：记录可复现，刷新页面看到的仍是同一份数据 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 一天里的逐小时权重：上午与下午两个高峰，凌晨几乎为零 */
const HOUR_WEIGHTS: readonly number[] = [
  0.1, 0.06, 0.04, 0.04, 0.08, 0.2, 0.6, 1.2, 2.1, 2.7, 2.5, 1.9, 1.3, 1.7, 2.4, 2.6, 2.2, 1.6, 1.0,
  0.7, 0.5, 0.3, 0.2, 0.12,
]
const WEEKEND_FACTOR = 0.35

/**
 * 近 24 小时的逐小时登录次数（验收样本，逐项固定）：
 * 合计 66 次，峰值 38 次落在 17:00 桶，最后一小时 8 次且来自 8 位不同用户。
 */
const RECENT_HOURLY_COUNTS: readonly number[] = [
  0, 0, 1, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 38, 8, 3, 2, 2, 1, 8,
]
/** 最后一小时安排的登录用户数（近一小时去重人数的口径） */
const RECENT_HOUR_USERS = 8

/** 其余三段样本的条数：6 天 224 条、23 天 460 条、上一周期 30 天 700 条 */
const SIX_DAY_TOTAL = 224
const TWENTY_THREE_DAY_TOTAL = 460
const PREVIOUS_PERIOD_TOTAL = 700

interface SpreadOptions {
  /** 窗口起点（含） */
  from: number
  days: number
  total: number
}

/** 把 total 条记录按逐小时权重摊进 days 天：整数分配后余数按权重从大到小补齐，总数分毫不差 */
function spreadCounts(options: SpreadOptions): number[] {
  const slots = options.days * 24
  const weights: number[] = []
  for (let index = 0; index < slots; index += 1) {
    /* 槽位起点是东八区整点，平移 8 小时后按 UTC 读小时与星期才是样本所在地的口径 */
    const shifted = new Date(options.from + index * HOUR_MS + 8 * HOUR_MS)
    const weekend = shifted.getUTCDay() === 0 || shifted.getUTCDay() === 6
    weights.push(HOUR_WEIGHTS[shifted.getUTCHours()] * (weekend ? WEEKEND_FACTOR : 1))
  }

  const sum = weights.reduce((total, weight) => total + weight, 0)
  const exact = weights.map((weight) => (weight / sum) * options.total)
  const counts = exact.map((value) => Math.floor(value))
  let remainder = options.total - counts.reduce((total, count) => total + count, 0)

  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index)
  for (const entry of byFraction) {
    if (remainder <= 0) break
    counts[entry.index] += 1
    remainder -= 1
  }

  return counts
}

function pickUser(random: () => number): string {
  return PERMISSION_USERS[Math.floor(random() * PERMISSION_USERS.length)].id
}

function generateLoginEvents(): LoginEvent[] {
  const random = mulberry32(20261210)
  const events: LoginEvent[] = []
  const dayStart = WORKBENCH_ANCHOR_MS - DAY_MS
  const lastHour = RECENT_HOURLY_COUNTS.length - 1

  /* 近 24 小时：逐小时条数写死，最后一小时用 8 位不同用户 */
  RECENT_HOURLY_COUNTS.forEach((count, hour) => {
    const slot = dayStart + hour * HOUR_MS
    for (let index = 0; index < count; index += 1) {
      const userId =
        hour === lastHour ? PERMISSION_USERS[index % RECENT_HOUR_USERS].id : pickUser(random)
      events.push({ id: '', userId, occurredAt: slot + Math.floor(random() * HOUR_MS) })
    }
  })

  const blocks: SpreadOptions[] = [
    { from: dayStart - 6 * DAY_MS, days: 6, total: SIX_DAY_TOTAL },
    { from: dayStart - 29 * DAY_MS, days: 23, total: TWENTY_THREE_DAY_TOTAL },
    { from: dayStart - 59 * DAY_MS, days: 30, total: PREVIOUS_PERIOD_TOTAL },
  ]

  blocks.forEach((block, blockIndex) => {
    const blockRandom = mulberry32(20261210 + blockIndex + 1)
    spreadCounts(block).forEach((count, index) => {
      const slot = block.from + index * HOUR_MS
      for (let item = 0; item < count; item += 1) {
        events.push({
          id: '',
          userId: pickUser(blockRandom),
          occurredAt: slot + Math.floor(blockRandom() * HOUR_MS),
        })
      }
    })
  })

  return events
    .filter((event) => event.occurredAt < WORKBENCH_ANCHOR_MS)
    .sort((left, right) => left.occurredAt - right.occurredAt)
    .map((event, index) => ({ ...event, id: `L${String(index + 1).padStart(4, '0')}` }))
}

/** 近 24 小时的接口操作：54 条，其中 53 条成功（成功率 98.1%） */
const RECENT_OPERATION_TOTAL = 54
const RECENT_OPERATION_FAILURES = 1
/** 前 6 天再补 290 条，近 7 天操作量合计 344 条 */
const PREVIOUS_OPERATION_TOTAL = 290
const PREVIOUS_OPERATION_FAILURE_RATE = 0.06

function generateOperationEvents(): OperationEvent[] {
  const random = mulberry32(20261211)
  const events: OperationEvent[] = []
  const dayStart = WORKBENCH_ANCHOR_MS - DAY_MS

  for (let index = 0; index < RECENT_OPERATION_TOTAL; index += 1) {
    events.push({
      id: '',
      occurredAt: dayStart + Math.floor(random() * DAY_MS),
      result: index < RECENT_OPERATION_FAILURES ? 'failed' : 'success',
    })
  }

  spreadCounts({
    from: dayStart - 6 * DAY_MS,
    days: 6,
    total: PREVIOUS_OPERATION_TOTAL,
  }).forEach((count, index) => {
    const slot = dayStart - 6 * DAY_MS + index * HOUR_MS
    for (let item = 0; item < count; item += 1) {
      events.push({
        id: '',
        occurredAt: slot + Math.floor(random() * HOUR_MS),
        result: random() >= PREVIOUS_OPERATION_FAILURE_RATE ? 'success' : 'failed',
      })
    }
  })

  return events
    .sort((left, right) => left.occurredAt - right.occurredAt)
    .map((event, index) => ({ ...event, id: `O${String(index + 1).padStart(4, '0')}` }))
}

/** 数据范围映射：每个演示用户一个范围，分布卡按它聚合人数与占比 */
const DATA_SCOPE_BY_USER: Readonly<Record<string, DataScopeId>> = {
  'zhou-mingyuan': 'all',
  'lin-xiaolu': 'all',
  'chen-jiahe': 'department-children',
  'he-junjie': 'department-children',
  'han-zimo': 'department',
  'wu-ruoxi': 'department',
  'su-qing': 'department',
  'gu-yizhou': 'custom',
  'tang-wanting': 'custom',
  'shen-jiayi': 'custom',
  'luo-xiaoman': 'self',
  'zhao-yiming': 'self',
  'zheng-kaiwen': 'self',
}

function generateDataScopes(): DataScopeEntry[] {
  return PERMISSION_USERS.flatMap((user) => {
    const scope = DATA_SCOPE_BY_USER[user.id]
    return scope ? [{ userId: user.id, scope }] : []
  })
}

export const WORKBENCH_SOURCE: WorkbenchSource = {
  loginEvents: generateLoginEvents(),
  operationEvents: generateOperationEvents(),
  dataScopes: generateDataScopes(),
}

/* ---------------- 侧栏导航 ---------------- */

type WorkbenchRouteName = Extract<
  (typeof ROUTE_NAME)[keyof typeof ROUTE_NAME],
  | 'workbench'
  | 'dashboard'
  | 'users'
  | 'permissions'
  | 'color-lab'
  | 'login-logs'
  | 'operation-logs'
>

export interface WorkbenchNavItem {
  icon: IconName
  label: string
  routeName: WorkbenchRouteName | (typeof ADMIN_PAGES)[number]['routeName']
}

export const WORKBENCH_NAV: readonly WorkbenchNavItem[] = [
  { label: WORKBENCH_NAV_LABEL, routeName: 'workbench', icon: 'briefcase' },
  { label: CONTENT_DASHBOARD_NAV_LABEL, routeName: 'dashboard', icon: 'disc' },
  { label: USERS_NAV_LABEL, routeName: 'users', icon: 'people' },
  { label: PERMISSIONS_NAV_LABEL, routeName: 'permissions', icon: 'code-branch' },
  { label: '登录日志', routeName: 'login-logs', icon: 'history' },
  { label: '操作日志', routeName: 'operation-logs', icon: 'paperclip' },
  ...ADMIN_PAGES,
  { label: COLOR_LAB_NAV_LABEL, routeName: 'color-lab', icon: 'bulb' },
]

/* ---------------- 上屏文案 ---------------- */

/** 两张侧卡共用一个 Widget，用配置里的 metric 区分口径与文案 */
export type WorkbenchMetricId = 'login-users' | 'api-calls'

const WORKBENCH_METRIC_IDS: readonly WorkbenchMetricId[] = ['login-users', 'api-calls']

/** Schema 校验与指标卡共用：配置里的 metric 只认这两个值 */
export function isWorkbenchMetricId(value: unknown): value is WorkbenchMetricId {
  return typeof value === 'string' && (WORKBENCH_METRIC_IDS as readonly string[]).includes(value)
}

export const WORKBENCH_UI = {
  brand: BRAND,
  dashboardName: '登录工作台',
  pageTitle: '工作台',
  sideNote: '演示工作台 · 无后端',
  greeting: '欢迎回来，{name}',
  /** 问候下面的弱说明：点明身份与持有角色 */
  greetingHint: '{title} · {roles}',
  logout: LOGIN_UI.logout,
  /** 顶栏右侧的口径声明，与各卡角标同源 */
  sampleNote: '示例数据 · 基准时刻 {time}',
  navToggle: '收起导航',
  navExpand: '展开导航',
  search: '搜索菜单',
  colorMode: '深色模式',

  pulse: {
    title: '登录脉搏',
    totalLabel: '登录次数',
    countUnit: '次',
    rangeLabel: '时间范围',
    peakLabel: '峰值',
    meanLabel: '均值',
    deltaLabel: '较上一周期',
    refresh: '刷新',
    refreshing: '刷新中…',
    refreshed: '已刷新',
    viewLog: '查看登录日志',
    summary: '近 {range} 共 {count} 次登录 · 峰值 {peakLabel}（{peak} 次）· 平均每{unit} {mean} 次',
    empty: '所选范围内没有登录记录',
    deltaUnavailable: '无可比周期',
    chartHint: '轻触、移动指针或按左右键查看读数',
  },

  /** 两张侧卡共用一个 Widget，Registry 里的注册标题 */
  metricWidgetTitle: '工作台指标',

  metric: {
    'login-users': {
      title: '在线用户',
      caliber: '近 1 小时去重登录人数',
      unit: '人',
      empty: '近 1 小时没有登录记录',
    },
    'api-calls': {
      title: '接口调用',
      caliber: '近 24 小时调用次数',
      unit: '次',
      empty: '近 24 小时没有调用记录',
    },
  },

  operationVolume: {
    title: '近 7 天操作量',
    breakdown: '{date} · 成功 {ok} · 失败 {failed}',
    legend: '成功 / 失败',
    unit: '次',
    empty: '近 7 天没有操作记录',
  },

  operationSuccess: {
    title: '操作成功率',
    caliber: '近 24 小时',
    count: '操作总数',
    ok: '成功',
    failed: '失败',
    unit: '%',
    empty: '暂无操作',
  },

  dataScope: {
    title: '数据权限分布',
    caliber: '按演示映射去重，共 {total} 人',
    unit: '人',
    empty: '没有可展示的数据范围',
  },

  log: {
    title: '登录日志明细',
    subtitle: '{range} · 共 {count} 条',
    columns: ['账号', '登录时间', '结果'],
    resultSuccess: '成功',
    close: '关闭',
    empty: '所选范围内没有登录记录',
    prev: '上一页',
    next: '下一页',
    page: '第 {page} / {pages} 页',
  },

  schemaError: '工作台配置未通过校验，请检查 Schema 后重试',
} as const

/** 文案模板填充：{占位符} 由调用方按当前状态给值，模板里不存会过期的快照 */
export function fillWorkbenchText(
  template: string,
  vars: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(vars[key] ?? ''))
}
