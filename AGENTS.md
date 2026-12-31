# AGENTS.md

面向 AI 编码代理与人工贡献者的**可执行**约定。与 README 的叙述冲突时以本文为准；改了约定就改这个文件。

## 硬性约束(违反即返工)

1. **`public/flux/index.html` 是冻结文件**:零依赖、不参与构建、必须逐字节不变。禁止对它跑格式化、禁止"顺手优化"、禁止把设计令牌或 Vue 代码塞进去。CI 用 `cmp public/flux/index.html dist/flux/index.html` 守这条线。
   - 要改材质/交互 → 改 Vue 版(`src/composables/useFluidField.ts`、`src/components/flux/`、`src/views/ConsoleToolsView.vue`),旧版另开一次提交并说明理由。
2. **主题数据存在两份**:`src/data/fluxThemes.ts` 是权威,旧页内联的 `CARDS` 是副本。新增或调整主题以 TS 为准,不要反过来。
3. **禁止历史重写与强推**:仓库公开且已有 fork,`git push --force` / `filter-repo` / 改已有提交一律不做。
4. **运行时依赖白名单**:没有 UI 组件库、没有图标库、没有原子 CSS 框架。除以下精确锁版条目外,新增运行时依赖必须先获用户逐阶段批准并在本文登记,提交说明写清理由:
   - `sk-chart-duo`(SVG 图表库,零传递依赖)。**必须精确锁版 `0.2.0`**,不许写成 `^0.2.0`、不许被 `npm audit fix` / 升级脚本顺手动。2026-12-03 经用户批准从 0.1.1 升级:0.2.0 修好了 dark 预设的条纹与文字对比度,并新增 `theme:'auto'` 跟随和 scoped `color-scheme` 声明;站点已有深浅两套主题,升级属依赖对齐,不改站点配色。0.2.0 的 license 是 GPL-3.0-only,2026-10-09 由作者本人确认接受(包与站点同属 ktboy,不存在被动传染),`docs/sk-chart-funnel-plan.md` §5 R1 的「D2 issue 落地前不升级」结论就此作废。**遗留**:`package.json` 仍写 `license: MIT`,而构建产物里已混入 GPL 代码,对外分发口径要不要一起改成 GPL-3.0-only 尚未决定。
   - `pinia`(MIT,状态管理)。**必须精确锁版 `3.0.4`**,2026-11-05 随 Dashboard Studio 阶段 1 获批、2026-12-04 在远端基线上重放,不许升级到 4.x 或改成 `^3.0.4`。
   - ECharts、vue-echarts、G6、Vue Flow、Grid Layout Plus、GSAP、Three.js、TresJS 尚未获批,不得提前安装;每个库进入对应阶段时单独锁版、单独验收。

## 代码约定

- 显式 `import`,Vue API 不靠自动导入;类型导入一律 `import type`。
- 组件用 `<script setup lang="ts">` + `defineOptions({ name })`;props 用 `interface` + `defineProps<T>()`,对象类型**不许**用 `type` 别名(ESLint 已开 `consistent-type-definitions`)。
- 样式一律 `<style scoped>` + BEM `block__elem--mod`;颜色/圆角/字号/阴影只取 `src/styles/tokens.css` 的变量,组件里不写魔法值。
- 文案与指标进 `src/data/*.ts`,模板里不出现中文句子字面量。
- 带资源的组件必须自己收尾:rAF 订阅、`matchMedia` 监听、WebGL 上下文、事件监听一律在 `onScopeDispose` 里摘掉。
- **六张 WebGL 胶囊必须常驻**:筛选只切 `visible` prop,不许用 `v-if` 增删卡片——那会销毁上下文并把流动进度清零。
- Dashboard Studio 配置必须先有类型、运行时校验和版本字段,通过 Schema 解析后才能进入 store 或渲染;主题只走 Theme Registry,Widget 只走 Widget Registry,业务组件不得直接实例化底层渲染库。

## 动效与可访问性

