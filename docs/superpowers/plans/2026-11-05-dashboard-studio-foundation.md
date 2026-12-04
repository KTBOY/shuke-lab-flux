# Dashboard Studio Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 建立 Dashboard Studio 的类型、校验、版本迁移、主题注册、Widget 注册、异步边界和 Pinia 状态基础，同时保持现有页面零视觉变化。

**Architecture:** 新增独立 `src/dashboard-studio` 领域目录，主题和 Widget 使用实例化注册表，Schema 使用手写运行时校验和迁移入口，Pinia 只承载 Studio 状态。现有颜色实验室、团队演示和九卡组件不迁移。

**Tech Stack:** Vue 3.5.43、TypeScript 6.0.3、Vite 8.3.0、Pinia 3.0.4、Vitest 5.0.1

**Spec:** `docs/dashboard-studio-audit.md` 与用户提供的 Dashboard Studio 开发规范

## Global Constraints

- 不安装 ECharts、vue-echarts、G6、Vue Flow、Grid Layout Plus、GSAP、Three.js、TresJS。
- 不修改 `public/flux/index.html`、`src/views/FluxStudioView.vue`、`src/components/flux/**`、`src/composables/useFluidField.ts`。
- 不迁移、不重构团队演示九卡和现有 onboarding 单例。
- UI 主题只引用现有 `tokens.css` 语义，不在组件中写颜色魔法值。
- 使用显式 import、`import type`、`<script setup lang="ts">`、interface props、scoped BEM。
- 不创建 `index.ts` 桶文件；文件名 ASCII。
- 新运行时依赖只允许精确锁定 `pinia@3.0.4`。
- 所有新配置具备类型、运行时校验、版本字段和失败降级。
- 每阶段结束运行完整门禁，并单独提交。

---

### Task 1: 建立干净提交基线

**Files:**

- Commit: 当前 P0 色彩总览相关文件
- Commit: `docs/dashboard-studio-audit.md`

**Interfaces:**

- Consumes: 已完成的 P0 双视图实现和审计报告
- Produces: 两个独立、可回滚的本地提交，工作区只剩后续任务改动

- [x] **Step 1: 复核 P0 文件范围**

Run: `git status --short`
Expected: 只有已实现的色彩总览文件、测试和审计文档。

- [x] **Step 2: 提交 P0**

```bash
git add src/views/DashboardView.vue src/views/ColorOverviewView.vue src/views/TeamDemoView.vue src/data/colorOverview.ts src/data/fluxColorMetrics.ts src/data/__tests__/fluxColorMetrics.spec.ts src/components/color-overview src/components/dashboard/__tests__ src/views/__tests__
git commit -m "feat(dashboard): 增加色彩总览与团队演示双视图"
```

- [x] **Step 3: 提交审计报告**

```bash
git add docs/dashboard-studio-audit.md
git commit -m "docs(studio): 增加 Dashboard Studio 工程审计报告"
```

- [x] **Step 4: 确认干净**

Run: `git status --short`
Expected: 无输出。

### Task 2: 引入 Pinia 并更新依赖规则

**Files:**

- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `src/main.ts`
- Modify: `AGENTS.md`
- Test: `src/dashboard-studio/__tests__/pinia.spec.ts`

**Interfaces:**

- Consumes: Vue 3.5.43
- Produces: 全局 Pinia 实例和 `pinia@3.0.4` 依赖白名单

- [x] **Step 1: 先写 Pinia 可创建 store 的失败测试**

```ts
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

const useSmokeStore = defineStore('smoke', {
  state: () => ({ count: 1 }),
})

describe('pinia dependency', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('creates and isolates a store', () => {
    expect(useSmokeStore().count).toBe(1)
  })
})
```

- [x] **Step 2: 运行测试确认依赖缺失**

Run: `npm run test:unit -- src/dashboard-studio/__tests__/pinia.spec.ts`
Expected: FAIL，无法解析 `pinia`。

- [x] **Step 3: 精确安装并注册**

Run: `npm install --save-exact pinia@3.0.4`

```ts
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import '@fontsource-variable/inter'
import '@/styles/tokens.css'
import '@/styles/base.css'
import App from '@/App.vue'
import { router } from '@/router'

createApp(App).use(createPinia()).use(router).mount('#app')
```

- [x] **Step 4: 更新 AGENTS 依赖白名单**

