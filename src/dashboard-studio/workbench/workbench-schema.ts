/**
 * @Author: zlc
 * @Description: 登录工作台 Schema —— 单页配置、逻辑网格与进入 store 之前的实例校验。
 *               类型 / 版本 / 配置的允许范围收口在这里，Registry 注册（workbench-widgets.ts）
 *               读的是同一份规格表，两边不会各说各话。
 */
import { createDashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'
import type {
  DashboardSchema,
  WidgetInstanceSchema,
} from '@/dashboard-studio/schema/dashboardSchema'
import { validateDashboardSchema } from '@/dashboard-studio/schema/dashboardSchemaValidation'
import type { DashboardSchemaIssue } from '@/dashboard-studio/schema/dashboardSchemaValidation'
import { FLUX_STUDIO_THEME_ID } from '@/dashboard-studio/theme/themeRegistry'
import { WORKBENCH_UI, isWorkbenchMetricId } from '@/data/workbench'

export const WORKBENCH_SCHEMA_ID = 'login-workbench'
export const WORKBENCH_PAGE_ID = 'login-workbench-main'

/** Registry 类型名：与规格表、实例表一一对应 */
export const WORKBENCH_WIDGET_TYPE = {
  loginPulse: 'workbench-login-pulse',
  metric: 'workbench-metric',
  operationVolume: 'workbench-operation-volume',
  operationSuccess: 'workbench-operation-success',
  dataScope: 'workbench-data-scope',
  schedule: 'workbench-schedule',
} as const

export type WorkbenchWidgetType = (typeof WORKBENCH_WIDGET_TYPE)[keyof typeof WORKBENCH_WIDGET_TYPE]

/** 配置口径：指标卡认 metric，另外五类必须给空配置 */
export type WorkbenchWidgetConfig = 'none' | 'metric'

export interface WorkbenchWidgetSpec {
  type: WorkbenchWidgetType
  version: number
  title: string
  config: WorkbenchWidgetConfig
  defaultLayout: { w: number; h: number }
}

export const WORKBENCH_WIDGET_SPECS: readonly WorkbenchWidgetSpec[] = [
  {
    type: WORKBENCH_WIDGET_TYPE.loginPulse,
    version: 1,
    title: WORKBENCH_UI.pulse.title,
    config: 'none',
    defaultLayout: { w: 8, h: 2 },
  },
  {
    type: WORKBENCH_WIDGET_TYPE.metric,
    version: 1,
    title: WORKBENCH_UI.metricWidgetTitle,
    config: 'metric',
    defaultLayout: { w: 4, h: 1 },
  },
  {
    type: WORKBENCH_WIDGET_TYPE.operationVolume,
    version: 1,
    title: WORKBENCH_UI.operationVolume.title,
    config: 'none',
    defaultLayout: { w: 6, h: 1 },
  },
  {
    type: WORKBENCH_WIDGET_TYPE.operationSuccess,
    version: 1,
    title: WORKBENCH_UI.operationSuccess.title,
    config: 'none',
    defaultLayout: { w: 4, h: 2 },
  },
  {
    type: WORKBENCH_WIDGET_TYPE.dataScope,
    version: 1,
    title: WORKBENCH_UI.dataScope.title,
    config: 'none',
    defaultLayout: { w: 6, h: 1 },
  },
  {
    type: WORKBENCH_WIDGET_TYPE.schedule,
    version: 1,
    title: WORKBENCH_UI.schedule.title,
    config: 'none',
    defaultLayout: { w: 8, h: 2 },
  },
]

/* 键故意放宽成 string：校验的正是「Schema 里的类型是否在注册表里」，收窄了未知类型就查不出来了 */
const SPEC_BY_TYPE: ReadonlyMap<string, WorkbenchWidgetSpec> = new Map(
  WORKBENCH_WIDGET_SPECS.map((spec) => [spec.type, spec]),
)

/** 桌面 12 列逻辑网格：实例 ID、类型、配置与 [x, y, w, h] */
interface WorkbenchInstanceInput {
  id: string
  type: WorkbenchWidgetType
  config: Readonly<Record<string, unknown>>
  layout: readonly [number, number, number, number]
  /** 窄桌面 / 平板档（6 列）里占的列数 */
  tabletSpan: number
}

const INSTANCE_INPUTS: readonly WorkbenchInstanceInput[] = [
  {
    id: 'login-pulse',
    type: WORKBENCH_WIDGET_TYPE.loginPulse,
    config: {},
    layout: [0, 0, 8, 2],
    tabletSpan: 6,
  },
  {
    id: 'login-users',
    type: WORKBENCH_WIDGET_TYPE.metric,
    config: { metric: 'login-users' },
    layout: [8, 0, 4, 1],
    tabletSpan: 3,
  },
  {
    id: 'api-calls',
    type: WORKBENCH_WIDGET_TYPE.metric,
    config: { metric: 'api-calls' },
    layout: [8, 1, 4, 1],
    tabletSpan: 3,
  },
  {
    id: 'operation-volume',
    type: WORKBENCH_WIDGET_TYPE.operationVolume,
    config: {},
    layout: [0, 4, 6, 1],
    tabletSpan: 3,
  },
  {
    id: 'operation-success',
    type: WORKBENCH_WIDGET_TYPE.operationSuccess,
    config: {},
    layout: [8, 2, 4, 2],
    tabletSpan: 3,
  },
  {
    id: 'data-scope',
    type: WORKBENCH_WIDGET_TYPE.dataScope,
    config: {},
    layout: [6, 4, 6, 1],
    tabletSpan: 6,
  },
  {
    id: 'schedule',
    type: WORKBENCH_WIDGET_TYPE.schedule,
    config: {},
    layout: [0, 2, 8, 2],
    tabletSpan: 6,
  },
]

export const WORKBENCH_INSTANCES: readonly WidgetInstanceSchema[] = INSTANCE_INPUTS.map(
  (input) => ({
    id: input.id,
    type: input.type,
    version: 1,
    config: input.config,
    layout: {
      x: input.layout[0],
      y: input.layout[1],
      w: input.layout[2],
      h: input.layout[3],
    },
  }),
)

/** 布局只给视图排格子用，Schema 本身不带这份信息 */
export const WORKBENCH_TABLET_SPANS: Readonly<Record<string, number>> = Object.fromEntries(
  INSTANCE_INPUTS.map((input) => [input.id, input.tabletSpan]),
)

export function createWorkbenchSchema(): DashboardSchema {
  return createDashboardSchema({
    id: WORKBENCH_SCHEMA_ID,
    name: WORKBENCH_UI.dashboardName,
    themeId: FLUX_STUDIO_THEME_ID,
    pages: [
      {
        id: WORKBENCH_PAGE_ID,
        title: WORKBENCH_UI.pageTitle,
        widgets: WORKBENCH_INSTANCES,
      },
    ],
  })
}

export type WorkbenchSchemaResult =
  { ok: true; value: DashboardSchema } | { ok: false; issues: readonly DashboardSchemaIssue[] }

function issue(
  path: string,
  code: DashboardSchemaIssue['code'],
  message: string,
): DashboardSchemaIssue {
  return { path, code, message }
}

/**
 * 先过通用 Schema 校验，再逐实例核对类型、版本与配置：
 * 未注册的类型、版本对不上、配置里多出或写错的字段都不许进 store。
 */
export function validateWorkbenchSchema(input: unknown): WorkbenchSchemaResult {
  const base = validateDashboardSchema(input)
  if (!base.ok) return base

  const issues: DashboardSchemaIssue[] = []
  base.value.pages.forEach((page, pageIndex) => {
    page.widgets.forEach((widget, index) => {
      const path = `pages[${pageIndex}].widgets[${index}]`
      const spec = SPEC_BY_TYPE.get(widget.type)
      if (!spec) {
        issues.push(
          issue(`${path}.type`, 'invalid-type', `Unknown workbench widget type "${widget.type}".`),
        )
        return
      }
      if (widget.version !== spec.version) {
        issues.push(
          issue(
            `${path}.version`,
            'unsupported-version',
            `Expected widget version ${spec.version}.`,
          ),
        )
      }
      if (spec.config === 'none') {
        if (Object.keys(widget.config).length > 0) {
          issues.push(
            issue(`${path}.config`, 'invalid-type', 'This widget type does not accept config.'),
          )
        }
        return
      }
      if (!isWorkbenchMetricId(widget.config.metric)) {
        issues.push(
          issue(
            `${path}.config.metric`,
            'invalid-type',
            'Expected metric to be "login-users" or "api-calls".',
          ),
        )
      }
    })
  })

  return issues.length > 0 ? { ok: false, issues } : base
}
