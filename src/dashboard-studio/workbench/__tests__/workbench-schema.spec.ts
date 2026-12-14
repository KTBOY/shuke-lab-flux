/**
 * @Author: zlc
 * @Description: 工作台 Schema 配置单测 —— 七个实例的 id / 类型 / 版本 / 布局逐项按计划表手写，
 *               再压非法配置：未注册类型、版本对不上、无配置卡多给字段、指标卡写错 metric，
 *               这些都必须在校验层被拦下，进不了 store。注册与校验读同一份规格表也在这里对一遍。
 */
import { describe, expect, it } from 'vitest'
import {
  WORKBENCH_INSTANCES,
  WORKBENCH_PAGE_ID,
  WORKBENCH_SCHEMA_ID,
  WORKBENCH_TABLET_SPANS,
  WORKBENCH_WIDGET_SPECS,
  WORKBENCH_WIDGET_TYPE,
  createWorkbenchSchema,
  validateWorkbenchSchema,
} from '@/dashboard-studio/workbench/workbench-schema'
import { registerWorkbenchWidgets } from '@/dashboard-studio/workbench/workbench-widgets'
import { FLUX_STUDIO_THEME_ID } from '@/dashboard-studio/theme/themeRegistry'
import { studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'

function cloneSchema() {
  return structuredClone(createWorkbenchSchema())
}

describe('createWorkbenchSchema', () => {
  it('单页、schemaVersion 1、主题走 Registry 里的 FLUX 主题', () => {
    const schema = createWorkbenchSchema()

    expect(schema.schemaVersion).toBe(1)
    expect(schema.id).toBe(WORKBENCH_SCHEMA_ID)
    expect(schema.themeId).toBe(FLUX_STUDIO_THEME_ID)
    expect(schema.pages).toHaveLength(1)
    expect(schema.pages[0]?.id).toBe(WORKBENCH_PAGE_ID)
  })

  it('七个实例的 id、类型与桌面布局与计划表逐项一致', () => {
    const widgets = createWorkbenchSchema().pages[0]?.widgets ?? []

    expect(
      widgets.map((widget) => [
        widget.id,
        widget.type,
        widget.layout.x,
        widget.layout.y,
        widget.layout.w,
        widget.layout.h,
      ]),
    ).toEqual([
      ['login-pulse', WORKBENCH_WIDGET_TYPE.loginPulse, 0, 0, 8, 2],
      ['login-users', WORKBENCH_WIDGET_TYPE.metric, 8, 0, 4, 1],
      ['api-calls', WORKBENCH_WIDGET_TYPE.metric, 8, 1, 4, 1],
      ['operation-volume', WORKBENCH_WIDGET_TYPE.operationVolume, 0, 4, 6, 1],
      ['operation-success', WORKBENCH_WIDGET_TYPE.operationSuccess, 8, 2, 4, 2],
      ['data-scope', WORKBENCH_WIDGET_TYPE.dataScope, 6, 4, 6, 1],
      ['schedule', WORKBENCH_WIDGET_TYPE.schedule, 0, 2, 8, 2],
    ])
    expect(widgets.every((widget) => widget.version === 1)).toBe(true)
  })

  it('指标卡靠配置区分口径，其余五类配置为空', () => {
    const byId = new Map(WORKBENCH_INSTANCES.map((widget) => [widget.id, widget]))

    expect(byId.get('login-users')?.config).toEqual({ metric: 'login-users' })
    expect(byId.get('api-calls')?.config).toEqual({ metric: 'api-calls' })
    expect(byId.get('login-pulse')?.config).toEqual({})
    expect(byId.get('operation-volume')?.config).toEqual({})
    expect(byId.get('operation-success')?.config).toEqual({})
    expect(byId.get('data-scope')?.config).toEqual({})
    expect(byId.get('schedule')?.config).toEqual({})
  })

  it('窄屏档的列宽只给视图排格子，主卡、分布卡与日程独占一行', () => {
    expect(WORKBENCH_TABLET_SPANS).toEqual({
      'login-pulse': 6,
      'login-users': 3,
      'api-calls': 3,
      'operation-volume': 3,
      'operation-success': 3,
      'data-scope': 6,
      schedule: 6,
    })
  })
})

describe('validateWorkbenchSchema', () => {
  it('出厂配置通过校验', () => {
    const result = validateWorkbenchSchema(createWorkbenchSchema())

    expect(result.ok).toBe(true)
  })

  it('未注册的 Widget 类型被拦下', () => {
    const schema = cloneSchema()
    const widget = schema.pages[0]?.widgets[0]
    if (!widget) throw new Error('缺第一个实例，用例前提不成立')
    widget.type = 'workbench-unknown'

    const result = validateWorkbenchSchema(schema)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[0].type', code: 'invalid-type' }),
    )
  })

  it('版本对不上被拦下', () => {
    const schema = cloneSchema()
    const widget = schema.pages[0]?.widgets[1]
    if (!widget) throw new Error('缺第二个实例，用例前提不成立')
    widget.version = 2

    const result = validateWorkbenchSchema(schema)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[1].version', code: 'unsupported-version' }),
    )
  })

  it('无配置卡多给字段被拦下', () => {
    const schema = cloneSchema()
    const widget = schema.pages[0]?.widgets[0]
    if (!widget) throw new Error('缺第一个实例，用例前提不成立')
    widget.config = { metric: 'login-users' }

    const result = validateWorkbenchSchema(schema)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[0].config', code: 'invalid-type' }),
    )
  })

  it('指标卡缺 metric 或写错值都被拦下', () => {
    const missing = cloneSchema()
    const missingWidget = missing.pages[0]?.widgets[1]
    if (!missingWidget) throw new Error('缺第二个实例，用例前提不成立')
    missingWidget.config = {}

    const wrong = cloneSchema()
    const wrongWidget = wrong.pages[0]?.widgets[2]
    if (!wrongWidget) throw new Error('缺第三个实例，用例前提不成立')
    wrongWidget.config = { metric: 'api-call' }

    const missingResult = validateWorkbenchSchema(missing)
    const wrongResult = validateWorkbenchSchema(wrong)

    expect(missingResult.ok).toBe(false)
    expect(wrongResult.ok).toBe(false)
    if (missingResult.ok || wrongResult.ok) return
    expect(missingResult.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[1].config.metric', code: 'invalid-type' }),
    )
    expect(wrongResult.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[2].config.metric', code: 'invalid-type' }),
    )
  })

  it('通用层的问题原样透出，不被工作台这层吞掉', () => {
    const schema = cloneSchema()
    const widget = schema.pages[0]?.widgets[1]
    if (!widget) throw new Error('缺第二个实例，用例前提不成立')
    widget.id = 'login-pulse'

    const result = validateWorkbenchSchema(schema)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: 'pages[0].widgets[1].id', code: 'duplicate-id' }),
    )
  })
})