把 `AGENTS.md:11` 的“没有 Pinia”改为：`pinia@3.0.4` 是 Dashboard Studio 阶段 1 批准的唯一新运行时依赖，必须精确锁版。明确 ECharts、G6、Vue Flow、Grid Layout Plus、GSAP、Three/TresJS 仍需逐阶段批准，未批准不得安装。

- [x] **Step 5: 重新运行测试和构建**

Run: `npm run test:unit -- src/dashboard-studio/__tests__/pinia.spec.ts && npm run build`
Expected: PASS。

### Task 3: Dashboard Schema 类型、校验与版本迁移

**Files:**

- Create: `src/dashboard-studio/schema/dashboardSchema.ts`
- Create: `src/dashboard-studio/schema/dashboardSchemaValidation.ts`
- Create: `src/dashboard-studio/schema/dashboardSchemaMigration.ts`
- Test: `src/dashboard-studio/schema/__tests__/dashboardSchema.spec.ts`

**Interfaces:**

```ts
export const DASHBOARD_SCHEMA_VERSION = 1

export interface WidgetLayoutSchema {
  x: number
  y: number
  w: number
  h: number
  minW?: number
  minH?: number
}

export interface WidgetInstanceSchema {
  id: string
  type: string
  version: number
  config: Readonly<Record<string, unknown>>
  layout: WidgetLayoutSchema
}

export interface DashboardPageSchema {
  id: string
  title: string
  widgets: readonly WidgetInstanceSchema[]
}

export interface DashboardSchema {
  schemaVersion: typeof DASHBOARD_SCHEMA_VERSION
  id: string
  name: string
  themeId: string
  pages: readonly DashboardPageSchema[]
}

export interface DashboardSchemaIssue {
  path: string
  code:
    | 'invalid-type'
    | 'missing-field'
    | 'invalid-version'
    | 'unsupported-version'
    | 'duplicate-id'
    | 'invalid-layout'
  message: string
}

export type DashboardSchemaResult =
  { ok: true; value: DashboardSchema } | { ok: false; issues: readonly DashboardSchemaIssue[] }

export function createDashboardSchema(input: {
  id: string
  name: string
  themeId: string
  pages?: readonly DashboardPageSchema[]
}): DashboardSchema

export function validateDashboardSchema(input: unknown): DashboardSchemaResult
export function parseDashboardSchema(input: unknown): DashboardSchemaResult
```

- [x] **Step 1: 写失败测试**

测试必须覆盖：合法 v1；非对象；缺少字段；空字符串；重复页面 ID；跨页面重复 Widget ID；负坐标；零宽高；非整数布局；非对象 config；未来版本拒绝；`createDashboardSchema` 默认空 pages。

```ts
const valid = createDashboardSchema({
  id: 'studio',
  name: 'Studio',
  themeId: 'flux-claude',
  pages: [
    {
      id: 'workspace',
      title: 'Workspace',
      widgets: [
        {
          id: 'widget-1',
          type: 'metric',
          version: 1,
          config: {},
          layout: { x: 0, y: 0, w: 4, h: 2 },
        },
      ],
    },
  ],
})

expect(validateDashboardSchema(valid).ok).toBe(true)
expect(parseDashboardSchema({ ...valid, schemaVersion: 2 })).toMatchObject({
  ok: false,
  issues: [{ code: 'unsupported-version' }],
})
```

- [x] **Step 2: 运行测试确认失败**

Run: `npm run test:unit -- src/dashboard-studio/schema/__tests__/dashboardSchema.spec.ts`
Expected: FAIL，模块不存在。

- [x] **Step 3: 实现类型和工厂**

`dashboardSchema.ts` 只包含接口、常量和纯函数工厂，不导入 Vue。

- [x] **Step 4: 实现校验**

`dashboardSchemaValidation.ts` 使用 `Record<string, unknown>` 守卫，收集全部 issue，不抛异常，不修改输入。布局必须是有限非负整数，`w` 和 `h` 必须大于 0；Widget 的 `version` 必须是正整数；ID 在页面内和跨页面全局唯一。

- [x] **Step 5: 实现迁移入口**

`dashboardSchemaMigration.ts` 先读取 `schemaVersion`：

- 等于 1 时执行校验。
- 大于 1 时返回 `unsupported-version`。
- 小于 1 时查找迁移表；当前迁移表为空，返回 `unsupported-version`。
- 类型错误返回 `invalid-version`。

- [x] **Step 6: 运行测试**

