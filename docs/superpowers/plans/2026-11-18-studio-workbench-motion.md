# Studio 工作台动效组件包 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把视频分析（2026-11-18 会话，抖音「opus管理系统模板」演示）的 P0+P1 结论落地为 Dashboard Studio 的首个可见视图：里程表数字、卡片弹射入场、曲线 morph、刻度环仪表、热力图波浪，全部走 Widget Registry 注册。

**Architecture:** Studio 底座（schema/store/themeRegistry/widgetRegistry/StudioWidgetHost）已存在但未挂载任何视图。本计划新增 `StudioWorkbenchView` 挂到 DashboardView 既有 view-switch 上（不改导航栏），种子 schema 经 `loadSchema` 校验后渲染 6 种内置 widget；折线/热力/刻度环自研 SVG（sk-chart-duo 0.1.1 仅导出 FoldBarChart），柱状图复用 sk-chart-duo。

**Tech Stack:** Vue 3 `<script setup lang="ts">`、Pinia 3.0.4（锁版）、sk-chart-duo 0.1.1（锁版）、Vitest + @vue/test-utils（jsdom）、自研 SVG/CSS 动效。零新增运行时依赖。

**Spec:** 本文件 §1（视频帧实测结论，证据帧存于 `C:/Users/zhou/AppData/Local/Temp/flux-video-analysis/`）。P2（⌘K 双模面板、暗色主题）与 P3（星图/组织画布）是独立子系统，另开计划，不在本计划范围。

## 1. 背景与验收（spec 摘要）

视频实测（1fps 总览 + 5–8fps 连帧）：

- 工作台：问候区；「登录脉搏」主卡（24小时/7天/30天 分段、里程表大数字、环比徽章、峰值/均值/范围、平滑曲线）；右列在线用户/接口调用 KPI；底排柱状图、刻度环成功率仪表、数据权限分布条。
- 动效：里程表逐位滚（9.6–13.6s）；卡片 stagger 弹射过冲入场（~10s）；切周期曲线平滑 morph；刻度环扫入；热力图按列波浪铺开（27.6–29.6s，热力图在视频登录日志页，本计划作为工作台第二行整宽卡）。
- 适配决策：配色不抄视频绿，映射到本仓库 tokens（暖白画布 + 琥珀 accent）；热力阶梯用琥珀四档；失败集中用 danger 斜纹；主卡 wash 用 `--studio-accent-soft`。

验收：`#/dashboard` 出现「Studio 工作台」切换项；点入后 7 个 widget 实例弹射入场；切周期数字滚动且曲线 morph；`prefers-reduced-motion` 下直接落位；提交前六门全绿。

## Global Constraints

- `public/flux/index.html` 冻结：逐字节不变，CI `cmp public/flux/index.html dist/flux/index.html`。
- 运行时依赖白名单：`sk-chart-duo` 精确 `0.1.1`、`pinia` 精确 `3.0.4`；本计划**零新增依赖**；ECharts/GSAP/Vue Flow 等未获批不得安装。
- 显式 `import`；类型导入一律 `import type`；props 用 `interface` + `defineProps<T>()`（对象类型不许 `type` 别名）；组件 `defineOptions({ name })`。
- 样式 `<style scoped>` + BEM `block__elem--mod`；颜色/圆角/字号/阴影只取 `src/styles/tokens.css` 变量（含本计划新增令牌），组件不写魔法值。
- 文案与指标进 `src/data/*.ts`，模板不出现中文句子字面量。
- rAF、matchMedia、ResizeObserver、事件监听一律 `onScopeDispose` 收尾。
- 时长/缓动在组件根类声明 CSS 变量再引用；`prefers-reduced-motion` 已由 `src/styles/base.css` 全局降级，组件内**不再写媒体查询**（JS 侧 rAF 降级用 `matchMedia` 读取，属必要逻辑）。
- 会变数字挂 `aria-live="polite"`（sr-only 读出最终值）；可交互元素有 `aria-label`/`aria-pressed`。
- Dashboard 配置先类型 + 运行时校验 + 版本字段，经 schema 解析才进 store/渲染；主题只走 Theme Registry，widget 只走 Widget Registry。
- 新文件名 ASCII；不写 `index.ts` 桶文件。
- Conventional Commits，类型小写、冒号后空格、主题 ≤72 字。
- 只格式化改动的文件（`npx prettier --write <改动文件>`），禁止全仓库 `--write`/`--fix`。
- 提交前六门：`npm run lint:check`、`npm run format:check`、`npm run type-check`、`npm run test:unit`、`npm run build`、`cmp public/flux/index.html dist/flux/index.html`。

## 文件结构

| 操作   | 路径                                                     | 职责                                        |
| ------ | -------------------------------------------------------- | ------------------------------------------- |
| Create | `src/data/studioWorkbench.ts`                            | 文案、种子指标、种子 schema                 |
| Create | `src/components/studio/widgetConfig.ts`                  | config.source 运行时读取                    |
| Create | `src/components/studio/chartGeometry.ts`                 | 纯几何函数（resample/lerp/path/ticks/heat） |
| Create | `src/components/studio/OdometerNumber.vue`               | 里程表数字                                  |
| Create | `src/components/studio/widgets/PulseLineWidget.vue`      | 登录脉搏主卡                                |
| Create | `src/components/studio/widgets/StatKpiWidget.vue`        | 右列 KPI                                    |
| Create | `src/components/studio/widgets/ScopeBarsWidget.vue`      | 数据权限分布条                              |
| Create | `src/components/studio/widgets/TickGaugeWidget.vue`      | 刻度环仪表                                  |
| Create | `src/components/studio/widgets/LoginHeatWidget.vue`      | 登录热力图                                  |
| Create | `src/components/studio/widgets/FoldBarsWidget.vue`       | 近7天柱状图（sk-chart-duo）                 |
| Create | `src/dashboard-studio/widgets/registerBuiltinWidgets.ts` | 内置 widget 注册                            |
| Create | `src/views/StudioWorkbenchView.vue`                      | 视图 + 网格 + 弹射入场 + 主题令牌           |
| Modify | `src/styles/tokens.css`                                  | 追加语义/热力令牌                           |
| Modify | `src/styles/base.css`                                    | 追加 `spring-in` keyframes                  |
| Modify | `src/data/colorOverview.ts:4-15`                         | `DashboardViewId` 加 `'studio'` + 选项      |
| Modify | `src/views/DashboardView.vue`                            | 映射 studio 选项                            |
| Modify | `src/views/__tests__/DashboardView.spec.ts`              | 适配双选项                                  |
| Test   | 各 `__tests__/*.spec.ts`                                 | 与被测同层                                  |

---

### Task 1: 种子数据与文案

**Files:**

- Create: `src/data/studioWorkbench.ts`
- Test: `src/data/__tests__/studioWorkbench.spec.ts`

**Interfaces:**

- Consumes: `createDashboardSchema`、`DashboardSchema`（`@/dashboard-studio/schema/dashboardSchema`）；`FLUX_STUDIO_THEME_ID`（`@/dashboard-studio/theme/themeRegistry`）
- Produces: `LOGIN_PULSE: readonly PulsePeriod[]`、`ONLINE_USERS/API_CALLS: KpiSource`、`WEEK_OPERATIONS: readonly WeekBar[]`、`SUCCESS_GAUGE: GaugeSource`、`SCOPE_BARS: readonly ScopeBar[]`、`LOGIN_HEAT: HeatSource`、`STUDIO_WORKBENCH_COPY`、`createWorkbenchSchema(): DashboardSchema`。类型见下。

- [ ] **Step 1: 写失败测试**

