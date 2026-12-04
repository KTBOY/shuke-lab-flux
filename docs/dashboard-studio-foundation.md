# Dashboard Studio 阶段 1 交付报告

- 完成日期：2026-11-05
- 阶段：基础能力中心
- 状态：已实施，等待阶段验收
- 前置审计：`docs/dashboard-studio-audit.md`
- 执行计划：`docs/superpowers/plans/2026-11-05-dashboard-studio-foundation.md`

## 1. 交付范围

阶段 1 只建立可扩展基础设施，不新增业务页面、图表库、关系图、流程编辑器、网格编辑器或 3D 场景。

已交付：

- Pinia 状态管理接入。
- Dashboard Schema 类型、工厂、运行时校验和版本迁移入口。
- Theme Registry 和基于现有暖纸主题的内置主题。
- Widget Registry。
- Widget 异步加载、加载态、错误态、重试和类型切换竞态保护。
- Dashboard Studio Pinia store。
- 对应单元测试、覆盖率范围和文档。

## 2. 依赖清单

新增唯一运行时依赖：

| 依赖    | 版本    | 许可证 | 用途                      |
| ------- | ------- | ------ | ------------------------- |
| `pinia` | `3.0.4` | MIT    | Dashboard Studio 状态管理 |

Pinia 3.0.4 的传递依赖包含 `@vue/devtools-api@7.7.10` 及其工具链包。未安装 ECharts、vue-echarts、G6、Vue Flow、Grid Layout Plus、GSAP、Three.js 或 TresJS。

`AGENTS.md` 已登记精确锁版规则，并明确后续渲染库仍需逐阶段批准。

## 3. 文件清单

### 修改

- `AGENTS.md`
- `package.json`
- `package-lock.json`
- `src/main.ts`
- `vitest.config.ts`
- `docs/dashboard-studio-audit.md`

### 新增

- `src/data/dashboardStudio.ts`
- `src/dashboard-studio/__tests__/pinia.spec.ts`
- `src/dashboard-studio/schema/dashboardSchema.ts`
- `src/dashboard-studio/schema/dashboardSchemaValidation.ts`
- `src/dashboard-studio/schema/dashboardSchemaMigration.ts`
- `src/dashboard-studio/schema/__tests__/dashboardSchema.spec.ts`
- `src/dashboard-studio/theme/themeRegistry.ts`
- `src/dashboard-studio/theme/__tests__/themeRegistry.spec.ts`
- `src/dashboard-studio/widgets/widgetRegistry.ts`
- `src/dashboard-studio/widgets/useWidgetComponent.ts`
- `src/dashboard-studio/widgets/StudioWidgetHost.vue`
- `src/dashboard-studio/widgets/__tests__/widgetRegistry.spec.ts`
- `src/dashboard-studio/widgets/__tests__/useWidgetComponent.spec.ts`
- `src/dashboard-studio/widgets/__tests__/StudioWidgetHost.spec.ts`
- `src/dashboard-studio/stores/dashboardStudio.ts`
- `src/dashboard-studio/stores/__tests__/dashboardStudio.spec.ts`
- `docs/dashboard-studio-foundation.md`
- `docs/superpowers/plans/2026-11-05-dashboard-studio-foundation.md`

## 4. 核心接口

### Schema

```ts
const DASHBOARD_SCHEMA_VERSION = 1

createDashboardSchema(input): DashboardSchema
validateDashboardSchema(input: unknown): DashboardSchemaResult
parseDashboardSchema(input: unknown): DashboardSchemaResult
```

`DashboardSchema` 包含 `schemaVersion`、`id`、`name`、`themeId` 和 `pages`。Widget 实例包含 `id`、`type`、`version`、`config` 和 Grid 兼容的 `layout`。

校验覆盖：

- 根对象和必填字段。
- 页面 ID 唯一。
- Widget ID 跨页面唯一。
- 非负整数坐标。
- 正整数宽高和最小尺寸。
- 正整数 Widget 版本。
- 对象类型 config。

迁移器通过 `DashboardSchemaMigrator` 支持注册 `from -> to` 迁移。当前公开版本为 1，迁移表为空；测试用合成迁移验证了成功、失败和版本不递增分支。

### Theme Registry

```ts
interface StudioThemeDefinition {
  id: string
  name: string
  version: number
  tokens: Readonly<Record<string, string>>
  chartSeries: readonly string[]
}

class StudioThemeRegistry {
  register(theme, options?): void
  unregister(id): boolean
  get(id): StudioThemeDefinition | undefined
  list(): readonly StudioThemeDefinition[]
  resolve(id): { theme: StudioThemeDefinition; fallback: boolean }
}
```

