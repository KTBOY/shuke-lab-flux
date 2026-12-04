# Dashboard Studio 工程审计报告

- 审计日期：2026-11-05
- 当前分支：`main`
- 最近提交：`6ddfb8d refactor(style): 外壳去氛围渐变，全站换 claude 表面阶梯`
- 审计范围：现有 Vue 3 工程、主题系统、组件边界、渲染能力、依赖策略、测试与构建门禁
- 结论：工程适合分阶段扩展，但不能直接开始 Dashboard Studio 业务开发。先补齐依赖授权、状态层、Schema 校验、注册中心和异步边界，再进入业务模块。

## 1. 工程基线

### 1.1 技术栈

| 项目                       | 当前版本        |
| -------------------------- | --------------- |
| Vue                        | 3.5.43          |
| Vue Router                 | 5.3.1           |
| TypeScript                 | 6.0.3           |
| Vite                       | 8.3.0           |
| Vitest                     | 5.0.1           |
| jsdom                      | 29.1.1          |
| Node                       | >=22.12.0       |
| sk-chart-duo               | 0.1.1，精确锁定 |
| @fontsource-variable/inter | 5.3.0           |

当前没有 Pinia、ECharts、vue-echarts、AntV G6、Vue Flow、Grid Layout Plus、GSAP、Three.js、TresJS，也没有运行时 Schema 校验库。

### 1.2 门禁与构建

`package.json:29-45` 提供 lint、format、type-check、test:unit、build、coverage 和截图脚本。CI 依次执行 lint、format、type-check、coverage、build 以及冻结文件 `cmp`，见 `.github/workflows/ci.yml`。

最近一次已验证结果：

- `lint:check`、`format:check`、`type-check`、`test:unit` 全绿。
- 单元测试 13 个文件、53 个用例通过。
- `build` 通过。
- `cmp public/flux/index.html dist/flux/index.html` 通过。
- 当前产物：入口 JS 128.84 kB，gzip 55.90 kB；Dashboard 异步 JS 56.41 kB，gzip 19.24 kB。

`vite.config.ts:7-21` 只有 Vue 插件、`@` 别名和相对 `base`，没有 `manualChunks`、vendor 分块或渲染库隔离策略。

### 1.3 路由与页面

`src/router/index.ts:17-47` 使用 hash history：

- `/`：`FluxStudioView`，首页同步加载。
- `/color-lab`：重定向 `/`。
- `/dashboard`：懒加载 `DashboardView`。
- `/color-lab/legacy`：懒加载 iframe 旧版页面。

`src/layouts/AppShell.vue` 常驻导航、路由出口和页脚。`DashboardView` 内部使用本地状态与 `KeepAlive` 切换“色彩总览”和“团队演示”，没有独立路由。

### 1.4 当前工作区

审计时工作区不是干净基线。上一轮 P0 已实现但尚未提交：

- 修改：`src/views/DashboardView.vue`
- 新增：`src/views/ColorOverviewView.vue`、`src/views/TeamDemoView.vue`
- 新增数据层：`src/data/fluxColorMetrics.ts`、`src/data/colorOverview.ts`
- 新增组件与测试目录：`src/components/color-overview/**`、`src/components/dashboard/__tests__/**`、`src/views/__tests__/**`

Dashboard Studio 动工前必须先决定如何提交这份基线，不能把 P0 和 Studio 基础层混在同一提交。

## 2. 现有主题与视觉资产

### 2.1 可复用令牌

`src/styles/tokens.css:2-52` 已有：

- 表面阶梯：`--c-canvas: #faf9f5`、`--c-surface-card: #efe9de`、`--c-surface: #ffffff`、`--c-dark: #181715`、`--c-dark-2: #252320`
- 强调色：`--c-accent: #f8d97c`、`--c-accent-deep: #f5cf5e`、`--c-accent-soft: #fbf2d8`
- 中性墨色四档：`--c-ink` 到 `--c-ink-4`
- 圆角：22px 面板、16px 卡片、胶囊
- 字号：display、KPI、metric、title、body、label、mini
- 阴影：面板与浮层两档
- 字体：Inter Variable 加中文回退