```ts
// src/data/__tests__/studioWorkbench.spec.ts
import { describe, expect, it } from 'vitest'
import { validateDashboardSchema } from '@/dashboard-studio/schema/dashboardSchemaValidation'
import {
  API_CALLS,
  LOGIN_HEAT,
  LOGIN_PULSE,
  ONLINE_USERS,
  SCOPE_BARS,
  SUCCESS_GAUGE,
  WEEK_OPERATIONS,
  createWorkbenchSchema,
} from '@/data/studioWorkbench'

describe('studioWorkbench data', () => {
  it('pulse periods are internally consistent', () => {
    expect(LOGIN_PULSE.map((p) => p.id)).toEqual(['24h', '7d', '30d'])
    for (const period of LOGIN_PULSE) {
      const sum = period.values.reduce((a, b) => a + b, 0)
      expect(sum).toBe(period.total)
      expect(Math.max(...period.values)).toBe(period.peak)
      expect(period.values.length).toBe(period.id === '24h' ? 24 : period.id === '7d' ? 7 : 30)
    }
  })

  it('week bars sum to the displayed total and mark today', () => {
    expect(WEEK_OPERATIONS.reduce((a, b) => a + b.value, 0)).toBe(344)
    expect(WEEK_OPERATIONS.filter((b) => b.isToday)).toHaveLength(1)
  })

  it('heat matrix is 7x24 with a single failure cell and peak 38', () => {
    expect(LOGIN_HEAT.cells).toHaveLength(7)
    for (const row of LOGIN_HEAT.cells) expect(row).toHaveLength(24)
    const flat = LOGIN_HEAT.cells.flat()
    expect(Math.max(...flat)).toBe(38)
    expect(LOGIN_HEAT.failures).toEqual([[3, 3]])
  })

  it('seed schema passes runtime validation with 7 widget instances', () => {
    const result = validateDashboardSchema(createWorkbenchSchema())
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.pages[0].widgets).toHaveLength(7)
      expect(result.value.schemaVersion).toBe(1)
    }
  })

  it('kpi and gauge sources carry display copy', () => {
    expect(ONLINE_USERS.value).toBe(9)
    expect(API_CALLS.deltaPct).toBe(260)
    expect(SUCCESS_GAUGE.value).toBe(98.1)
    expect(SCOPE_BARS).toHaveLength(5)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/data/__tests__/studioWorkbench.spec.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现数据模块**

```ts
// src/data/studioWorkbench.ts
import { createDashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'
import type { DashboardSchema } from '@/dashboard-studio/schema/dashboardSchema'
import { FLUX_STUDIO_THEME_ID } from '@/dashboard-studio/theme/themeRegistry'

export interface PulsePeriod {
  id: string
  label: string
  values: readonly number[]
  total: number
  deltaPct: number
  peak: number
  mean: number
  rangeLabel: string
}

export interface KpiSource {
  title: string
  value: number
  unit: string
  caption: string
  deltaPct?: number
}

export interface WeekBar {
  label: string
  value: number
  isToday: boolean
}

export interface GaugeSource {
  title: string
  value: number
  operations: number
  caption: string
}

export interface ScopeBar {
  label: string
  count: number
  pct: number
  tone: 'heat' | 'accent' | 'ok' | 'ink' | 'danger'
}

export interface HeatSource {
  title: string
  rows: readonly string[]
  cells: readonly (readonly number[])[]
  failures: readonly (readonly [number, number])[]
  peakLabel: string
}

export const LOGIN_PULSE: readonly PulsePeriod[] = [
  {
    id: '24h',
    label: '24 小时',
    values: [1, 0, 0, 1, 1, 1, 2, 3, 5, 38, 4, 2, 1, 1, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0],
    total: 66,
    deltaPct: 360,
    peak: 38,
    mean: 2.8,
    rangeLabel: '近 24 小时',
  },
  {
    id: '7d',
    label: '7 天',
    values: [38, 42, 35, 66, 40, 32, 37],
    total: 290,
    deltaPct: 62,
    peak: 66,
    mean: 41.4,
    rangeLabel: '近 7 天',
  },
  {
    id: '30d',
    label: '30 天',
    values: [
      18, 20, 22, 25, 21, 19, 17, 16, 20, 23, 27, 30, 25, 22, 20, 18, 16, 20, 24, 28, 32, 36, 31,
      26, 23, 21, 19, 29, 36, 66,
    ],
    total: 750,
    deltaPct: 18,
    peak: 66,
    mean: 25,
    rangeLabel: '近 30 天',
  },
]

export const ONLINE_USERS: KpiSource = {
  title: '在线用户 · 近 1 小时',
  value: 9,
  unit: '人',
  caption: '最近 1 小时登录',
}

export const API_CALLS: KpiSource = {
  title: '接口调用 · 近 24 小时',
  value: 54,
  unit: '次',
  caption: '最近 24 小时操作',
  deltaPct: 260,
}

export const WEEK_OPERATIONS: readonly WeekBar[] = [
  { label: '周一', value: 46, isToday: false },
  { label: '周二', value: 52, isToday: false },
  { label: '周三', value: 48, isToday: false },
  { label: '周四', value: 61, isToday: false },
  { label: '周五', value: 55, isToday: false },
  { label: '周六', value: 38, isToday: false },
  { label: '周日', value: 44, isToday: true },
]

export const SUCCESS_GAUGE: GaugeSource = {
  title: '操作成功率',
  value: 98.1,
  operations: 54,
  caption: '近 24 小时',
}

export const SCOPE_BARS: readonly ScopeBar[] = [
  { label: '仅本人', count: 1, pct: 8, tone: 'heat' },
  { label: '自定义', count: 3, pct: 25, tone: 'accent' },
  { label: '全部数据', count: 6, pct: 50, tone: 'ok' },
  { label: '本部门', count: 1, pct: 8, tone: 'ink' },
  { label: '本部门及以下', count: 1, pct: 8, tone: 'danger' },
]

const HOUR_SHAPE = [0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 8, 9, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0]
const DAY_FACTOR = [1, 1.2, 1.1, 0.9, 1.3, 0.4, 0.8]

function buildHeatCells(): number[][] {
  const cells = DAY_FACTOR.map((factor) => HOUR_SHAPE.map((v) => Math.round(v * factor)))
  cells[6][10] = 38
  return cells
}

export const LOGIN_HEAT: HeatSource = {
  title: '登录热力',
  rows: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
  cells: buildHeatCells(),
  failures: [[3, 3]],
  peakLabel: '高峰：周日 10:00 · 38 次',
}

export const STUDIO_WORKBENCH_COPY = {
  viewTitle: 'Studio 工作台',
  greeting: '下午好，周明远',
  dateLine: '2026 年 10 月 11 日 · 星期日',
  subtitle: '系统运行概况、登录脉搏与今日操作轨迹。',
  configInvalid: '组件配置无效',
  refresh: '刷新',
  periodLabel: '统计周期',
  vsLabel: '较上一周期',
  peak: '峰值',
  mean: '均值',
  range: '范围',
  unitTimes: '次',
  gaugeOperations: '操作',
  gaugeRate: '成功率',
  scopeUnit: '人',
  heatLow: '少',
  heatHigh: '多',
  heatFailure: '失败集中',
  barsReadout: '{label} {value} 次',
  pulseTitle: '登录脉搏',
  scopeTitle: '数据权限分布',
  barsTitle: '近 7 天操作量',
  heatHint: '近 7 天 · 星期 × 小时',
} as const

export function createWorkbenchSchema(): DashboardSchema {
  return createDashboardSchema({
    id: 'studio-workbench',
    name: STUDIO_WORKBENCH_COPY.viewTitle,
    themeId: FLUX_STUDIO_THEME_ID,
    pages: [
      {
        id: 'workbench',
        title: STUDIO_WORKBENCH_COPY.viewTitle,
        widgets: [
          {
            id: 'w-pulse',
            type: 'pulse-line',
            version: 1,
            config: { source: 'loginPulse' },
            layout: { x: 0, y: 0, w: 8, h: 4 },
          },
          {
            id: 'w-online',
            type: 'stat-kpi',
            version: 1,
            config: { source: 'onlineUsers' },
            layout: { x: 8, y: 0, w: 4, h: 2 },
          },
          {
            id: 'w-api',
            type: 'stat-kpi',
            version: 1,
            config: { source: 'apiCalls' },
            layout: { x: 8, y: 2, w: 4, h: 2 },
          },
          {
            id: 'w-bars',
            type: 'fold-bars',
            version: 1,
            config: { source: 'weekOperations' },
            layout: { x: 0, y: 4, w: 4, h: 3 },
          },
          {
            id: 'w-gauge',
            type: 'tick-gauge',
            version: 1,
            config: { source: 'successGauge' },
            layout: { x: 4, y: 4, w: 4, h: 3 },
          },
          {
            id: 'w-scope',
            type: 'scope-bars',
            version: 1,
            config: { source: 'scopeBars' },
            layout: { x: 8, y: 4, w: 4, h: 3 },
          },
          {
            id: 'w-heat',
            type: 'login-heat',
            version: 1,
            config: { source: 'loginHeat' },
            layout: { x: 0, y: 7, w: 12, h: 3 },
          },
        ],
      },
    ],
  })
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/data/__tests__/studioWorkbench.spec.ts`
Expected: PASS（5 个用例）

- [ ] **Step 5: 提交**

```bash
git add src/data/studioWorkbench.ts src/data/__tests__/studioWorkbench.spec.ts
git commit -m "feat(studio): 工作台种子数据与文案"
```

---

### Task 2: 里程表数字组件

**Files:**

- Create: `src/components/studio/OdometerNumber.vue`
- Test: `src/components/studio/__tests__/OdometerNumber.spec.ts`

**Interfaces:**

- Consumes: 无
- Produces: 默认导出组件，props `{ value: number; decimals?: number }`（decimals 默认 0）。视觉列 `.odometer__col`，数字条 `.odometer__strip`（transform `translateY(-{d}em)`），sr-only `aria-live` 读出 `value.toFixed(decimals)`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/__tests__/OdometerNumber.spec.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OdometerNumber from '@/components/studio/OdometerNumber.vue'

describe('OdometerNumber', () => {
  it('renders one column per digit and rolls each strip to its digit', () => {
    const wrapper = mount(OdometerNumber, { props: { value: 290 } })
    const cols = wrapper.findAll('.odometer__col')
    expect(cols).toHaveLength(3)
    const strips = wrapper.findAll('.odometer__strip')
    expect(strips[0].attributes('style')).toContain('translateY(-2em)')
    expect(strips[1].attributes('style')).toContain('translateY(-9em)')
    expect(strips[2].attributes('style')).toContain('translateY(-0em)')
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('290')
  })

  it('supports a decimal point as a static column', () => {
    const wrapper = mount(OdometerNumber, { props: { value: 98.1, decimals: 1 } })
    expect(wrapper.findAll('.odometer__col')).toHaveLength(4)
    expect(wrapper.findAll('.odometer__dot')).toHaveLength(1)
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('98.1')
  })

  it('updates strips when value changes', async () => {
    const wrapper = mount(OdometerNumber, { props: { value: 66 } })
    await wrapper.setProps({ value: 750 })
    const strips = wrapper.findAll('.odometer__strip')
    expect(strips).toHaveLength(3)
    expect(strips[0].attributes('style')).toContain('translateY(-7em)')
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/__tests__/OdometerNumber.spec.ts`
Expected: FAIL（组件不存在）

- [ ] **Step 3: 实现组件**

```vue
<!-- src/components/studio/OdometerNumber.vue -->
<template>
  <span class="odometer tnum">
    <span class="odometer__visual" aria-hidden="true">
      <span
        v-for="(ch, i) in chars"
        :key="i"
        class="odometer__col"
        :class="{ 'odometer__col--dot': ch === '.' }"
      >
        <span v-if="ch === '.'" class="odometer__dot">.</span>
        <span v-else class="odometer__strip" :style="{ transform: `translateY(-${Number(ch)}em)` }">
          <span v-for="d in 10" :key="d" class="odometer__digit">{{ d - 1 }}</span>
        </span>
      </span>
    </span>
    <span class="sr-only" aria-live="polite">{{ text }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ name: 'Studio-OdometerNumber' })

interface Props {
  value: number
  decimals?: number
}

const props = withDefaults(defineProps<Props>(), { decimals: 0 })

const text = computed(() => props.value.toFixed(props.decimals))
const chars = computed(() => text.value.split(''))
</script>

<style scoped>
.odometer {
  --odo-dur: 0.6s;
  --ease-roll: cubic-bezier(0.22, 1, 0.36, 1);
  display: inline-flex;
  line-height: 1;
}

.odometer__visual {
  display: inline-flex;
}

.odometer__col {
  height: 1em;
  overflow: hidden;
}

.odometer__col--dot {
  overflow: visible;
}

.odometer__strip {
  display: flex;
  flex-direction: column;
  transition: transform var(--odo-dur) var(--ease-roll);
}

.odometer__digit {
  height: 1em;
  line-height: 1;
}
</style>
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/__tests__/OdometerNumber.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/OdometerNumber.vue src/components/studio/__tests__/OdometerNumber.spec.ts
git commit -m "feat(studio): 里程表数字组件"
```

---

### Task 3: 图表几何纯函数与 config 读取

**Files:**

- Create: `src/components/studio/chartGeometry.ts`
- Create: `src/components/studio/widgetConfig.ts`
- Test: `src/components/studio/__tests__/chartGeometry.spec.ts`

**Interfaces:**

- Consumes: `isPlainRecord`（`@/dashboard-studio/schema/dashboardSchemaValidation`）
- Produces: `Point {x,y}`；`resample(values, count): number[]`；`lerpSeries(a, b, t): number[]`（等长）；`easeOutCubic(t)`；`scaleSeries(values, width, height, pad): Point[]`；`smoothPath(points): string`；`TickLine {x1,y1,x2,y2}`；`tickLines(count, cx, cy, r1, r2): TickLine[]`；`heatLevel(value, max): number`（0–4）；`readSource(input: unknown): string | null`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/__tests__/chartGeometry.spec.ts
import { describe, expect, it } from 'vitest'
import {
  easeOutCubic,
  heatLevel,
  lerpSeries,
  resample,
  scaleSeries,
  smoothPath,
  tickLines,
} from '@/components/studio/chartGeometry'
import { readSource } from '@/components/studio/widgetConfig'

describe('chartGeometry', () => {
  it('resample keeps endpoints and interpolates between', () => {
    expect(resample([0, 10], 3)).toEqual([0, 5, 10])
    expect(resample([], 4)).toEqual([0, 0, 0, 0])
    expect(resample([7], 3)).toEqual([7, 7, 7])
  })

  it('lerpSeries blends at t and easeOutCubic bounds', () => {
    expect(lerpSeries([0, 10], [10, 20], 0.5)).toEqual([5, 15])
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
  })

  it('scaleSeries maps max to top padding and builds n-1 cubic segments', () => {
    const points = scaleSeries([0, 10], 100, 50, 5)
    expect(points[0]).toEqual({ x: 5, y: 45 })
    expect(points[1]).toEqual({ x: 95, y: 5 })
    const d = smoothPath(points)
    expect(d.startsWith('M 5 45')).toBe(true)
    expect(d.match(/C /g)).toHaveLength(1)
    expect(smoothPath([])).toBe('')
  })

  it('tickLines starts at twelve oclock and returns count lines', () => {
    const ticks = tickLines(48, 60, 60, 44, 52)
    expect(ticks).toHaveLength(48)
    expect(ticks[0].x1).toBe(60)
    expect(ticks[0].y1).toBe(8)
    expect(ticks[0].y2).toBe(16)
  })

  it('heatLevel buckets zero to 0 and max to 4', () => {
    expect(heatLevel(0, 38)).toBe(0)
    expect(heatLevel(1, 38)).toBe(1)
    expect(heatLevel(38, 38)).toBe(4)
    expect(heatLevel(19, 38)).toBe(3)
  })
})

describe('readSource', () => {
  it('reads string source and rejects malformed config', () => {
    expect(readSource({ source: 'loginPulse' })).toBe('loginPulse')
    expect(readSource({})).toBeNull()
    expect(readSource(null)).toBeNull()
    expect(readSource({ source: 3 })).toBeNull()
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/__tests__/chartGeometry.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现两个模块**

```ts
// src/components/studio/chartGeometry.ts
export interface Point {
  x: number
  y: number
}

export interface TickLine {
  x1: number
  y1: number
  x2: number
  y2: number
}

const r2 = (n: number): number => Math.round(n * 100) / 100

export function resample(values: readonly number[], count: number): number[] {
  if (values.length === 0) return Array.from({ length: count }, () => 0)
  if (values.length === 1) return Array.from({ length: count }, () => values[0])
  const out: number[] = []
  for (let i = 0; i < count; i++) {
    const pos = (i / (count - 1)) * (values.length - 1)
    const lo = Math.floor(pos)
    const hi = Math.min(lo + 1, values.length - 1)
    out.push(values[lo] + (values[hi] - values[lo]) * (pos - lo))
  }
  return out
}

export function lerpSeries(a: readonly number[], b: readonly number[], t: number): number[] {
  return a.map((v, i) => v + (b[i] - v) * t)
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

export function scaleSeries(
  values: readonly number[],
  width: number,
  height: number,
  pad: number,
): Point[] {
  const max = Math.max(...values, 1)
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  return values.map((v, i) => ({
    x: r2(pad + (i / (values.length - 1)) * innerW),
    y: r2(pad + innerH - (v / max) * innerH),
  }))
}

export function smoothPath(points: readonly Point[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(i + 2, points.length - 1)]
    d += ` C ${r2(p1.x + (p2.x - p0.x) / 6)} ${r2(p1.y + (p2.y - p0.y) / 6)}, ${r2(p2.x - (p3.x - p1.x) / 6)} ${r2(p2.y - (p3.y - p1.y) / 6)}, ${p2.x} ${p2.y}`
  }
  return d
}

export function tickLines(
  count: number,
  cx: number,
  cy: number,
  r1: number,
  r2_: number,
): TickLine[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    return {
      x1: r2(cx + cos * r1),
      y1: r2(cy + sin * r1),
      x2: r2(cx + cos * r2_),
      y2: r2(cy + sin * r2_),
    }
  })
}

export function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0
  return Math.min(4, 1 + Math.floor((value / max) * 4))
}
```

```ts
// src/components/studio/widgetConfig.ts
import { isPlainRecord } from '@/dashboard-studio/schema/dashboardSchemaValidation'

export function readSource(input: unknown): string | null {
  if (!isPlainRecord(input) || typeof input.source !== 'string') return null
  return input.source
}
```

注意：`tickLines` 测试断言 `ticks[0].y1 === 8`（cy 60 − r2 52），参数顺序为 `(count, cx, cy, r1, r2)`，实现里外半径参数名 `r2_` 避免与舍入函数 `r2` 冲突。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/__tests__/chartGeometry.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/chartGeometry.ts src/components/studio/widgetConfig.ts src/components/studio/__tests__/chartGeometry.spec.ts
git commit -m "feat(studio): 图表几何纯函数与 config 读取"
```

---

### Task 4: 登录脉搏主卡 widget

**Files:**

- Create: `src/components/studio/widgets/PulseLineWidget.vue`
- Test: `src/components/studio/widgets/__tests__/PulseLineWidget.spec.ts`

**Interfaces:**

- Consumes: `readSource`；`LOGIN_PULSE`、`STUDIO_WORKBENCH_COPY`；`resample/lerpSeries/easeOutCubic/scaleSeries/smoothPath`；`OdometerNumber`
- Produces: 默认导出组件（name `StudioWidget-PulseLine`），props `{ config?: Readonly<Record<string, unknown>> }`；config.source 必须为 `'loginPulse'`，否则渲染 fallback 文案 `STUDIO_WORKBENCH_COPY.configInvalid`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/widgets/__tests__/PulseLineWidget.spec.ts
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PulseLineWidget from '@/components/studio/widgets/PulseLineWidget.vue'
import { STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'

function stubReducedMotion(matches: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('PulseLineWidget', () => {
  it('shows fallback for invalid config', () => {
    stubReducedMotion(true)
    const wrapper = mount(PulseLineWidget, { props: { config: { source: 'nope' } } })
    expect(wrapper.text()).toContain(STUDIO_WORKBENCH_COPY.configInvalid)
  })

  it('renders three period buttons and rolls total on switch (reduced motion)', async () => {
    stubReducedMotion(true)
    const wrapper = mount(PulseLineWidget, { props: { config: { source: 'loginPulse' } } })
    const buttons = wrapper.findAll('.pulse__period')
    expect(buttons).toHaveLength(3)
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('66')

    await buttons[1].trigger('click')
    expect(buttons[1].attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('290')

    await buttons[2].trigger('click')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('750')
  })

  it('refresh replays the morph without changing period', async () => {
    stubReducedMotion(true)
    const wrapper = mount(PulseLineWidget, { props: { config: { source: 'loginPulse' } } })
    await wrapper.get('.pulse__refresh').trigger('click')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain('66')
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/widgets/__tests__/PulseLineWidget.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现组件**

```vue
<!-- src/components/studio/widgets/PulseLineWidget.vue -->
<template>
  <section v-if="periods" class="panel pulse">
    <header class="panel__head pulse__head">
      <h2 class="panel__title">{{ STUDIO_WORKBENCH_COPY.pulseTitle }}</h2>
      <div class="pulse__periods" role="group" :aria-label="STUDIO_WORKBENCH_COPY.periodLabel">
        <button
          v-for="period in periods"
          :key="period.id"
          type="button"
          class="pulse__period"
          :aria-pressed="period.id === activeId"
          @click="switchPeriod(period.id)"
        >
          {{ period.label }}
        </button>
      </div>
    </header>

    <div class="pulse__body">
      <div class="pulse__metric">
        <p class="pulse__value">
          <OdometerNumber :value="active?.total ?? 0" />
          <i>{{ STUDIO_WORKBENCH_COPY.unitTimes }}</i>
        </p>
        <p v-if="active" class="pulse__delta">
          <span class="pulse__delta-badge">+{{ active.deltaPct }}%</span>
          {{ STUDIO_WORKBENCH_COPY.vsLabel }}
        </p>
        <dl class="pulse__stats">
          <div>
            <dt>{{ STUDIO_WORKBENCH_COPY.peak }}</dt>
            <dd class="tnum">{{ active?.peak }}</dd>
          </div>
          <div>
            <dt>{{ STUDIO_WORKBENCH_COPY.mean }}</dt>
            <dd class="tnum">{{ active?.mean }}</dd>
          </div>
          <div>
            <dt>{{ STUDIO_WORKBENCH_COPY.range }}</dt>
            <dd>{{ active?.rangeLabel }}</dd>
          </div>
        </dl>
        <button type="button" class="pulse__refresh" @click="replay">
          {{ STUDIO_WORKBENCH_COPY.refresh }}
        </button>
      </div>

      <svg class="pulse__chart" viewBox="0 0 560 150" preserveAspectRatio="none" aria-hidden="true">
        <path :d="areaPath" class="pulse__area" />
        <path :d="linePath" class="pulse__line" />
        <circle :cx="endPoint.x" :cy="endPoint.y" r="3.5" class="pulse__end" />
      </svg>
    </div>

    <p class="sr-only" aria-live="polite">{{ readout }}</p>
  </section>
  <section v-else class="panel pulse pulse--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import OdometerNumber from '@/components/studio/OdometerNumber.vue'
import {
  easeOutCubic,
  lerpSeries,
  resample,
  scaleSeries,
  smoothPath,
} from '@/components/studio/chartGeometry'
import { readSource } from '@/components/studio/widgetConfig'
import { LOGIN_PULSE, STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-PulseLine' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const POINT_COUNT = 48
const MORPH_MS = 450

const periods = computed(() => (readSource(props.config) === 'loginPulse' ? LOGIN_PULSE : null))
const activeId = ref('24h')
const active = computed(() => periods.value?.find((p) => p.id === activeId.value) ?? null)

const shown = ref<number[]>(resample(LOGIN_PULSE[0].values, POINT_COUNT))
const reduced = ref(false)
let media: MediaQueryList | null = null
let frame = 0

if (typeof window !== 'undefined') {
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduced.value = media.matches
  media.addEventListener('change', onMediaChange)
}

function onMediaChange(event: MediaQueryListEvent): void {
  reduced.value = event.matches
}

function animateTo(target: number[]): void {
  if (frame) cancelAnimationFrame(frame)
  if (reduced.value) {
    shown.value = target
    return
  }
  const from = [...shown.value]
  const start = performance.now()
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / MORPH_MS)
    shown.value = lerpSeries(from, target, easeOutCubic(t))
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

function switchPeriod(id: string): void {
  activeId.value = id
}

function replay(): void {
  if (!active.value) return
  shown.value = resample([0], POINT_COUNT)
  animateTo(resample(active.value.values, POINT_COUNT))
}

watch(active, (next) => {
  if (next) animateTo(resample(next.values, POINT_COUNT))
})

const points = computed(() => scaleSeries(shown.value, 560, 150, 8))
const linePath = computed(() => smoothPath(points.value))
const areaPath = computed(() => `${linePath.value} L 552 142 L 8 142 Z`)
const endPoint = computed(() => points.value[points.value.length - 1])
const readout = computed(
  () =>
    `${active.value?.rangeLabel ?? ''} ${active.value?.total ?? 0} ${STUDIO_WORKBENCH_COPY.unitTimes}`,
)

onScopeDispose(() => {
  if (frame) cancelAnimationFrame(frame)
  media?.removeEventListener('change', onMediaChange)
})
</script>

<style scoped>
.pulse {
  --dur-morph: 0.45s;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 16px;
  background: var(--studio-accent-soft, var(--c-accent-soft));
}

.pulse--invalid {
  display: grid;
  place-items: center;
}

.pulse__periods {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--r-pill);
  background: var(--studio-surface, var(--c-surface));
}

.pulse__period {
  padding: 4px 12px;
  border-radius: var(--r-pill);
  color: var(--studio-ink-muted, var(--c-ink-3));
  font-size: var(--fs-mini);
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.pulse__period[aria-pressed='true'] {
  background: var(--studio-surface-dark, var(--c-dark));
  color: var(--c-on-dark);
}

.pulse__body {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.4fr);
  gap: 14px;
  flex: 1;
  min-height: 0;
}

.pulse__value {
  font-size: var(--fs-kpi);
  font-weight: 300;
  letter-spacing: -0.02em;
}

.pulse__value i {
  margin-left: 2px;
  font-size: var(--fs-body);
  font-style: normal;
}

.pulse__delta {
  margin-top: 6px;
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.pulse__delta-badge {
  padding: 2px 8px;
  border-radius: var(--r-pill);
  background: var(--c-ok);
  color: var(--c-on-dark);
}

.pulse__stats {
  display: flex;
  gap: 18px;
  margin-top: 12px;
}

.pulse__stats dt {
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.pulse__stats dd {
  margin: 2px 0 0;
  font-size: var(--fs-body);
  font-weight: 500;
}

.pulse__refresh {
  margin-top: auto;
  align-self: flex-start;
  padding: 6px 14px;
  border: 1px solid var(--studio-line, var(--c-line));
  border-radius: var(--r-pill);
  background: var(--studio-surface, var(--c-surface));
  font-size: var(--fs-label);
  transition: transform 0.18s ease;
}

.pulse__refresh:hover {
  transform: translateY(-1px);
}

.pulse__chart {
  width: 100%;
  height: 100%;
  min-height: 120px;
}

.pulse__area {
  fill: var(--studio-surface, var(--c-surface));
  opacity: 0.55;
}

.pulse__line {
  fill: none;
  stroke: var(--studio-ink, var(--c-ink));
  stroke-width: 2;
}

.pulse__end {
  fill: var(--studio-surface, var(--c-surface));
  stroke: var(--studio-ink, var(--c-ink));
  stroke-width: 2;
}

@container stage (max-width: 720px) {
  .pulse__body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/widgets/__tests__/PulseLineWidget.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/widgets/PulseLineWidget.vue src/components/studio/widgets/__tests__/PulseLineWidget.spec.ts
git commit -m "feat(studio): 登录脉搏曲线 widget"
```

---

### Task 5: KPI 与数据权限条 widget

**Files:**

- Create: `src/components/studio/widgets/StatKpiWidget.vue`
- Create: `src/components/studio/widgets/ScopeBarsWidget.vue`
- Test: `src/components/studio/widgets/__tests__/StatKpiWidget.spec.ts`
- Test: `src/components/studio/widgets/__tests__/ScopeBarsWidget.spec.ts`

**Interfaces:**

- Consumes: `readSource`；`ONLINE_USERS/API_CALLS/SCOPE_BARS/STUDIO_WORKBENCH_COPY`；`OdometerNumber`
- Produces: `StudioWidget-StatKpi`（source ∈ `'onlineUsers' | 'apiCalls'`）；`StudioWidget-ScopeBars`（source `'scopeBars'`）。非法 config 渲染 `configInvalid`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/widgets/__tests__/StatKpiWidget.spec.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StatKpiWidget from '@/components/studio/widgets/StatKpiWidget.vue'
import { STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'

describe('StatKpiWidget', () => {
  it('renders online users kpi with odometer readout', () => {
    const wrapper = mount(StatKpiWidget, { props: { config: { source: 'onlineUsers' } } })
    expect(wrapper.text()).toContain('在线用户')
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('9')
  })

  it('renders api calls kpi with delta badge', () => {
    const wrapper = mount(StatKpiWidget, { props: { config: { source: 'apiCalls' } } })
    expect(wrapper.text()).toContain('+260%')
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('54')
  })

  it('falls back on unknown source', () => {
    const wrapper = mount(StatKpiWidget, { props: { config: {} } })
    expect(wrapper.text()).toContain(STUDIO_WORKBENCH_COPY.configInvalid)
  })
})
```

```ts
// src/components/studio/widgets/__tests__/ScopeBarsWidget.spec.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ScopeBarsWidget from '@/components/studio/widgets/ScopeBarsWidget.vue'

describe('ScopeBarsWidget', () => {
  it('renders five scope rows with width and count', () => {
    const wrapper = mount(ScopeBarsWidget, { props: { config: { source: 'scopeBars' } } })
    const fills = wrapper.findAll('.scope__fill')
    expect(fills).toHaveLength(5)
    expect(fills[2].attributes('style')).toContain('width: 50%')
    expect(wrapper.text()).toContain('6 人 · 50%')
  })

  it('falls back on invalid config', () => {
    const wrapper = mount(ScopeBarsWidget, { props: { config: { source: 'x' } } })
    expect(wrapper.find('.scope__fill').exists()).toBe(false)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/widgets/__tests__/StatKpiWidget.spec.ts src/components/studio/widgets/__tests__/ScopeBarsWidget.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现两个组件**

```vue
<!-- src/components/studio/widgets/StatKpiWidget.vue -->
<template>
  <section v-if="source" class="panel kpi">
    <h2 class="kpi__title">{{ source.title }}</h2>
    <p class="kpi__value">
      <OdometerNumber :value="source.value" />
      <i>{{ source.unit }}</i>
    </p>
    <p class="kpi__caption">
      {{ source.caption }}
      <span v-if="source.deltaPct !== undefined" class="kpi__delta">+{{ source.deltaPct }}%</span>
    </p>
  </section>
  <section v-else class="panel kpi kpi--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import OdometerNumber from '@/components/studio/OdometerNumber.vue'
import { readSource } from '@/components/studio/widgetConfig'
import { API_CALLS, ONLINE_USERS, STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'
import type { KpiSource } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-StatKpi' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const source = computed<KpiSource | null>(() => {
  const key = readSource(props.config)
  if (key === 'onlineUsers') return ONLINE_USERS
  if (key === 'apiCalls') return API_CALLS
  return null
})
</script>

<style scoped>
.kpi {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 16px;
}

.kpi--invalid {
  display: grid;
  place-items: center;
}

.kpi__title {
  font-size: var(--fs-label);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.kpi__value {
  font-size: var(--fs-metric);
  font-weight: 300;
  letter-spacing: -0.02em;
}

.kpi__value i {
  margin-left: 2px;
  font-size: var(--fs-body);
  font-style: normal;
}

.kpi__caption {
  margin-top: auto;
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.kpi__delta {
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: var(--r-pill);
  background: var(--c-ok);
  color: var(--c-on-dark);
}
</style>
```

```vue
<!-- src/components/studio/widgets/ScopeBarsWidget.vue -->
<template>
  <section v-if="rows" class="panel scope">
    <h2 class="panel__title">{{ STUDIO_WORKBENCH_COPY.scopeTitle }}</h2>
    <ul class="scope__list">
      <li v-for="(row, i) in rows" :key="row.label" class="scope__row">
        <span class="scope__label">{{ row.label }}</span>
        <span class="scope__track">
          <span
            class="scope__fill"
            :class="`scope__fill--${row.tone}`"
            :style="{ width: `${row.pct}%`, animationDelay: `${i * 90}ms` }"
          ></span>
        </span>
        <span class="scope__count tnum"
          >{{ row.count }} {{ STUDIO_WORKBENCH_COPY.scopeUnit }} · {{ row.pct }}%</span
        >
      </li>
    </ul>
  </section>
  <section v-else class="panel scope scope--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { readSource } from '@/components/studio/widgetConfig'
import { SCOPE_BARS, STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-ScopeBars' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const rows = computed(() => (readSource(props.config) === 'scopeBars' ? SCOPE_BARS : null))
</script>

<style scoped>
.scope {
  --dur-bar: 0.6s;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 16px;
}

.scope--invalid {
  display: grid;
  place-items: center;
}

.scope__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.scope__row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.scope__label {
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.scope__track {
  height: 6px;
  border-radius: var(--r-pill);
  background: var(--studio-line, var(--c-line));
  overflow: hidden;
}

.scope__fill {
  display: block;
  height: 100%;
  border-radius: var(--r-pill);
  transform-origin: left;
  animation: bar-in var(--dur-bar) var(--ease-out) backwards;
}

.scope__fill--heat {
  background: var(--c-heat-3);
}
.scope__fill--accent {
  background: var(--studio-accent-strong, var(--c-accent-deep));
}
.scope__fill--ok {
  background: var(--c-ok);
}
.scope__fill--ink {
  background: var(--studio-ink, var(--c-ink-2));
}
.scope__fill--danger {
  background: var(--c-danger);
}

.scope__count {
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

@keyframes bar-in {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
</style>
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/widgets/__tests__/StatKpiWidget.spec.ts src/components/studio/widgets/__tests__/ScopeBarsWidget.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/widgets/StatKpiWidget.vue src/components/studio/widgets/ScopeBarsWidget.vue src/components/studio/widgets/__tests__/StatKpiWidget.spec.ts src/components/studio/widgets/__tests__/ScopeBarsWidget.spec.ts
git commit -m "feat(studio): KPI 与数据权限条 widget"
```

---

### Task 6: 刻度环仪表 widget

**Files:**

- Create: `src/components/studio/widgets/TickGaugeWidget.vue`
- Test: `src/components/studio/widgets/__tests__/TickGaugeWidget.spec.ts`

**Interfaces:**

- Consumes: `tickLines`；`SUCCESS_GAUGE/STUDIO_WORKBENCH_COPY`；`OdometerNumber`（decimals=1）
- Produces: `StudioWidget-TickGauge`，source `'successGauge'`；48 根刻度，点亮数 `Math.round(value/100*48)`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/widgets/__tests__/TickGaugeWidget.spec.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TickGaugeWidget from '@/components/studio/widgets/TickGaugeWidget.vue'

describe('TickGaugeWidget', () => {
  it('renders 48 ticks with 47 lit for 98.1%', () => {
    const wrapper = mount(TickGaugeWidget, { props: { config: { source: 'successGauge' } } })
    const ticks = wrapper.findAll('.gauge__tick')
    expect(ticks).toHaveLength(48)
    expect(wrapper.findAll('.gauge__tick--lit')).toHaveLength(47)
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('98.1')
  })

  it('falls back on invalid config', () => {
    const wrapper = mount(TickGaugeWidget, { props: { config: {} } })
    expect(wrapper.findAll('.gauge__tick')).toHaveLength(0)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/widgets/__tests__/TickGaugeWidget.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现组件**

```vue
<!-- src/components/studio/widgets/TickGaugeWidget.vue -->
<template>
  <section v-if="source" class="panel gauge">
    <header class="panel__head">
      <h2 class="panel__title">{{ source.title }}</h2>
      <span class="muted gauge__caption">{{ source.caption }}</span>
    </header>
    <div class="gauge__body">
      <div class="gauge__ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <line
            v-for="(tick, i) in ticks"
            :key="i"
            :x1="tick.x1"
            :y1="tick.y1"
            :x2="tick.x2"
            :y2="tick.y2"
            class="gauge__tick"
            :class="{ 'gauge__tick--lit': i < litCount }"
            :style="{ animationDelay: `${i * 12}ms` }"
          />
        </svg>
        <p class="gauge__center">
          <OdometerNumber :value="source.value" :decimals="1" />
          <i>%</i>
        </p>
      </div>
      <dl class="gauge__side">
        <div>
          <dt>{{ STUDIO_WORKBENCH_COPY.gaugeOperations }}</dt>
          <dd class="tnum">{{ source.operations }}</dd>
        </div>
        <div>
          <dt>{{ STUDIO_WORKBENCH_COPY.gaugeRate }}</dt>
          <dd class="tnum">{{ source.value }}%</dd>
        </div>
      </dl>
    </div>
    <p class="sr-only" aria-live="polite">{{ source.value }}</p>
  </section>
  <section v-else class="panel gauge gauge--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import OdometerNumber from '@/components/studio/OdometerNumber.vue'
import { tickLines } from '@/components/studio/chartGeometry'
import { readSource } from '@/components/studio/widgetConfig'
import { STUDIO_WORKBENCH_COPY, SUCCESS_GAUGE } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-TickGauge' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const source = computed(() => (readSource(props.config) === 'successGauge' ? SUCCESS_GAUGE : null))
const ticks = tickLines(48, 60, 60, 44, 52)
const litCount = computed(() => Math.round(((source.value?.value ?? 0) / 100) * 48))
</script>

<style scoped>
.gauge {
  --dur-tick: 0.4s;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 16px;
}

.gauge--invalid {
  display: grid;
  place-items: center;
}

.gauge__caption {
  font-size: var(--fs-mini);
}

.gauge__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.gauge__ring {
  position: relative;
  width: min(150px, 100%);
  margin-inline: auto;
}

.gauge__ring svg {
  display: block;
  width: 100%;
}

.gauge__tick {
  stroke: var(--studio-line, var(--c-line-dash));
  stroke-width: 2;
  stroke-linecap: round;
  animation: tick-in var(--dur-tick) ease backwards;
}

.gauge__tick--lit {
  stroke: var(--studio-accent-strong, var(--c-accent-deep));
}

.gauge__center {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: var(--fs-title);
  font-weight: 500;
}

.gauge__center i {
  font-style: normal;
  font-size: var(--fs-mini);
}

.gauge__side {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gauge__side dt {
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.gauge__side dd {
  margin: 2px 0 0;
  font-size: var(--fs-body);
  font-weight: 500;
}

@keyframes tick-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/widgets/__tests__/TickGaugeWidget.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/widgets/TickGaugeWidget.vue src/components/studio/widgets/__tests__/TickGaugeWidget.spec.ts
git commit -m "feat(studio): 刻度环仪表 widget"
```

---

### Task 7: 登录热力图 widget

**Files:**

- Create: `src/components/studio/widgets/LoginHeatWidget.vue`
- Test: `src/components/studio/widgets/__tests__/LoginHeatWidget.spec.ts`

**Interfaces:**

- Consumes: `heatLevel`；`LOGIN_HEAT/STUDIO_WORKBENCH_COPY`
- Produces: `StudioWidget-LoginHeat`，source `'loginHeat'`；7×24=168 格；失败格 class `heat__cell--fail`；波浪延迟 `--d: {col*18+row*8}ms`。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/widgets/__tests__/LoginHeatWidget.spec.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LoginHeatWidget from '@/components/studio/widgets/LoginHeatWidget.vue'

describe('LoginHeatWidget', () => {
  it('renders 168 cells, one failure hatch and peak label', () => {
    const wrapper = mount(LoginHeatWidget, { props: { config: { source: 'loginHeat' } } })
    expect(wrapper.findAll('.heat__grid .heat__cell')).toHaveLength(168)
    expect(wrapper.findAll('.heat__grid .heat__cell--fail')).toHaveLength(1)
    expect(wrapper.findAll('.heat__grid .heat__cell--l4')).toHaveLength(1)
    expect(wrapper.text()).toContain('高峰：周日 10:00 · 38 次')
  })

  it('stagger delay grows with column index', () => {
    const wrapper = mount(LoginHeatWidget, { props: { config: { source: 'loginHeat' } } })
    const cells = wrapper.findAll('.heat__grid .heat__cell')
    expect(cells[1].attributes('style')).toContain('--d: 18ms')
    expect(cells[24].attributes('style')).toContain('--d: 8ms')
  })

  it('falls back on invalid config', () => {
    const wrapper = mount(LoginHeatWidget, { props: { config: {} } })
    expect(wrapper.findAll('.heat__grid .heat__cell')).toHaveLength(0)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/widgets/__tests__/LoginHeatWidget.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现组件**

```vue
<!-- src/components/studio/widgets/LoginHeatWidget.vue -->
<template>
  <section v-if="source" class="panel heat">
    <header class="panel__head">
      <h2 class="panel__title">{{ source.title }}</h2>
      <span class="muted heat__hint">{{ HOUR_HINT }}</span>
    </header>

    <div class="heat__grid">
      <span class="heat__corner"></span>
      <span v-for="h in hourLabels" :key="h" class="heat__hour tnum">{{ h }}</span>
      <template v-for="(row, r) in source.cells" :key="source.rows[r]">
        <span class="heat__row-label">{{ source.rows[r] }}</span>
        <span
          v-for="(value, c) in row"
          :key="c"
          class="heat__cell"
          :class="[`heat__cell--l${level(value)}`, { 'heat__cell--fail': isFail(r, c) }]"
          :style="{ '--d': `${c * 18 + r * 8}ms` }"
        ></span>
      </template>
    </div>

    <footer class="heat__foot">
      <span class="muted">{{ source.peakLabel }}</span>
      <span class="heat__legend">
        {{ STUDIO_WORKBENCH_COPY.heatLow }}
        <i
          v-for="l in 4"
          :key="l"
          class="heat__cell heat__legend-swatch"
          :class="`heat__cell--l${l}`"
        ></i>
        {{ STUDIO_WORKBENCH_COPY.heatHigh }}
        <i class="heat__cell heat__cell--fail heat__legend-swatch"></i>
        {{ STUDIO_WORKBENCH_COPY.heatFailure }}
      </span>
    </footer>
  </section>
  <section v-else class="panel heat heat--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { heatLevel } from '@/components/studio/chartGeometry'
import { readSource } from '@/components/studio/widgetConfig'
import { LOGIN_HEAT, STUDIO_WORKBENCH_COPY } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-LoginHeat' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const HOUR_HINT = STUDIO_WORKBENCH_COPY.heatHint
const source = computed(() => (readSource(props.config) === 'loginHeat' ? LOGIN_HEAT : null))
const hourLabels = ['00', '03', '06', '09', '12', '15', '18', '21']
const max = computed(() => Math.max(...(source.value?.cells.flat() ?? [1])))
const failSet = computed(() => new Set((source.value?.failures ?? []).map(([r, c]) => `${r}:${c}`)))

function level(value: number): number {
  return heatLevel(value, max.value)
}

function isFail(r: number, c: number): boolean {
  return failSet.value.has(`${r}:${c}`)
}
</script>

<style scoped>
.heat {
  --dur-heat: 0.4s;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 16px;
}

.heat--invalid {
  display: grid;
  place-items: center;
}

.heat__hint {
  font-size: var(--fs-mini);
}

.heat__grid {
  display: grid;
  grid-template-columns: 40px repeat(24, minmax(0, 1fr));
  gap: 4px;
  align-items: center;
}

.heat__hour {
  grid-column: span 3;
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.heat__row-label {
  font-size: var(--fs-mini);
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.heat__cell {
  height: 14px;
  border-radius: 4px;
  background: var(--studio-line, var(--c-line));
  animation: heat-in var(--dur-heat) var(--ease-out) backwards;
  animation-delay: var(--d, 0ms);
}

.heat__cell--l0 {
  background: var(--studio-line, var(--c-line));
}
.heat__cell--l1 {
  background: var(--c-heat-1);
}
.heat__cell--l2 {
  background: var(--c-heat-2);
}
.heat__cell--l3 {
  background: var(--c-heat-3);
}
.heat__cell--l4 {
  background: var(--c-heat-4);
}

.heat__cell--fail {
  background: repeating-linear-gradient(
    45deg,
    var(--c-danger),
    var(--c-danger) 2px,
    var(--c-heat-2) 2px,
    var(--c-heat-2) 4px
  );
}

.heat__foot {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: var(--fs-mini);
}

.heat__legend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--studio-ink-muted, var(--c-ink-3));
}

.heat__legend-swatch {
  width: 10px;
  height: 10px;
  animation: none;
}

@keyframes heat-in {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
```

小时表头 8 个标签各占 3 列（`grid-column: span 3`），与 24 列对齐；首行第一个空位由 `.heat__corner` 占 40px 列。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/widgets/__tests__/LoginHeatWidget.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/widgets/LoginHeatWidget.vue src/components/studio/widgets/__tests__/LoginHeatWidget.spec.ts
git commit -m "feat(studio): 登录热力图 widget"
```

---

### Task 8: 近7天柱状图 widget（sk-chart-duo）

**Files:**

- Create: `src/components/studio/widgets/FoldBarsWidget.vue`
- Test: `src/components/studio/widgets/__tests__/FoldBarsWidget.spec.ts`

**Interfaces:**

- Consumes: `FoldBarChart`（sk-chart-duo 0.1.1）、`crestioChartTheme`、`WEEK_OPERATIONS/STUDIO_WORKBENCH_COPY`
- Produces: `StudioWidget-FoldBars`，source `'weekOperations'`；生命周期模式与 `WorkProgressCard.vue:123-152` 一致（ResizeObserver 只响应宽度、rAF 合并、onScopeDispose destroy）。

- [ ] **Step 1: 写失败测试**

```ts
// src/components/studio/widgets/__tests__/FoldBarsWidget.spec.ts
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FoldBarsWidget from '@/components/studio/widgets/FoldBarsWidget.vue'

const chartMocks = vi.hoisted(() => ({
  chart: { on: vi.fn(), resize: vi.fn(), destroy: vi.fn() },
  constructor: vi.fn(),
}))

vi.mock('sk-chart-duo', () => {
  const FoldBarChart = vi.fn(function () {
    chartMocks.constructor()
    return chartMocks.chart
  })
  return { FoldBarChart }
})

class ResizeObserverMock {
  observe = vi.fn()
  disconnect = vi.fn()
  constructor(callback: ResizeObserverCallback) {
    void callback
  }
}

describe('FoldBarsWidget lifecycle', () => {
  beforeEach(() => {
    chartMocks.constructor.mockClear()
    chartMocks.chart.destroy.mockClear()
    vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  })

  it('creates one chart and destroys it on unmount', () => {
    const wrapper = mount(FoldBarsWidget, { props: { config: { source: 'weekOperations' } } })
    expect(chartMocks.constructor).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    expect(chartMocks.chart.destroy).toHaveBeenCalledTimes(1)
  })

  it('falls back on invalid config without instantiating the chart', () => {
    const wrapper = mount(FoldBarsWidget, { props: { config: {} } })
    expect(chartMocks.constructor).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('组件配置无效')
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/components/studio/widgets/__tests__/FoldBarsWidget.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现组件**

```vue
<!-- src/components/studio/widgets/FoldBarsWidget.vue -->
<template>
  <section v-if="valid" class="panel bars">
    <header class="panel__head">
      <h2 class="panel__title">{{ BARS_TITLE }}</h2>
      <span class="muted bars__total tnum">{{ total }} {{ STUDIO_WORKBENCH_COPY.unitTimes }}</span>
    </header>
    <div ref="host" class="bars__chart" :style="chartBox"></div>
    <p class="sr-only" aria-live="polite">{{ readout }}</p>
  </section>
  <section v-else class="panel bars bars--invalid">
    <p class="muted">{{ STUDIO_WORKBENCH_COPY.configInvalid }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref } from 'vue'
import { FoldBarChart } from 'sk-chart-duo'
import type { FoldBarDatum, TooltipPart } from 'sk-chart-duo'
import { readSource } from '@/components/studio/widgetConfig'
import { crestioChartTheme } from '@/data/crestioChartTheme'
import { STUDIO_WORKBENCH_COPY, WEEK_OPERATIONS } from '@/data/studioWorkbench'

defineOptions({ name: 'StudioWidget-FoldBars' })

interface Props {
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const BARS_TITLE = STUDIO_WORKBENCH_COPY.barsTitle
const CHART_HEIGHT = 170
const chartBox = { height: `${CHART_HEIGHT}px` }

const valid = computed(() => readSource(props.config) === 'weekOperations')
const DATA: FoldBarDatum[] = WEEK_OPERATIONS.map((day) => ({ label: day.label, value: day.value }))
const TODAY_INDEX = WEEK_OPERATIONS.findIndex((day) => day.isToday)
const total = computed(() => WEEK_OPERATIONS.reduce((a, b) => a + b.value, 0))

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(vars[key] ?? ''))
}

const readout = ref(fill(STUDIO_WORKBENCH_COPY.barsReadout, DATA[TODAY_INDEX]))

const host = ref<HTMLElement | null>(null)
let chart: FoldBarChart | null = null
let observer: ResizeObserver | null = null
let frame = 0
let lastWidth = 0

onMounted(() => {
  const el = host.value
  if (!el || !valid.value) return
  lastWidth = el.getBoundingClientRect().width
  chart = new FoldBarChart(el, {
    data: DATA,
    width: Math.max(lastWidth, 1),
    height: CHART_HEIGHT,
    ariaLabel: BARS_TITLE,
    theme: crestioChartTheme(),
    padding: { top: 40, right: 6, bottom: 20, left: 6 },
    axis: { ticks: [] },
    xAxis: { showGrid: false },
    state: { defaultActive: TODAY_INDEX },
    style: { pill: { enabled: false }, fadeMask: { enabled: false } },
    tooltip: {
      formatter: (datum): TooltipPart[] => [
        { text: fill(STUDIO_WORKBENCH_COPY.barsReadout, datum), tone: 'b' },
      ],
    },
  })
  chart.on('column:enter', (payload) => {
    readout.value = fill(STUDIO_WORKBENCH_COPY.barsReadout, payload.datum)
  })
  observer = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1]
    if (!entry) return
    const { width } = entry.contentRect
    if (width < 1 || Math.abs(width - lastWidth) < 1) return
    lastWidth = width
    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => chart?.resize(width, CHART_HEIGHT))
  })
  observer.observe(el)
})

onScopeDispose(() => {
  if (frame) cancelAnimationFrame(frame)
  observer?.disconnect()
  chart?.destroy()
  chart = null
})
</script>

<style scoped>
.bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 16px;
  overflow: hidden;
}

.bars--invalid {
  display: grid;
  place-items: center;
}

.bars__total {
  font-size: var(--fs-mini);
}

.bars__chart {
  width: 100%;
  margin-top: auto;
}

.bars__chart :deep(svg:focus) {
  outline: none;
}

.bars__chart :deep(svg:focus-visible) {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
  border-radius: var(--r-card);
}
</style>
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/components/studio/widgets/__tests__/FoldBarsWidget.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/components/studio/widgets/FoldBarsWidget.vue src/components/studio/widgets/__tests__/FoldBarsWidget.spec.ts
git commit -m "feat(studio): 近7天柱状图 widget"
```

---

### Task 9: 内置 widget 注册

**Files:**

- Create: `src/dashboard-studio/widgets/registerBuiltinWidgets.ts`
- Test: `src/dashboard-studio/widgets/__tests__/registerBuiltinWidgets.spec.ts`

**Interfaces:**

- Consumes: `studioWidgetRegistry`；六个 widget 组件
- Produces: `BUILTIN_WIDGET_TYPES: readonly string[]`（`['pulse-line','stat-kpi','fold-bars','tick-gauge','scope-bars','login-heat']`）；`registerBuiltinWidgets(): void`（幂等，`replace: true`）。loader 必须 `.then((m) => m.default)`——`useWidgetComponent` 把 loader 结果直接当 Component，动态 import 的命名空间对象不是组件。

- [ ] **Step 1: 写失败测试**

```ts
// src/dashboard-studio/widgets/__tests__/registerBuiltinWidgets.spec.ts
import { describe, expect, it } from 'vitest'
import {
  BUILTIN_WIDGET_TYPES,
  registerBuiltinWidgets,
} from '@/dashboard-studio/widgets/registerBuiltinWidgets'
import { studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'

describe('registerBuiltinWidgets', () => {
  it('registers all six types idempotently', () => {
    registerBuiltinWidgets()
    registerBuiltinWidgets()
    for (const type of BUILTIN_WIDGET_TYPES) {
      const definition = studioWidgetRegistry.get(type)
      expect(definition?.version).toBe(1)
      expect(definition?.defaultLayout.w).toBeGreaterThan(0)
    }
  })

  it('loaders resolve to named components', async () => {
    registerBuiltinWidgets()
    const definition = studioWidgetRegistry.get('pulse-line')
    const component = await definition?.loader()
    expect((component as { name?: string }).name).toBe('StudioWidget-PulseLine')
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/dashboard-studio/widgets/__tests__/registerBuiltinWidgets.spec.ts`
Expected: FAIL

- [ ] **Step 3: 实现注册模块**

```ts
// src/dashboard-studio/widgets/registerBuiltinWidgets.ts
import { studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'

export const BUILTIN_WIDGET_TYPES = [
  'pulse-line',
  'stat-kpi',
  'fold-bars',
  'tick-gauge',
  'scope-bars',
  'login-heat',
] as const

export function registerBuiltinWidgets(): void {
  studioWidgetRegistry.register(
    {
      type: 'pulse-line',
      version: 1,
      title: '登录脉搏',
      loader: () =>
        import('@/components/studio/widgets/PulseLineWidget.vue').then((m) => m.default),
      defaultLayout: { w: 8, h: 4 },
    },
    { replace: true },
  )
  studioWidgetRegistry.register(
    {
      type: 'stat-kpi',
      version: 1,
      title: '实时 KPI',
      loader: () => import('@/components/studio/widgets/StatKpiWidget.vue').then((m) => m.default),
      defaultLayout: { w: 4, h: 2 },
    },
    { replace: true },
  )
  studioWidgetRegistry.register(
    {
      type: 'fold-bars',
      version: 1,
      title: '近 7 天操作量',
      loader: () => import('@/components/studio/widgets/FoldBarsWidget.vue').then((m) => m.default),
      defaultLayout: { w: 4, h: 3 },
    },
    { replace: true },
  )
  studioWidgetRegistry.register(
    {
      type: 'tick-gauge',
      version: 1,
      title: '操作成功率',
      loader: () =>
        import('@/components/studio/widgets/TickGaugeWidget.vue').then((m) => m.default),
      defaultLayout: { w: 4, h: 3 },
    },
    { replace: true },
  )
  studioWidgetRegistry.register(
    {
      type: 'scope-bars',
      version: 1,
      title: '数据权限分布',
      loader: () =>
        import('@/components/studio/widgets/ScopeBarsWidget.vue').then((m) => m.default),
      defaultLayout: { w: 4, h: 3 },
    },
    { replace: true },
  )
  studioWidgetRegistry.register(
    {
      type: 'login-heat',
      version: 1,
      title: '登录热力',
      loader: () =>
        import('@/components/studio/widgets/LoginHeatWidget.vue').then((m) => m.default),
      defaultLayout: { w: 12, h: 3 },
    },
    { replace: true },
  )
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/dashboard-studio/widgets/__tests__/registerBuiltinWidgets.spec.ts`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/dashboard-studio/widgets/registerBuiltinWidgets.ts src/dashboard-studio/widgets/__tests__/registerBuiltinWidgets.spec.ts
git commit -m "feat(studio): 内置 widget 注册"
```

---

### Task 10: 视图挂载、入场动效与令牌

**Files:**

- Modify: `src/styles/tokens.css`（`:root` 末尾追加）
- Modify: `src/styles/base.css`（追加 keyframes）
- Modify: `src/data/colorOverview.ts:4-15`
- Modify: `src/views/DashboardView.vue`
- Create: `src/views/StudioWorkbenchView.vue`
- Modify: `src/views/__tests__/DashboardView.spec.ts`（整文件替换）
- Test: `src/views/__tests__/StudioWorkbenchView.spec.ts`

**Interfaces:**

- Consumes: `registerBuiltinWidgets`；`useDashboardStudioStore`；`createWorkbenchSchema`；`StudioWidgetHost`；`STUDIO_WORKBENCH_COPY`
- Produces: 路由不变（`#/dashboard`），view-switch 增加「Studio 工作台」；视图根节点应用 `store.theme.tokens`（`--studio-*`），widget 样式全部消费 `--studio-*` 带全局令牌 fallback。

- [ ] **Step 1: 写失败测试**

```ts
// src/views/__tests__/StudioWorkbenchView.spec.ts
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import StudioWorkbenchView from '@/views/StudioWorkbenchView.vue'

describe('StudioWorkbenchView', () => {
  it('renders seven widget cells and resolves hosts to widgets', async () => {
    const wrapper = mount(StudioWorkbenchView, {
      global: { plugins: [createPinia()] },
    })
    await flushPromises()
    expect(wrapper.findAll('.studio-workbench__cell')).toHaveLength(7)
    expect(wrapper.find('.pulse').exists()).toBe(true)
    expect(wrapper.findAll('.heat__grid .heat__cell')).toHaveLength(168)
    expect(wrapper.find('.gauge__tick').exists()).toBe(true)
  })

  it('applies studio theme tokens on the root', async () => {
    const wrapper = mount(StudioWorkbenchView, {
      global: { plugins: [createPinia()] },
    })
    await flushPromises()
    expect(wrapper.attributes('style')).toContain('--studio-accent')
  })
})
```

```ts
// src/views/__tests__/DashboardView.spec.ts（整文件替换）
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import DashboardView from '@/views/DashboardView.vue'

describe('DashboardView', () => {
  it('shows team demo by default with a two-option switch', () => {
    const wrapper = mount(DashboardView, { global: { plugins: [createPinia()] } })
    const options = wrapper.findAll('.view-switch__option')
    expect(options).toHaveLength(2)
    expect(options[0].text()).toBe('团队演示')
    expect(options[1].text()).toBe('Studio 工作台')
  })

  it('switches to the studio workbench and back', async () => {
    const wrapper = mount(DashboardView, { global: { plugins: [createPinia()] } })
    await wrapper.findAll('.view-switch__option')[1].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.studio-workbench__cell')).toHaveLength(7)

    await wrapper.findAll('.view-switch__option')[0].trigger('click')
    await flushPromises()
    expect(wrapper.find('.studio-workbench__cell').exists()).toBe(false)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/views/__tests__/StudioWorkbenchView.spec.ts src/views/__tests__/DashboardView.spec.ts`
Expected: FAIL

- [ ] **Step 3: 令牌与全局 keyframes**

`src/styles/tokens.css` 的 `:root` 末尾（`--ff-base` 块之前）追加：

```css
/* 语义数据色：成功/失败与热力阶梯（琥珀四档，跟品牌色同族） */
--c-ok: #4a7d54;
--c-danger: #b3402f;
--c-heat-1: #f3e3b8;
--c-heat-2: #ecc978;
--c-heat-3: #e0ae4a;
--c-heat-4: #c98f2b;
```

`src/styles/base.css` 末尾追加（reduced-motion 媒体查询之前）：

```css
/* Studio 工作台卡片弹射入场：过冲回弹，错峰 delay 由视图内联 --i 控制 */
@keyframes spring-in {
  0% {
    opacity: 0;
    transform: translateY(14px) scale(0.98);
  }
  70% {
    opacity: 1;
    transform: translateY(-3px) scale(1.004);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}
```

- [ ] **Step 4: view-switch 数据与映射**

`src/data/colorOverview.ts`：

```ts
export type DashboardViewId = 'color' | 'team' | 'studio'
```

`DASHBOARD_VIEW_OPTIONS` 改为：

```ts
export const DASHBOARD_VIEW_OPTIONS = [
  { id: 'color', label: '色彩总览', hidden: true },
  { id: 'team', label: '团队演示', hidden: false },
  { id: 'studio', label: 'Studio 工作台', hidden: false },
] as const satisfies readonly DashboardViewOption[]
```

`src/views/DashboardView.vue` script 增加导入与映射：

```ts
import StudioWorkbenchView from '@/views/StudioWorkbenchView.vue'
```

```ts
const activeComponent = computed(() => {
  if (activeView.value === 'color') return ColorOverviewView
  if (activeView.value === 'studio') return StudioWorkbenchView
  return TeamDemoView
})
```

- [ ] **Step 5: 实现视图**

```vue
<!-- src/views/StudioWorkbenchView.vue -->
<template>
  <div class="studio-workbench" :style="themeStyle">
    <header class="studio-workbench__head">
      <p class="studio-workbench__date muted">{{ STUDIO_WORKBENCH_COPY.dateLine }}</p>
      <h1 class="studio-workbench__greeting">{{ STUDIO_WORKBENCH_COPY.greeting }}</h1>
      <p class="studio-workbench__subtitle muted">{{ STUDIO_WORKBENCH_COPY.subtitle }}</p>
    </header>

    <div class="studio-workbench__grid">
      <div
        v-for="(widget, i) in cells"
        :key="widget.id"
        class="studio-workbench__cell"
        :style="{
          gridColumn: `span ${widget.layout.w}`,
          gridRow: `span ${widget.layout.h}`,
          '--i': i,
        }"
      >
        <StudioWidgetHost :type="widget.type" :config="widget.config" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CSSProperties } from 'vue'
import { useDashboardStudioStore } from '@/dashboard-studio/stores/dashboardStudio'
import { registerBuiltinWidgets } from '@/dashboard-studio/widgets/registerBuiltinWidgets'
import StudioWidgetHost from '@/dashboard-studio/widgets/StudioWidgetHost.vue'
import { STUDIO_WORKBENCH_COPY, createWorkbenchSchema } from '@/data/studioWorkbench'

defineOptions({ name: 'Studio-WorkbenchView' })

registerBuiltinWidgets()

const store = useDashboardStudioStore()
store.loadSchema(createWorkbenchSchema())

const themeStyle = computed(() => store.theme.tokens as CSSProperties)
const cells = computed(() => store.activePage?.widgets ?? [])
</script>

<style scoped>
.studio-workbench {
  --dur-enter: 0.55s;
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --stagger: 70ms;
  min-width: 0;
  padding-top: clamp(12px, 2.2cqi, 20px);
}

.studio-workbench__date {
  font-size: var(--fs-label);
  letter-spacing: 0.04em;
}

.studio-workbench__greeting {
  margin-top: 4px;
  font-size: var(--fs-display);
  font-weight: 500;
  letter-spacing: -0.02em;
}

.studio-workbench__subtitle {
  margin-top: 6px;
  font-size: var(--fs-body);
}

.studio-workbench__grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 76px;
  gap: 14px;
  margin-top: clamp(12px, 2.2cqi, 20px);
}

.studio-workbench__cell {
  min-width: 0;
  min-height: 0;
  animation: spring-in var(--dur-enter) var(--ease-spring) backwards;
  animation-delay: calc(var(--i) * var(--stagger));
}

.studio-workbench__cell > * {
  height: 100%;
}

@container stage (max-width: 720px) {
  .studio-workbench__cell {
    grid-column: span 12 !important;
    grid-row: span 3 !important;
  }
}
</style>
```

- [ ] **Step 6: 跑测试确认通过**

Run: `npx vitest run src/views/__tests__/StudioWorkbenchView.spec.ts src/views/__tests__/DashboardView.spec.ts`
Expected: PASS

- [ ] **Step 7: 全量测试 + 格式化改动文件**

Run: `npm run test:unit`
Expected: 全绿（含既有 spec；若 `DashboardView.spec.ts` 之外还有断言「switch 不渲染」的旧用例，按新双选项事实更新该断言）
Run: `npx prettier --write src/data/studioWorkbench.ts src/data/colorOverview.ts src/components/studio src/views/StudioWorkbenchView.vue src/views/DashboardView.vue src/views/__tests__/DashboardView.spec.ts src/views/__tests__/StudioWorkbenchView.spec.ts src/dashboard-studio/widgets/registerBuiltinWidgets.ts src/styles/tokens.css src/styles/base.css`

- [ ] **Step 8: 提交**

```bash
git add src/styles/tokens.css src/styles/base.css src/data/colorOverview.ts src/views/DashboardView.vue src/views/StudioWorkbenchView.vue src/views/__tests__/DashboardView.spec.ts src/views/__tests__/StudioWorkbenchView.spec.ts
git commit -m "feat(studio): Studio 工作台视图与弹射入场"
```

---

### Task 11: 六门验收 + 浏览器实测

**Files:** 无新增（仅验证与修复）

- [ ] **Step 1: 六门全绿**

```bash
npm run lint:check
npm run format:check
npm run type-check
npm run test:unit
npm run build
cmp public/flux/index.html dist/flux/index.html
```

Expected: 全部 exit 0。任何一门失败先修根因，不改冻结文件、不跳过 hook。

- [ ] **Step 2: 起 dev server 并浏览器实测**

Run: `npm run dev`（background，端口 5173）
用 browser-use MCP：

1. `mcp__browser-use__navigate_page` → `http://localhost:5173/#/dashboard`
2. `mcp__browser-use__take_snapshot` → 找到「Studio 工作台」按钮并 `mcp__browser-use__click`
3. `mcp__browser-use__take_screenshot` → 确认 7 卡布局：主卡琥珀 wash、右列 KPI、底排柱状/刻度环/权限条、整宽热力；无重叠/裁切
4. 点击「7 天」「30 天」分段，各截一张 → 数字与曲线变化、曲线形态不同
5. 点击「刷新」→ 曲线从零重 morph
6. `mcp__browser-use__list_console_messages` → 无 error 级消息
7. 窄档验证：`mcp__browser-use__evaluate_script` 设 viewport 390×844（或 navigate 带设备模拟）后截图 → 单列不溢出

Expected: 截图与断言一致；发现问题回到对应 Task 修复后重跑本 Task。

- [ ] **Step 3: 收尾提交（如有修复）**

```bash
git add -u src
git commit -m "fix(studio): 浏览器实测修复"
```

（无修复则不提交。）

---

## 自审记录

- Spec 覆盖：里程表（T2/T4/T5/T6）、弹射入场（T10）、曲线 morph（T4）、刻度环（T6）、热力波浪（T7）、柱状图（T8）、KPI/权限条（T5）、注册与 schema 校验（T1/T9/T10）、reduced-motion（全局 CSS + T4 matchMedia）、aria-live（各 widget）。P2/P3 明确排除。
- 类型一致性：`readSource`、`resample/lerpSeries/easeOutCubic/scaleSeries/smoothPath/tickLines/heatLevel`、`OdometerNumber {value,decimals}`、`BUILTIN_WIDGET_TYPES` 与种子 type 字符串逐一对齐；loader 统一 `.then(m => m.default)`。
- 已知执行期风险：① 旧 `DashboardView.spec.ts` 若有「单选项隐藏 switch」断言，Task 10 已整文件替换；② `tickLines` 外半径参数名 `r2_` 勿与舍入 `r2` 混淆；③ 热力图例色块共用 `heat__cell` class，格数断言一律限定 `.heat__grid` 内（测试已按此写）。