内置主题 `flux-claude` 的所有 token 引用现有 `tokens.css` 变量，不复制十六进制颜色。未知主题回退到内置主题并暴露 `fallback: true`。

### Widget Registry

```ts
interface WidgetDefinition {
  type: string
  version: number
  title: string
  loader: () => Promise<Component>
  defaultLayout: { w: number; h: number; minW?: number; minH?: number }
}

class WidgetRegistry {
  register(definition, options?): void
  unregister(type): boolean
  get(type): WidgetDefinition | undefined
  list(): readonly WidgetDefinition[]
}
```

阶段 1 不注册生产 Widget，避免提前定义业务。

### 异步边界

```ts
useWidgetComponent(type, registry?): {
  component
  definition
  status: 'missing' | 'loading' | 'ready' | 'error'
  error
  reload
}
```

实现使用递增 request id 防止旧请求覆盖新类型，作用域销毁后不再写状态。

`StudioWidgetHost.vue` 提供真实加载、错误、重试和未注册状态，文案来自 `src/data/dashboardStudio.ts`。

### Store

```ts
useDashboardStudioStore(): {
  schema
  activePageId
  schemaIssues
  activePage
  theme
  themeFallback
  loadSchema(input): boolean
  selectPage(id): void
  reset(): void
}
```

Schema 只有在通过迁移和校验后才能写入 store。校验失败保留当前 schema 并暴露 issues。未知主题不阻断加载，由 Theme Registry 回退。

## 5. 运行与验收

### 自动检查

最近一次阶段验收结果：

- `lint:check`：通过
- `format:check`：通过
- `type-check`：通过
- `test:unit`：20 个文件、111 个测试通过
- `coverage`：语句 93%，分支 84.23%，函数 96.15%，行 94.43%，高于现有阈值
- `build`：通过
- `cmp public/flux/index.html dist/flux/index.html`：通过

### 浏览器验收

Chrome DevTools 实测：

- `#/dashboard`：默认展示团队演示，色彩总览入口已隐藏；团队九卡正常，控制台无错误或警告。
- `#/`：六张 canvas 常驻；筛选 AURORA 后可见卡片为 1，恢复 ALL 后为 6。
- `#/color-lab/legacy`：iframe 指向 `/flux/index.html`。
- 页面无横向溢出。
- Pinia 注入未改变现有视觉和交互。

阶段 1 基础层没有新增可见页面。颜色实验室视觉基线沿用 `.qoder/tmp/audit-color-lab.png`。Dashboard 随后按用户要求隐藏了色彩总览切换入口，当前默认只展示团队演示。

### 运行截图

阶段 1 的 Studio 基础层没有挂载路由，因此没有额外页面截图。色彩总览组件和测试保留，入口由 `DASHBOARD_VIEW_OPTIONS.hidden` 控制。

## 6. 已知问题

1. `StudioWidgetHost` 尚未挂载到任何页面，等待 Dashboard Studio 入口和业务 Widget 设计。
2. Theme Registry 已完成定义和回退，但还没有把主题 token 绑定到 Studio 根节点。
3. Schema 校验错误文案为开发者诊断文本，面向用户的映射尚未实现。
4. 当前 Schema 版本只有 v1，迁移机制已测试但尚无真实旧版本迁移链。
5. Pinia 3.0.4 采用嵌套 `@vue/devtools-api@7.7.10`，与 vue-router 的 `8.2.1` 并存，增加少量包体。
6. `npm audit` 报告 24 个现有工具链告警，其中 4 high、1 critical，未包含 Pinia 或其新增传递依赖。按依赖冻结规则未运行 `npm audit fix`，需单独开安全升级阶段处理。
7. 本机 `npm install` 出现 `abbrev` / `nopt` engine warning，构建与测试不受影响，CI 干净安装仍需复核。
8. 截断的“并且不要”约束、Studio 入口路由、后端权限契约和 3D 用途仍未确认。
9. 色彩总览入口当前通过 `DASHBOARD_VIEW_OPTIONS.hidden` 隐藏，页面组件未删除，恢复入口时需同时验证 Dashboard 测试和默认视图。

## 7. 后续开发建议

阶段 2 进入业务管理模块前，先确认：

- Studio 是扩展 `/dashboard`、新增 `/studio`，还是独立后台壳。
- 第一批业务模块范围，建议从 Theme Registry 可驱动的主题库管理开始。
- 后端权限接口是否存在；不存在时只能提供本地只读演示，不能伪造权限结论。
- 补全“并且不要”的具体约束。

阶段 2 不安装图表、关系图、流程或 3D 库。渲染能力继续留在阶段 3，按 ECharts、Grid Layout Plus、Vue Flow、G6 的顺序逐个批准和验收。