Run: `npm run test:unit -- src/dashboard-studio/schema/__tests__/dashboardSchema.spec.ts`
Expected: PASS。

### Task 4: Theme Registry

**Files:**

- Create: `src/dashboard-studio/theme/themeRegistry.ts`
- Test: `src/dashboard-studio/theme/__tests__/themeRegistry.spec.ts`

**Interfaces:**

```ts
export interface StudioThemeDefinition {
  id: string
  name: string
  version: number
  tokens: Readonly<Record<string, string>>
  chartSeries: readonly string[]
}

export interface StudioThemeResolution {
  theme: StudioThemeDefinition
  fallback: boolean
}

export class StudioThemeRegistry {
  register(theme: StudioThemeDefinition, options?: { replace?: boolean }): void
  unregister(id: string): boolean
  get(id: string): StudioThemeDefinition | undefined
  list(): readonly StudioThemeDefinition[]
  resolve(id: string): StudioThemeResolution
}

export const FLUX_STUDIO_THEME_ID = 'flux-claude'
export const studioThemeRegistry: StudioThemeRegistry
```

- [x] **Step 1: 写失败测试**

覆盖内置主题、未知主题回退、重复注册抛错、replace 覆盖、非法 token 抛错、`unregister`。

- [x] **Step 2: 实现内置主题**

内置主题 `FLUX Claude` 的 tokens 全部引用现有变量，例如：

```ts
tokens: {
  '--studio-canvas': 'var(--c-canvas)',
  '--studio-surface-card': 'var(--c-surface-card)',
  '--studio-surface': 'var(--c-surface)',
  '--studio-surface-dark': 'var(--c-dark)',
  '--studio-ink': 'var(--c-ink)',
  '--studio-ink-muted': 'var(--c-ink-3)',
  '--studio-line': 'var(--c-line)',
  '--studio-accent': 'var(--c-accent)',
  '--studio-accent-strong': 'var(--c-accent-deep)',
}
```

`chartSeries` 使用 accent 和中性墨色引用，不复制十六进制值。未知主题回退到内置主题并标记 `fallback: true`。

- [x] **Step 3: 运行测试**

Run: `npm run test:unit -- src/dashboard-studio/theme/__tests__/themeRegistry.spec.ts`
Expected: PASS。

### Task 5: Widget Registry 与异步加载边界

**Files:**

- Create: `src/dashboard-studio/widgets/widgetRegistry.ts`
- Create: `src/dashboard-studio/widgets/useWidgetComponent.ts`
- Create: `src/dashboard-studio/widgets/StudioWidgetHost.vue`
- Create: `src/data/dashboardStudio.ts`
- Test: `src/dashboard-studio/widgets/__tests__/widgetRegistry.spec.ts`
- Test: `src/dashboard-studio/widgets/__tests__/StudioWidgetHost.spec.ts`

**Interfaces:**

```ts
export interface WidgetDefaultLayout {
  w: number
  h: number
  minW?: number
  minH?: number
}

export interface WidgetDefinition {
  type: string
  version: number
  title: string
  loader: () => Promise<Component>
  defaultLayout: WidgetDefaultLayout
}

export class WidgetRegistry {
  register(definition: WidgetDefinition, options?: { replace?: boolean }): void
  unregister(type: string): boolean
  get(type: string): WidgetDefinition | undefined
  list(): readonly WidgetDefinition[]
}

export const studioWidgetRegistry: WidgetRegistry

export type WidgetComponentStatus = 'missing' | 'loading' | 'ready' | 'error'

export function useWidgetComponent(type: MaybeRefOrGetter<string>): {
  component: ShallowRef<Component | null>
  definition: ComputedRef<WidgetDefinition | undefined>
  status: Ref<WidgetComponentStatus>
  error: Ref<unknown>
  reload: () => Promise<void>
}
```

- [x] **Step 1: 写 registry 失败测试**

覆盖注册、查询、列表、重复 type、replace、非法 loader、非法默认布局、注销。

- [x] **Step 2: 写异步边界失败测试**

覆盖：加载中都为 `loading`；成功后为 `ready`；失败后为 `error` 且可 retry；type 改变时旧请求不能覆盖新请求；未注册 type 为 `missing`；scope dispose 后不再写状态。

- [x] **Step 3: 写 Host 组件失败测试**

使用假 Widget 验证加载文案、成功内容、失败文案与重试按钮、未注册提示。所有中文文案来自 `src/data/dashboardStudio.ts`。