视觉语言明确为暖白画布、暖灰卡面、白色控件、深墨展示面和黄色强调。截图基线：

- `.qoder/tmp/audit-dashboard.png`
- `.qoder/tmp/audit-color-lab.png`

截图目录被忽略，仅作为本地审计材料，不进入提交。

### 2.2 主题层缺口

- 没有间距刻度，组件内大量 12px、14px、24px 魔法值。
- 没有层级 `z-index` 令牌。
- 没有控件 hover、disabled、selected 的统一语义色。
- 没有 focus ring 令牌。
- 没有图表分类色板，`src/data/crestioChartTheme.ts:44-76` 的所有系列默认取同一个 accent。
- 暗面只有 `--c-hairline-dark`、`--c-on-dark`、`--c-on-dark-soft`，没有完整的暗色 elevation。
- 没有报告状态色，现有状态多由文本和自定义底色表达。

### 2.3 样式边界

- `src/styles/base.css:56-114` 提供全局 `.panel`、`.panel__head`、`.panel__title`、`.icon-round`、`.sr-only`、`.tnum`。
- `src/styles/base.css:117-139` 提供 `rise-in` 和全局 reduced-motion 降级。
- 所有响应式布局依赖祖先 `.stage` 的容器查询，见 `src/layouts/AppShell.vue:49-57`；脱离 AppShell 的预览页或新壳层如果缺少 `container-name: stage`，断点会静默失效。
- 白色胶囊样式至少重复三处：`TeamDemoView.vue`、`ColorOverviewView.vue`、`FluxStudioView.vue`。
- 九卡没有统一 Widget 壳，只有部分卡片使用 `.panel__head`。
- 基础样式是全局的，Studio 不应直接覆盖 `.panel`、`.icon-round` 等已有多消费者类。

主题接入原则：

- 只扩令牌，不改旧令牌语义。
- 新增 `--space-*`、`--elevation-*`、`--z-*`、`--control-*`、`--focus-ring`、`--chart-series-*`。
- 主题通过 `data-theme` 或局部 CSS 变量作用域注入，禁止写回 `--c-accent` 污染焦点环与业务强调。
- 图表读取独立 `--chart-*`，不直接复用 UI accent。
- 主题注册表只管理可序列化 token 和元数据，不保存 Vue 组件实例。

## 3. 能力矩阵

| 能力             | 当前状态      | 证据                                              | 阶段前缺口                                     |
| ---------------- | ------------- | ------------------------------------------------- | ---------------------------------------------- |
| Theme Registry   | 无            | 只有 `tokens.css` 静态变量                        | 主题定义、版本、token schema、运行时应用与回退 |
| Widget Registry  | 无            | 卡片由模板静态引入                                | 类型键、组件加载器、默认尺寸、配置 schema      |
| Dashboard Schema | 无            | 页面结构硬编码在 Vue 模板                         | schemaVersion、页面/布局/Widget 配置、迁移器   |
| Schema 校验      | 无            | 数据为手写 TypeScript 常量                        | 运行时校验库与错误降级                         |
| 全局状态         | 部分          | 组件内 ref，`useOnboardingTasks.ts` 为模块级单例  | Pinia、编辑态、脏状态、撤销/重做边界           |
| 2D 图表          | 单一          | `WorkProgressCard.vue` 使用 sk-chart-duo          | ECharts 封装、生命周期、主题适配、异步加载     |
| 关系图           | 无            | 无 G6                                             | 实例生命周期、canvas 测试、交互规范            |
| 节点流程         | 无            | 无 Vue Flow                                       | 编辑模式、数据校验、撤销/重做                  |
| 网格编辑器       | 无            | 无 Grid Layout Plus                               | Schema 持久化、响应式布局、碰撞策略            |
| 3D               | 仅 WebGL 流体 | `useFluidField.ts` 为成熟参考                     | Three/TresJS 独立场景管理、上下文预算          |
| 动效             | CSS 为主      | `rise-in` 与局部过渡                              | GSAP 生命周期、reduced-motion 策略             |
| 异步状态         | 无            | 0 处 `defineAsyncComponent`、`Suspense`、错误边界 | loading、error、retry、chunk 隔离              |
| 权限             | 无后端        | 前端无鉴权接口                                    | 后端最终鉴权契约，不能伪造权限结论             |
| 渲染清理         | 良好          | RO、rAF、WebGL 均有收尾                           | 新库统一 dispose 协议与测试 stub               |