describe('registerWorkbenchWidgets', () => {
  it('六类 Widget 全部登记，七个实例的类型都能在 Registry 里查到', () => {
    registerWorkbenchWidgets()

    expect(studioWidgetRegistry.list().map((definition) => definition.type)).toEqual(
      WORKBENCH_WIDGET_SPECS.map((spec) => spec.type),
    )
    expect(WORKBENCH_INSTANCES.every((widget) => studioWidgetRegistry.get(widget.type))).toBe(true)
  })

  it('登记的版本与默认布局和规格表同源，loader 交得出组件', async () => {
    registerWorkbenchWidgets()

    for (const spec of WORKBENCH_WIDGET_SPECS) {
      const definition = studioWidgetRegistry.get(spec.type)
      if (!definition) throw new Error(`类型 ${spec.type} 没登记上，用例前提不成立`)
      expect(definition.version).toBe(spec.version)
      expect(definition.title).toBe(spec.title)
      expect(definition.defaultLayout).toEqual(spec.defaultLayout)
      await expect(definition.loader()).resolves.toBeTruthy()
    }
  })

  it('重复注册不抛：路由重进工作台会再调一次', () => {
    registerWorkbenchWidgets()

    expect(() => registerWorkbenchWidgets()).not.toThrow()
    expect(studioWidgetRegistry.list()).toHaveLength(WORKBENCH_WIDGET_SPECS.length)
  })
})