- 时长与缓动在组件根类声明 CSS 变量(`--ease` / `--dur-*`)再引用,不在各处散写 `cubic-bezier`。
- 状态切换优先"动画常驻 + `animation-play-state`"或"常驻元素 + 类开关",避免挂撤动画造成跳变。
- `prefers-reduced-motion` 已在 `src/styles/base.css` 全局降级(含 `transition-delay` 归零),**不要**在组件里再写一套媒体查询。
- 可交互元素要有可访问名:`aria-label` / `aria-pressed` / `aria-current`;会变的数字挂 `aria-live="polite"`。
- 外链一律 `target="_blank" rel="noopener noreferrer"`。
- **动效预算:同屏同时可见的「表演级」动效 ≤2**(2026-12-05 登记,现行清单见 `docs/visual-research-plan.md` 的 P5)。表演级 = 整屏编排的入场(错峰弹簧)、数字滚动、轨迹光点、液态/流动渲染;单元素一次性、≤400ms 的淡入/位移/填充,以及 hover、展开、面板开合算状态过渡,不占预算。
- **常驻循环动效默认必须暂停**:靠 `animation-play-state` 或 `visible` prop 按需激活,不许新增无条件 `infinite`。
- 新增表演级动效前先在 `docs/visual-research-plan.md` 的动效清单登记(页面 / 触发条件 / 降级方式);超预算先砍旧的,不叠新的。

## 命名与文件

- 组件文件 PascalCase(`FluxCapsule.vue`),路由视图以 `View` 结尾(`WorkbenchView.vue`),数据与工具模块 kebab-case(`fluxThemes.ts`)。
- **新增文件名一律 ASCII**:`assets/录屏_*.gif` 是历史遗留,别再制造需要转义的引用。
- 不写 `index.ts` 桶文件,不做无意义的目录嵌套。
- **视频分析图片**：分析项目相关视频时，截帧、拼图、对照截图等图片统一存放于当前项目根目录的 `.codex/video-analysis/`，作为本地分析产物。
- 对照视频或设计稿修改页面视觉与动效时，使用项目技能 [flux-visual-review](.agents/skills/flux-visual-review/SKILL.md)。

## 提交信息

Conventional Commits:`type(scope): 中文或英文主题`,类型小写、冒号后留空格、主题不超过 72 字。正文写"为什么",不复述 diff。

## 提交前必须全绿

```bash
npm run lint:check     # ESLint
npm run format:check   # Prettier
npm run type-check     # vue-tsc
npm run test:unit      # Vitest
npm run build          # 构建(含类型检查)
cmp public/flux/index.html dist/flux/index.html   # 冻结文件未被改动
```

`npm run build` 末尾已接包体预算断言(`scripts/check-bundle-budget.mjs`),超预算即构建失败;预算口径与实测值见脚本头部注释。改动视觉时另跑 `npm run baseline`(无头 Edge + CDP,零依赖,产物在 `.qoder/tmp/baseline/`,不入库):同一构建重复跑,`manifest.json` 里的 sha256 应逐项一致。

## 不要做

- 不要 `prettier --write .` 或 `eslint . --fix` 全仓库跑——`.prettierignore` 已挡掉冻结文件,但存量代码里存在与当前规则不一致的写法,全量修复会产出几百行无关 diff。只格式化你改动的文件。
- 不要提交 `.qoder/`、`dist/`、截图与临时浏览器 profile。
- 不要为"以后可能用到"抽抽象;三行重复优于过早封装。
- 不要在内容仪表盘的组件里改布局断点阈值,除非你确实测量过内容地板宽。

## 已知历史包袱(未处理,别当成规范)

- `assets/` 下约 24 MB 的 GIF/MP4 直接进库、无 Git LFS,且文件名非 ASCII。
- 旧版提交信息有无空格风格(`feat:增加图片`),commitlint 只约束新提交。

## FLUX 双模型协作

- 用户调用 `$flux-dev` 或明确要求 FLUX 多角色协作时，由主控按 [.agents/skills/flux-dev/SKILL.md](.agents/skills/flux-dev/SKILL.md) 选择阶段并派发。仅分析或规划时不实施。用户只调用通用 `$dual-dev` 时沿用通用流程并遵守本文件。
- 视觉参考沿用 flux-visual-review，交互动效用 flux-motion，WebGL 用 flux-graphics。单个文件同一时刻只有一名作者。具体模式、证据与检查见[协作指南](docs/agent-workflow/README.md)。