## 4. 依赖与规范冲突

`AGENTS.md:11` 明确禁止新增运行时依赖，`AGENTS.md:12` 只豁免精确锁定的 `sk-chart-duo@0.1.1`，并记录 GPL-3.0-only 与 package MIT 口径不一致的遗留问题。

用户当前规范要求引入 7 个新库，与现有规则直接冲突。进入任何安装动作前必须：

1. 由用户批准新的运行时依赖白名单和精确版本策略。
2. 更新 `AGENTS.md` 的依赖约束、测试约束和渲染库生命周期约束。
3. 核查每个库的 peerDependencies、ESM/exports、TypeScript 6 类型兼容和许可证。
4. 单独确认 GSAP 的使用条款，不能按普通 MIT 依赖处理。
5. 不引入新的 UI 组件库，继续基于现有 tokens 和自研控件建设。

七个库不允许一次安装。每个库必须单独提交、独立 chunk、独立生命周期测试和独立验收。

## 5. 风险清单

### 高优先级

1. **依赖政策冲突**：不更新 AGENTS，任何安装都违反现有硬性约束。
2. **基线不干净**：P0 改动尚未提交，Studio 基础层无法独立审计和回滚。
3. **Schema 无版本与校验**：直接做 Widget 和 Dashboard 编辑器会把未校验 JSON 写入组件，后续无法迁移。
4. **主题与 UI accent 混用**：图表色若继续读 `--c-accent`，主题切换会污染焦点、按钮和状态语义。
5. **渲染库生命周期失控**：ECharts、G6、Vue Flow、Three 都拥有独立 canvas、RO、事件和全局资源，当前没有统一 dispose 契约。
6. **无异步与错误边界**：渲染库直接进入 Dashboard chunk 会拉高首屏，加载失败也没有降级 UI。

### 中优先级

- `.stage` 容器查询耦合，新壳层容易丢断点。
- 全局基础类可被 Studio 样式意外覆盖。
- 九卡没有统一 Widget 壳，注册中心接入时需要防止改变旧卡行为。
- `KeepAlive` 会让图表和 3D 实例保持存活，必须区分 deactivated 和真实卸载。
- jsdom 只 stub 了 matchMedia 与 ResizeObserver，缺少 canvas、WebGL、DOMMatrix、IntersectionObserver。
- local `node_modules` 有 3 个 extraneous 包，CI 干净安装结果才是最终依据。
- 无后端权限接口，“后端鉴权为最终依据”目前只能定义适配器契约，不能伪造权限结论。

## 6. 阶段边界建议

### 阶段 1：基础能力中心

只做基础设施，不引入图表、关系图、流程、3D 和 GSAP：

- 批准并记录依赖白名单。
- 引入 Pinia，注册到 `main.ts`，将 `useOnboardingTasks` 的模块级单例迁为 store。
- 建立 Theme Registry、Widget Registry、Dashboard Schema 类型与运行时校验。
- 为 schema 增加版本号、迁移入口和未知 Widget/主题的回退。
- 建立异步组件加载、loading、error、retry 的统一边界。
- 扩展 tokens，不改动旧令牌语义。
- 补 stores 与 Studio 基础层测试，扩大 coverage include。

验收：

- 现有首页、`/dashboard` 双视图、旧版 iframe 完全不变。
- 六张 WebGL 胶囊仍常驻，筛选只切 `visible`。
- `cmp public/flux/index.html dist/flux/index.html` 通过。
- lint、format、type-check、test:unit、build 全绿。
- 无新增图表或 3D 依赖进入构建产物。