- [x] **Step 4: 实现 registry 和 composable**

`useWidgetComponent` 使用递增 request id，`watch` 监听 type 并立即加载，`onScopeDispose` 使未完成请求失效。

- [x] **Step 5: 实现 Host**

Host 使用 `.panel`、tokens 和 scoped BEM。状态区域使用 `role="status"` 或 `role="alert"`。加载、错误、重试、未注册提示均来自 data 文件。组件不创建图表、不驻留全局资源。

- [x] **Step 6: 运行测试**

Run: `npm run test:unit -- src/dashboard-studio/widgets/__tests__/widgetRegistry.spec.ts src/dashboard-studio/widgets/__tests__/StudioWidgetHost.spec.ts`
Expected: PASS。

### Task 6: Dashboard Studio Store

**Files:**

- Create: `src/dashboard-studio/stores/dashboardStudio.ts`
- Modify: `src/main.ts`
- Test: `src/dashboard-studio/stores/__tests__/dashboardStudio.spec.ts`
- Modify: `vitest.config.ts`

**Interfaces:**

```ts
export const useDashboardStudioStore: ReturnType<typeof defineStore>

// state: schema, activePageId, schemaIssues
// getters: activePage, theme, themeFallback
// actions: loadSchema(input), selectPage(id), reset()
```

- [x] **Step 1: 写 store 失败测试**

使用 `setActivePinia(createPinia())`。覆盖默认 schema、默认页面、合法加载、非法加载保留 issues、未知主题 fallback、选择不存在的页面不改变状态、reset 恢复默认值。

- [x] **Step 2: 实现默认数据**

`src/data/dashboardStudio.ts` 提供默认仪表盘名称、默认页面标题、Widget Host 文案。默认 schema 为一张空页面，不注册任何生产 Widget。

- [x] **Step 3: 实现 store**

`loadSchema` 调用 `parseDashboardSchema`；失败时写入 issues 并返回 false；成功时更新 schema、清理 issues、修正 activePageId。未知主题由 Theme Registry 回退，不阻断 schema 加载。

- [x] **Step 4: 更新 coverage 范围**

`vitest.config.ts` 的 coverage include 增加 `src/dashboard-studio/**`，保持现有阈值。

- [x] **Step 5: 运行 store 测试与覆盖率**

Run: `npm run test:unit -- src/dashboard-studio/stores/__tests__/dashboardStudio.spec.ts && npm run coverage`
Expected: 测试通过，覆盖率不低于现有阈值。

### Task 7: 文档、验收与提交

**Files:**

- Create: `docs/dashboard-studio-foundation.md`
- Modify: `docs/dashboard-studio-audit.md` 的阶段状态说明

**Interfaces:**

- Consumes: Tasks 1-6 的 API
- Produces: 阶段 1 交付文档和验证证据

- [x] **Step 1: 写阶段交付文档**

包含：依赖清单、文件清单、核心接口、运行截图、功能验收、已知问题、下一步建议。截图沿用现有暖纸视觉基线，明确说明阶段 1 无新增页面。

- [x] **Step 2: 运行完整门禁**

```bash
npm run lint:check
npm run format:check
npm run type-check
npm run test:unit
npm run build
cmp public/flux/index.html dist/flux/index.html
git diff --exit-code -- public/flux/index.html
```

- [x] **Step 3: 浏览器验收**

启动开发服务器，检查 `#/`、`#/dashboard`、`#/color-lab/legacy`，确认六张胶囊、筛选、暂停、团队九卡、色彩总览、旧版 iframe 均正常，控制台无错误。

- [x] **Step 4: 提交阶段 1**

```bash
git add package.json package-lock.json AGENTS.md vitest.config.ts src/main.ts src/dashboard-studio src/data/dashboardStudio.ts docs/dashboard-studio-foundation.md docs/dashboard-studio-audit.md docs/superpowers/plans/2026-11-05-dashboard-studio-foundation.md
git commit -m "feat(studio): 建立 Dashboard Studio 基础能力中心"
```

## Self-Review

- 覆盖审计中的依赖、Pinia、主题、Widget、Schema、版本、异步和文档要求。
- 渲染库、业务页面、权限实现明确排除在阶段 1 外。
- 所有共享接口在后续任务的 Consumes/Produces 中使用同一命名。
- 未引入未批准的验证库，运行时校验由仓库内纯函数实现。
- 现有颜色实验室和团队演示不迁移、不修改。