### 阶段 2：业务管理模块

基于阶段 1 的 Schema 和 store 建立真实业务模块。权限数据只接后端契约，没有后端时明确展示只读或本地演示状态，不生成伪造授权结论。

### 阶段 3：可视化组件中心

按 ECharts 加 vue-echarts、Grid Layout Plus、Vue Flow、AntV G6 的顺序逐个引入。每次只安装一个库，完成独立 chunk、主题适配、生命周期测试和清理验收后再进入下一个。

### 阶段 4：Dashboard 引擎

实现 Schema 驱动的编辑、预览、保存与迁移。撤销/重做和版本兼容在单独提交内完成。

### 阶段 5：3D 场景与动效

Three.js 或 TresJS 二选一，复用 `useFluidField` 的 visibility、reduced-motion、contextlost 和主动释放模式。GSAP 只在不替代 CSS 已足够表达的场景引入，并必须清理 ticker、tween 和事件。

### 阶段 6：测试与优化

补 canvas、WebGL、DOMMatrix、IntersectionObserver stub，补性能预算、包体分析、内存泄漏和浏览器验收。

## 7. 建议的核心契约

以下是基础能力中心需要设计确认的契约方向，不是最终实现：

```ts
interface ThemeDefinition {
  id: string
  version: number
  tokens: Record<string, string>
  chartPalette: readonly string[]
}

interface WidgetDefinition<TConfig> {
  type: string
  version: number
  component: () => Promise<unknown>
  configSchema: unknown
  defaultLayout: { w: number; h: number; minW?: number; minH?: number }
}

interface DashboardSchema {
  schemaVersion: number
  id: string
  name: string
  themeId: string
  pages: readonly DashboardPageSchema[]
}

interface DashboardPageSchema {
  id: string
  name: string
  widgets: readonly WidgetInstanceSchema[]
}

interface WidgetInstanceSchema {
  id: string
  type: string
  version: number
  layout: { x: number; y: number; w: number; h: number }
  config: unknown
}
```

设计阶段必须固定：

- Schema 校验失败的错误结构。
- 未知 Widget 类型的占位和诊断信息。
- 旧 schemaVersion 的迁移链。
- 主题 token 的白名单和 CSS 变量命名。
- Widget 组件加载失败的重试和错误边界。
- 每个渲染库实例的创建、更新、resize、deactivate、dispose 约定。

## 8. 已知问题与待决策

1. 用户上一句“基于现有的主题风格来实现，并且不要”被截断，最后的禁止项仍未提供。
2. 未确认 Dashboard Studio 的入口形式：扩展 `/dashboard`、新增 `/studio`，还是独立后台壳。该决定影响导航、权限和样式边界。
3. 未确认 Theme Registry 的用途：只注册视觉主题，还是同时管理 FLUX 色彩主题。两者不能直接混为一谈。
4. 未确认 3D 场景的业务用途和性能预算，当前不应提前引入 Three。
5. 未确认后端权限接口、Schema 持久化位置和多人协作要求。
6. 当前 P0 改动未提交，阶段 1 动工前必须先建立干净基线。该问题已在阶段 1 开始前解决。

## 9. 审计结论

现有工程的主题、组件命名、资源清理、测试和 CI 基础足够好，适合作为 Dashboard Studio 的底座。真正缺的是基础能力层，而不是页面数量。

在依赖白名单、工作区基线和第一阶段范围获批前，不安装依赖，不创建 Studio 业务组件，不修改现有颜色实验室和团队演示。

## 10. 阶段执行状态

2026-11-05：

- P0 色彩总览与团队演示已单独提交。
- 本审计报告已单独提交。
- 阶段 1 基础能力中心已实施，交付详情见 `docs/dashboard-studio-foundation.md`。
- 尚未进入业务管理、可视化组件中心、Dashboard 引擎、3D 场景与动效阶段。
- 截断的“并且不要”约束、Studio 入口路由和后端权限契约仍待确认。
