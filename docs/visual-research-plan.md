# 视觉与交互升级研究计划

**Goal:** 用可核实的证据回答两个问题——X 上那些「Claude Code 生成的炫酷后台」到底是什么风格、Dribbble 有没有可参考的同类稿——再把结论收敛成这个 27 star 仓库能安全执行的分阶段计划。本文零代码改动；执行另开提交。

**背景:** 仓库 27 star / 2 fork / 0 issue。写这份计划时发现本地 `main` 与远端分叉（本地领先 6、落后 19，共同祖先 `6ddfb8d`），远端已经把权限星图、⌘K 命令面板、深色模式、用户管理、登录守卫、动效第一批、换肤导出与数据诚实性全部做完。因此本计划的事实基线是**远端 `main`（`504c246`）**，不是本地旧基线。

---

## 事实核对（已验证，不是推测）

| 事实                                                                   | 证据                                                                                                                                                                                                                                                                                                            | 对设计的影响                                                                                       |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 官方 Claude Dashboards 的产品截图全是浅色克制风                        | 三张官方 PNG 由本会话下载并逐张查看：暖奶油底 + 白卡 + 1px 描边 + 柔和阴影，无渐变背景、无玻璃拟态、无霓虹                                                                                                                                                                                                      | 「炫酷暗色玻璃拟态」不是官方风格                                                                   |
| 官方布局是卡片网格、无侧边导航                                         | bikeshare 版 3×2 指标砖 + 两张并排图表卡；Pie 版 3 等宽指标卡 + 通栏图表卡                                                                                                                                                                                                                                      | 排版可 bento 化，不需要侧边栏                                                                      |
| 官方核心交互是溯源与刷新态                                             | 截图里每张图带 `Updated now` 与手动刷新按钮；官方文档写明「Click any number to see the query behind it」                                                                                                                                                                                                        | 功能差异化应落在「数字可溯源」                                                                     |
| 官方产品里没有 3D / WebGL                                              | 三张官方截图零 3D                                                                                                                                                                                                                                                                                               | 3D 不是这条产品线的卖点                                                                            |
| 「让 Claude 把它做成 3D」只有二手转述                                  | laozhang 博客转述 Sean Strong 的 LinkedIn；原帖被 302 到登录墙，正文未取得                                                                                                                                                                                                                                      | 不作为决策依据                                                                                     |
| Claude Motion 产出可编辑动画代码，不是视频模型                         | 官方文章与 support 文档：「It doesn't use a video generation model」，可导出 MP4                                                                                                                                                                                                                                | 动效要可改参数，不是一次性渲染                                                                     |
| 社区炫技清单自己给了上限                                               | mndr.ai 15 个单 HTML 动画清单：「One or two per page… All fifteen on one page feels like a demo reel.」，且要求包 `prefers-reduced-motion`                                                                                                                                                                      | 动效必须预算化                                                                                     |
| 趋势复盘对 3D / 玻璃拟态 / 动态字体都是收敛或负面口径                  | dev.to《Web design trends 2026, six months later》：bento 成默认；玻璃拟态「survived but in a more restrained form」，实机掉 15–30% FPS；3D/WebGL「drain performance budgets」，单个 Spline hero 800kB–2MB JS；kinetic typography「almost never ships in production」（百分比均为该文自述，未独立核验）         | 性能预算是硬约束                                                                                   |
| Dribbble 自己的评审口径反对炫技                                        | Dribbble Select 2026 官方文案：奖励「strong visual hierarchy and clear data grouping」「controlled visual density」；暗色是语气手段（「a serious, research-driven tone」）；强调色要克制；明确表扬「rather than relying on typical crypto aesthetics」                                                          | Dribbble 的年度标准本身就在劝退辉光渐变风                                                          |
| 远端已实现权限星图 / ⌘K / 深色 / 用户管理 / 登录守卫 / 动效 / 换肤导出 | `src/components/permissions/PermissionStarMap.vue`、`src/components/command/CommandPalette.vue`、`src/composables/useColorMode.ts` + `tokens.css` 的 `:root[data-theme='dark']`、`src/components/users/*`、`src/views/LoginView.vue` + `useAuth.ts`、`src/composables/useCountUp.ts`、`src/data/themeBridge.ts` | 这些方向不需要再规划                                                                               |
| 远端数据层已经把口径收口                                               | `src/data/dashboard.ts`：「合计口径以柱顶标签显示值为准」「三个事实块的数值全部取自本页其它卡的同一份数据，不另立口径」；`SampleBadge.vue` 示例数据角标                                                                                                                                                         | 溯源 UI 的成本比预想低，数据层已就位                                                               |
| 远端**没有**任何溯源 UI                                                | 全仓 grep `provenance` / `溯源` / `数据来源` 只命中注释里的「口径」二字，没有可交互入口                                                                                                                                                                                                                         | 这是官方同款交互里唯一还缺的一块                                                                   |
| 远端**没有**声明 `color-scheme`                                        | `git grep color-scheme origin/main -- src index.html` 只命中 `matchMedia('(prefers-color-scheme: dark)')`                                                                                                                                                                                                       | 深色模式下 UA 控件（select、滚动条、日期）仍按浅色渲染；浅色下也仍会被浏览器自动反色压掉低对比纹理 |
| 远端依赖只有一项豁免                                                   | 远端 `AGENTS.md`：不新增运行时依赖、**没有 Pinia**、`sk-chart-duo` 必须精确锁 `0.1.1`                                                                                                                                                                                                                           | 本地保留的 pinia 与 0.2.0 升级必须重新登记白名单                                                   |
| 本地 6 个未推送提交与远端冲突                                          | `ef69145` 全局 `color-scheme: light` 与远端深色模式冲突；`3fe1872` 依赖 pinia 与远端 AGENTS 冲突；`8069a18` / `b34054d` 的色彩总览双视图在远端不存在                                                                                                                                                            | 已定案：封存到 `wip/local-studio`，只重放 pinia+Studio 与 sk-chart 0.2.0                           |
| Studio 基础层不依赖色彩总览                                            | `git grep colorOverview 3fe1872 -- src/dashboard-studio src/data/dashboardStudio.ts` = 0 命中                                                                                                                                                                                                                   | 可以独立重放                                                                                       |
| Dribbble 单图页与 `/tags/`、`/search/` 被 WAF 拦截                     | `curl` 直连 / 走 7897 代理 / 带浏览器 UA 三种方式均 `202` 空 body                                                                                                                                                                                                                                               | 参考素材只能人工浏览采集                                                                           |
| Dribbble `/shots?tags=` 端点可读且带 canonical 链接                    | 该端点返回完整 HTML 与 JSON-LD，下表链接均为 Dribbble 自己发布的 canonical 地址，不是拼出来的                                                                                                                                                                                                                   | 参考清单可核验                                                                                     |
| 无头 Edge 本机可用                                                     | `--headless=new --screenshot` 首次检查时文件尚未写出（异步），随后确认 `base-dashboard.png` 已生成                                                                                                                                                                                                              | 像素基线可脚本化，不需要人工截图                                                                   |

---

## 结论：X 上那种「炫酷后台」是什么风格

分三档回答：

1. **能核实的部分（官方产品）**：浅色、克制、卡片网格、无侧边导航、零 3D；卖点是溯源（点数字看查询、每图带刷新态）、直接编辑、版本回滚。
2. **无法核实的部分**：X 上的爆款帖本身。本次没有打开任何 X 链接，也没有任何已核实来源描述它们的视觉风格——「炫酷」的具体观感**目前无一手证据**，不能作为设计依据。
3. **二手趋势口径（自述、未独立核验）**：暗色仍是主流、bento 成默认、玻璃拟态收敛、expressive typography、3D 性价比低。

因此本计划把「特别的效果」落在**可验证的差异化**上：数字可溯源（官方同款交互，数据层已就位）、页面配色能力补齐（`color-scheme` 按主题声明）、动效预算化；暗色 / 3D / GSAP 一律默认不做。

## 风格维度对照

| 维度 | 一手证据（官方）                                                                                                                    | 二手趋势口径                                                                           | 远端现状                                                                                                         | 可借鉴度                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 动效 | Motion 产出可编辑动画代码；社区清单：数字滚动、bento 入场、视差、磁吸、光标聚光、液态 blob；上限「每页一到两个」                    | charts drawing themselves；「motion should guide attention, never slow down the page」 | `useCountUp` 数字滚动、`card-pop` 弹簧错峰、`star-pop`、`detail-in` 等 10 个 keyframes，全局 reduced-motion 降级 | 已有余量，只需预算化         |
| 功能 | dashboards / data stories / scrollyteller / narrated video；溯源（查询 + 刷新时间）；Claude Code artifacts 可筛选排序、版本历史回滚 | —                                                                                      | 星图、⌘K 问答、用户管理 CRUD、登录守卫、换肤导出、示例数据角标、空状态                                           | 高：只缺溯源                 |
| 交互 | 点数字看查询；点标题/说明/图表直接改；Refresh data 按间隔与访问模式                                                                 | —                                                                                      | 悬停与键盘导航、命令面板、筛选、流动开关                                                                         | 高                           |
| 排版 | 卡片网格、无侧边导航；3×2 指标砖 + 并排图表卡；3 等宽指标卡 + 通栏图表卡                                                            | bento 成默认；反潮流 anti-grid brutalism                                               | 面板/卡片圆角阶梯 + `.stage` 容器查询，宽屏四列                                                                  | 中：守住内容地板宽           |
| 色彩 | 暖奶油底 + 白卡 + 1px 描边 + 柔和阴影，强调色克制                                                                                   | 暗色主流；玻璃拟态收敛                                                                 | 暖白画布 / 暖灰卡 / 白色控件 / 深墨展示带 / 黄色强调 + 整套 `[data-theme='dark']` 暖灰暗色阶梯                   | 高：只缺 `color-scheme` 声明 |
| 3D   | 官方零 3D                                                                                                                           | 「make it 3D」二手；性能代价 800kB–2MB                                                 | 已有零依赖 WebGL 六胶囊（常驻、只切 `visible`）                                                                  | 已有资产，不引入 Three       |
| 字体 | 大号数字 + 句首大写标签；细体无衬线或压缩粗体展示字                                                                                 | kinetic typography 几乎不上生产                                                        | Inter Variable + CJK 回退，display/kpi/metric/title/body/label/mini 七档                                         | 中                           |

## Dribbble 结论

**可以参考，但只能当「词汇表」，不能当抄稿。** 四条理由：

1. Dribbble 展示的是静态效果图，不含交互态、异常态与性能成本；本仓库的可访问性与降级要求在效果图里不可见。
2. 单图页与 `/tags/`、`/search/` 被 WAF 拦截，无法自动核对大图与热度。
3. Dribbble 自己的年度评审口径（Select 2026）奖励层级与分组、克制密度、强调色配给，并明确反对「typical crypto aesthetics」——也就是说，平台上最出圈的那类辉光渐变稿，恰恰是它自己评审标准不鼓励的。
4. 官方风格与本仓库现有语言一致（浅色、克制、卡片网格），而 Dribbble 大量「炫酷」稿是暗色玻璃拟态，抄过来等于推翻现有设计语言。

参考清单（链接均为 Dribbble 发布的 canonical 地址；`verified` 表示调研子任务实际看过图，`page` 表示只核对了页面存在）：

| 稿件                                                                        | 链接                                                                                            | 可借鉴点                                               | 证据     |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------- |
| Tokenwise — AI Spend, Routing & Agent Telemetry（uixNinja）                 | https://dribbble.com/shots/27894525-Tokenwise-AI-Spend-Routing-Agent-Telemetry-Dashboard        | 浅色暖调 bento + 深色强调卡，最接近本仓库语言          | verified |
| Dashboard Design for a Shopify Intelligence Platform（Zajno）               | https://dribbble.com/shots/27460154-Dashboard-Design-for-a-Shopify-Intelligence-Platform        | 同一套设计的浅色与深色双版本，可看令牌如何成对翻转     | verified |
| UI Elements Bento for Business Finances App（SlabPixel）                    | https://dribbble.com/shots/27936326-UI-Elements-Bento-for-Business-Finances-App-Kova-i          | 最接近「炫酷」观感的一稿，用来确认它与本仓库语言的差距 | verified |
| Investment Analytics — Dark Dashboard UI（Outcrowd）                        | https://dribbble.com/shots/27937629-Investment-Analytics-Dark-Dashboard-UI                      | 日历热力图、多环弧形仪表、斜纹面积图                   | verified |
| Network Operations Center — 3D Incident Map（George Railean）               | https://dribbble.com/shots/27935029-Network-Operations-Center-3D-Incident-Map-RF-Visualization  | 3D 作为解释手段而非装饰的正面案例                      | verified |
| Liquid Glass Interaction — WebGL2 Optical Study（uixNinja）                 | https://dribbble.com/shots/27840651-Liquid-Glass-Interaction-Real-Time-WebGL2-Optical-Study     | 玻璃拟态的性能代价参照（实时 WebGL2）                  | verified |
| Interactive UI Bento — Micro-interactions & Cursor Choreography（uixNinja） | https://dribbble.com/shots/27878593-Interactive-UI-Bento-Micro-interactions-Cursor-Choreography | 动效优先的 bento，对照「每页一到两个」的上限           | page     |
| Smart Payment Platform — Bento Grid（Outcrowd）                             | https://dribbble.com/shots/26921891-Smart-Payment-Platform-Bento-Grid                           | 纯 bento 栅格                                          | page     |

可浏览端点（返回 200）：`https://dribbble.com/shots?tags=` + `dashboard`、`glassmorphism`、`bento`、`3d`、`dark`、`data-visualization`、`motion`、`ai`、`analytics`，可加 `&sort=popular&timeframe=year` 与 `&page=2`。年度精选只有四个机构类榜单：`https://dribbble.com/resources/agencies/ultimate-dribbble-select-best-shots`。

人工采集清单（每张记 5 项）：布局骨架 / 色彩与描边 / 动效暗示 / 可迁移点 / 不可迁移原因。

## 机制选型（一句话）

不引入新渲染库、不改冻结文件、不推翻现有设计语言：把「特别的效果」落在①数字可溯源（官方同款交互，数据层已就位）②页面 `color-scheme` 按主题声明（补齐深色下的 UA 控件与浅色下的反色防御）③动效预算化；暗色 / 3D / GSAP 默认不做。

---

## 分阶段任务

### P0：决策拍板（本文档，零代码）

产出：本文；决策点默认值即生效口径。

### P1：基线对齐后的遗留重放

目标：把用户决定保留的两项搬到远端基线上，并保持六门全绿。

- 重放 `pinia@3.0.4` + Dashboard Studio 基础层（`src/dashboard-studio/**`、`src/data/dashboardStudio.ts`、`src/main.ts` 注册、`vitest.config.ts` 覆盖率范围、`docs/dashboard-studio-*.md`）。
- 重放 `sk-chart-duo` 0.1.1 → 0.2.0（`package.json`、`package-lock.json`、AGENTS 白名单登记）。
- 不重放 `ef69145`（全局 `color-scheme: light`）与 `8069a18` / `b34054d`（色彩总览双视图）。
- AGENTS.md 的依赖条款从「不新增运行时依赖 / 没有 Pinia」改为白名单制，并登记 pinia 与 0.2.0 的锁版与理由。

验收：`npm ci` 后六门全绿（`lint:check`、`format:check`、`type-check`、`test:unit`、`build`、`cmp public/flux/index.html dist/flux/index.html`）；`wip/local-studio` 分支仍保留原 6 个提交；远端已实现的页面行为零变化（登录守卫、星图、⌘K、深色、换肤导出）。

### P2：页面 `color-scheme` 按主题声明

目标：深色模式下 UA 控件跟随变暗；浅色模式下继续挡住浏览器自动反色（保住斜纹等低对比纹理）。

改动面：`src/styles/tokens.css`（`:root` 与 `:root[data-theme='dark']` 各声明一次）、`src/composables/useColorMode.ts`（切换时同步根元素 `color-scheme`，或纯 CSS 声明即可覆盖）、必要时 `index.html` 的 `meta`。

验收：深色下 `getComputedStyle(document.documentElement).colorScheme` 为 `dark`、浅色下为 `light`；单测断言两套取值；深色下 select 下拉与滚动条不再浅色渲染（人工或截图确认）。

### P3：数字可溯源（首切片：工时卡）

目标：让「这个数怎么来的」可以点开看，且不伪造实时性。

改动面：`src/data/dashboard.ts`（新增溯源文案与输入项）、新增 `src/components/dashboard/MetricProvenance.vue`、`WorkProgressCard.vue` / `ProgressInsightPanel.vue` 接线、对应单测。

内容：日均 / 本周合计 / 环比 / 峰值四个数字各挂一个「口径」触发器，展开后显示口径说明、输入项（五个工作日工时）、计算式、数据状态（本地演示数据 · 无后端 · 不随时间刷新）。

验收：

- 四个数字都能展开口径，且口径里的合计 / 日均 / 环比与 `PROGRESS_*` 现算结果一致（单测断言，不写死）。
- 不出现任何「最近刷新于 HH:MM」之类伪造实时字段。
- 触发器有可访问名（`aria-label` / `aria-expanded` / `aria-controls`），键盘可达。
- 文案全部在 `src/data/*.ts`，模板无中文句子字面量。
- 六门全绿 + `cmp` 通过。

### P4：溯源覆盖其余数字

目标：把 P3 的触发器推广到 KPI、概览进度条、入职进度等数字。

验收：每张卡的数字要么有口径，要么在数据层显式标注「装饰性数值，无口径」；单测覆盖。

交付范围：

- 数据层：`PROVENANCE_GROUPS` 五组（入职任务 / 计时 / 洞察 / 薪酬 / 工时进度）+ 编译期守卫——屏上每个数字的数据接口都带必填 `origin`，新增数字忘了标注就是类型错误。
- 接线：入职进度卡 2、入职任务清单 2、洞察卡 3、手风琴薪酬行 3、工时计时卡 2，页面上共 16 个触发器（P4b 新增 12 个）。
- 装饰性数值只在数据层标 `decorative` + 理由，屏上不挂触发器。

### P5：动效预算与登记

目标：把「每页表演级动效 ≤2」写成可执行约束，并登记远端已有动效清单。

改动面：`AGENTS.md` 追加动效预算条款；本文档登记现有动效清单。

验收：不新增动效组件；与 `docs/superpowers/plans/2026-11-18-studio-workbench-motion.md`（另一会话的未跟踪计划）无重复文件。

现行清单（2026-12-05 实测，来源 `grep '@keyframes|animation:|infinite|requestAnimationFrame' src`）：

| 页面                   | 表演级（占预算）                                                                   | 状态过渡 / 入场（不占）                                                        | 常驻循环                                                          |
| ---------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `/` FLUX 实验室        | WebGL 六胶囊流动（`useFluidField`，rAF 只在有可见帧时跑）                          | `rise-in` 外壳与标题入场                                                       | 六胶囊常驻，筛选只切 `visible`                                    |
| `/dashboard`           | `card-pop` 整屏错峰弹簧入场、`useCountUp` 数字滚动 ×7                              | `rise-in`、`wipe-in` 进度条擦入 0.6s、`fade-in` 日程 0.22 / 0.3s、口径面板开合 | 计时环 `ticks-spin` + `ring-breathe`，默认 `paused`，开始计时才跑 |
| `/permissions`         | 中心球、三色轨道与分支共用入场编排，选择用户或重播时从角色依次点亮菜单路径         | 悬停或键盘聚焦联动路径和详情，减弱动效直接显示终态和静态授权链                 | 无                                                                |
| `/menus`               | 菜单拓扑进入或选择分组时展开一条分支，复用星图节点编排                             | 切组取消旧分支，减弱动效直接落位                                               | 无                                                                |
| `/users`               | 无                                                                                 | `user-dialog-fade` / `user-dialog-in` 对话框开合、`rise-in`                    | 无                                                                |
| `/login`               | 提交按钮收圆 → 节点连线 → 对勾（一套编排记 1 项）                                  | `rise-in`、左栏状态卡、验证码换新、错误提示                                    | 刻度时钟读设备时间（JS 每秒一格，页面隐藏即停）                   |
| `/dashboard/workbench` | 六卡错峰归位 + 主数字滚动（入场，2 项）；主数字滚动 + 折线 morph（周期切换，2 项） | 成功率表盘 320ms 一次性填充、明细抽屉开合、刷新按钮文案切换                    | 无                                                                |
| 404                    | 无                                                                                 | `rise-in`                                                                      | 无                                                                |

预算核对：`/dashboard` 默认 2 项（`card-pop` + 数字滚动），正好卡在上限；计时环按「读数语义反馈 + 默认暂停」登记为常驻循环、不占预算，这是分类默认值，见 D11。

登录日志 `/login-logs`（2026-12-11）：首次展示热力图、从趋势切回热力图时，按小时从左至右、日期从上至下错峰填色，失败格叠静态斜纹，计作 1 项表演级动效。热力与折线切换互斥，周期切换保持热力格，减少动效时全局规则清零时长和延迟。

部门管理 `/departments`（2026-12-11）：选中有上级的部门时，根至当前部门的路径顺序描线并播放一次光点，改选立即移除旧轨迹，计作 1 项。选中根或开启减少动效时直接显示静态路径和成员，移动端有同等的部门选择入口。操作日志 `/operation-logs` 的详情进退为单次面板过渡，减弱动效时直接开合。

现有动画细化（2026-12-11）：登录左栏刻度表只随设备时间更新；提交阶段的按钮光晕、轨迹扫过、对勾描画和停留继续计作同一场演出。工作台以回弹关键帧替换普通淡入，数字滚动保持第二项。权限星图的连线、展开叶子和入场共用原节点编排，追溯光点保持第二项。减少动效时这些状态直接落位。

工作台手绘插画在卡片入场后依次播放一次蒸汽、眨眼和飞行。切换统计周期会结束自动播放，窄屏跳过隐藏的欢迎插画，减少动态效果时直接呈现静态画面。

录屏对照补齐（2026-12-11）：登录连接阶段由左栏扫过轨迹，确认时左栏顶点汇成对勾，和按钮的成功状态同步。星图概览展示中心轨道和关系节点，选中角色时连线先长出，菜单叶子错峰弹开，详情栏同期滑入。快切只展开当前分支，手动追溯可由用户入口触发。减少动效时由全局规则把分支和详情直接落位，追溯显示静态授权路径。

工作台（2026-12-11 随 `docs/superpowers/plans/2026-12-10-login-workbench.md` 第一阶段追加登记）：入场与周期切换是两套互斥的编排——入场途中切周期时卡片先直接落终态、再播周期动效，所以任一时刻同屏仍是 2 项；登录页的按钮收圆、节点连线与对勾是同一段提交反馈，只记 1 项；本阶段不做热力图，成功率表盘按「单元素一次性 ≤400ms 填充」记为状态过渡、不占预算。

降级方式（清单内各项共用同一条，故不逐项登记）：CSS 动效由 `src/styles/base.css` 末尾的 `prefers-reduced-motion` 全局块把 duration / delay 归零、iteration-count 置 1；三处 JS 动效各自显式降级——`useCountUp` 直接 `settle()` 写终值、`PermissionStarMap` 不逐段播放而把整条链路一次点亮落位、`useFluidField` 用 `motionAllowed` 停掉 rAF（`useFluidField.spec.ts` 有 `reducedMotion` 用例）。第一阶段新增的三处同样显式降级：`RollingNumber` 减动效下不拆两帧、数字直接落终值（位间滚动是 CSS transition，由全局块归零），`PulseLineChart` 的 `morphTo` 命中 `isReducedMotion()` 就一步到位，`LoginView` 跳过收圆与连线直接进确认态。

边界：另一会话的 `2026-11-18-studio-workbench-motion.md` 会在 `#/dashboard` 下新增独立视图「Studio 工作台」，自带里程表数字、弹射入场、曲线 morph、刻度环扫入、热力图波浪。按「同屏同时可见」计，切到该视图时仪表盘视图已隐藏，两者不叠加；该计划交付后需在本文档补登记，本阶段不动它的文件。

字典与参数（2026-12-12）：字典卡片在多列下按展开前后矩形做一次重排，快切取消上次位移，单列和减弱动效直接落位。参数操作栏浮出与全局深浅外观渐变均为不超过 400ms 的状态过渡。切换主题保持原页面和编辑焦点，减弱动效时立即切换。

### P6：暗色 / 3D / GSAP（默认不做，需 D5–D7 放行）

若放行：暗色已存在，无需再做；3D 与 GSAP 各自单开计划、单独锁版、单独验收。

结论（2026-12-05）：按 D5–D7 默认值执行——不引入 Three.js / TresJS / GSAP，动效上限按 P5 登记；本阶段零代码改动。要放行得另开计划、单独锁版、单独验收。

### P7：验证能力

目标：让「改完能证明没坏」成立。

内容：把无头 Edge 截图固化成基线脚本（已验证本机可用）；补一条包体预算断言，防止 3D / 玻璃拟态类改动悄悄抬包体。

验收：基线截图可复现；包体预算断言进单测或构建脚本。

交付（2026-12-05）：

- `scripts/baseline.mjs`：无头 Edge + CDP（Node 内置 `fetch` / `WebSocket`，零依赖）跑 8 个镜头，PNG 与 `manifest.json`（含 sha256）写到 `.qoder/tmp/baseline/`，该目录已 gitignore。可复现口径：模拟 `prefers-reduced-motion`，让入场动画与数字滚动直接落终态、FLUX 胶囊走 `renderStill()` 静态帧；用 `Page.addScriptToEvaluateOnNewDocument` 逐镜头播种或清掉 `crestio-auth-user` / `crestio-color-mode` / `crestio-theme`；等网络静默 300ms 且 `document.fonts` 就绪后再整页截图。
- `scripts/check-bundle-budget.mjs`：量 `dist` 下 JS / CSS 的 gzip（level 9），三项预算为 JS 总计 120 KiB、最大单 chunk 85 KiB、CSS 总计 22 KiB（2026-12-05 实测值上浮约 20%）。已接在 `npm run build` 末尾，超预算即构建失败；另有 `npm run budget:check` 可单独跑。

证据：

- 复现性：连续两次 `npm run baseline`（第二次 `OUT_DIR=.qoder/tmp/baseline-2`），8 个镜头 sha256 逐项一致，`webgl=true`、页面异常 0。
- 预算：实测 JS 99.5 / 120 KiB、最大 chunk 69.9 / 85 KiB、CSS 18.2 / 22 KiB；往 `dist/assets` 塞一个 200 KiB 探针文件后脚本报「超出包体预算」并以 1 退出，删掉后恢复 0。

---

## 决策点（默认值即生效口径）

| 编号 | 决策                               | 默认                                                | 理由                                                                                                                   |
| ---- | ---------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| D1   | 基线对齐方式                       | 封存到 `wip/local-studio` 后切到远端                | 已定案（2026-12-04 用户选择）                                                                                          |
| D2   | 是否保留 pinia + Studio 基础层     | 保留，并在 AGENTS 登记白名单                        | 已定案（2026-12-04 用户选择）                                                                                          |
| D3   | 是否保留 sk-chart-duo 0.2.0 升级   | 保留                                                | 已定案；0.2.0 修好 dark 预设条纹与文字对比度并新增 `theme:'auto'` 与 scoped `color-scheme`，对已有深色模式的远端更合用 |
| D4   | 是否重放全局 `color-scheme: light` | 不重放，改为 P2 的按主题声明                        | 全局 light 会破坏深色模式                                                                                              |
| D5   | 是否引入 Three.js / TresJS         | 不引入                                              | 已有零依赖 WebGL 六胶囊，官方风格里也没有 3D                                                                           |
| D6   | 是否引入 GSAP                      | 不引入                                              | CSS + 组件根 `--ease` / `--dur-*` 已够                                                                                 |
| D7   | 每页「表演级」动效上限             | ≤2                                                  | 社区清单自己的上限；其余只做状态过渡                                                                                   |
| D8   | Dribbble 参考采集方式              | 人工浏览 + 5 项清单                                 | 单图页与标签页被 WAF 拦截                                                                                              |
| D9   | 动效轨道归属                       | 留给 `2026-11-18-studio-workbench-motion.md` 的会话 | 避免两会话写同一批文件                                                                                                 |
| D10  | 是否恢复色彩总览入口               | 不恢复                                              | 远端没有该视图；`b34054d` 是用户决定                                                                                   |
| D11  | 计时环是否占表演级预算             | 不占，登记为「读数语义反馈 + 默认暂停」             | 它只在计时运行时出现，刻度转动是表盘读数的一部分；算进预算就得砍掉 `card-pop` 或数字滚动之一                           |

---

## 风险与回退

| 风险                                  | 等级 | 缓解 / 回退                                                                                                                                                                    |
| ------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 重放 Studio 基础层与远端结构冲突      | 中   | 逐文件重放而非整提交 cherry-pick；冲突文件（`AGENTS.md`、`package.json`、`package-lock.json`、`src/main.ts`、`vitest.config.ts`）手工合并；`wip/local-studio` 保留原提交可回退 |
| pinia 与远端 AGENTS「没有 Pinia」冲突 | 中   | 已定案保留；AGENTS 改为白名单制并写明理由与锁版                                                                                                                                |
| 0.2.0 升级影响远端图表皮肤            | 中   | 远端用 `crestioChartTheme` + `themeBridge`；升级后重跑门禁并核对图表 DOM（条纹、折痕、`color-scheme`）                                                                         |
| 溯源 UI 破坏卡片密度与克制感          | 中   | 首切片只做工时卡；触发器是 10px 虚下划线文字按钮，不占卡片高度（实测卡片高 258.0、底边 933.6，与 PR #9 调过的 934 一致）；不达标就只保留数据层不接线                           |
| 口径文案与实际计算漂移                | 高   | 单测断言口径里的数字由数据源现算，不写死                                                                                                                                       |
| 与另一会话的动效计划撞车              | 高   | D9 默认不接手；不动 `src/components/studio/**` 与 `base.css` keyframes                                                                                                         |
| 像素回归缺失                          | 中   | 无头 Edge 已验证可用，基线脚本进 P7；不拿代码审查冒充视觉验收                                                                                                                  |

---

## 当前状态

状态取值（不混用）：`待开始` / `进行中` / `已交付（本地）` / `已通过（带证据）` / `阻塞`

| 阶段                         | 状态             | 备注                                                                                                    |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------- |
| P0 决策拍板                  | 已交付（本地）   | 本文                                                                                                    |
| P1 遗留重放                  | 已交付（本地）   | 基线 `504c246`；五门绿，`format:check` 见偏差                                                           |
| P2 `color-scheme` 按主题声明 | 已通过（带证据） | 单测 2 例 + 浏览器实测根元素与原生 `select` 的 used 值                                                  |
| P3 数字可溯源（首切片）      | 已通过（带证据） | 单测 11 例（数据 5 + 组件 6）+ 无头 Edge 实测浅/深/窄三档                                               |
| P4 溯源覆盖其余数字          | 已通过（带证据） | 单测 23 例（origin 8 + 组件 9 + 接线 6）+ 三档浏览器实测：16 个触发器、零几何变化                       |
| P5 动效预算与登记            | 已通过（带证据） | 清单 5 页逐页核对（`/dashboard` 表演级 2 项正好卡上限）；零组件改动，未新建文件，未碰另一会话的动效计划 |
| P6 暗色 / 3D / GSAP          | 已交付（本地）   | 按 D5–D7 默认不引入，零代码改动；放行需另开计划                                                         |
| P7 验证能力                  | 已通过（带证据） | 基线 8 镜头两次跑 sha256 逐项一致；包体预算断言已接进 `npm run build`，越线探针实测以 1 退出            |
| Dribbble 人工采集            | 阻塞             | 单图页与标签页被 WAF 拦截，需人工浏览                                                                   |

## 偏差与取证口径

- X 爆款帖的视觉风格**未核实**：本次没有打开任何 X 链接，也没有任何已核实来源描述其风格。
- Sean Strong 的 LinkedIn 原帖被登录墙挡住，「make it 3D」只有二手转述。
- 趋势百分比（82% 暗色、15–30% FPS、800kB–2MB、+23% 滚动深度）均为二手文章自述，未独立核验。
- Dribbble 单图页与 `/tags/`、`/search/` 三种请求方式（直连 / 7897 代理 / 浏览器 UA）均 202 空 body；`/shots?tags=` 可读，参考清单的链接取自其 JSON-LD 的 canonical 地址。
- Dribbble 稿件的点赞数与描述未核实，无法确认热度排序。
- 无头 Edge 首次判定「不可用」是误判（截图文件异步写出，检查过早），已更正为可用。
- 官方截图由调研子任务下载、本会话逐张查看（存于仓库外 `C:/Users/zhou/.qoder/bin/git/flux-research/`），非转述。
- P1 提交前 `npm run format:check` 为红，唯一原因是另一会话尚未跟踪的 `docs/superpowers/plans/2026-11-18-studio-workbench-motion.md`；按并行会话纪律不改动该文件，本次改动的文件已用限定路径的 `npx prettier --check` 单独核过为干净。
- P2 的 UA 控件只做到「原生 `<select>`（`appearance: auto`）的 used `color-scheme` 随主题取 dark / light」这一层证据；经典滚动条与下拉弹层没截到图：无头 Edge 用叠加式滚动条、内置浏览器无可见视口、弹层由系统渲染。
- 浏览器里读 DOM 状态要在导航真正完成后读：`reload()` / `goto()` 返回早于入口脚本执行，此时读到的是未挂载状态（曾把「`data-theme` 为 null」误判成启动没恢复深色）。
- P3 的浏览器证据来自「同源 iframe 探针页 + 无头 Edge 截图」：探针页把仪表盘装进 iframe，量完几何再点第一个触发器，把读数写进页面文本后截图。三档实测（1440 浅 / 1440 深 / 900 浅）：卡片 `top=675.6 h=258.0 bottom=933.6`（窄宽下 `h=258.0` 不变）、`cardOverflowX` 与 `metricsRow` 的 `scrollWidth === clientWidth`（无横向溢出）、四个触发器都是 `BUTTON` 且 `aria-label` / `aria-expanded` / `aria-controls` 齐全、`aria-controls` 各自指向独立面板、面板 300×344.6 居中（1440 下 `x=570.0 y=377.7`）、展开后焦点落在面板、深色面板底色取 `rgb(44,41,36)`（即 `--c-surface` 暗色值）。
- P3 的「面板外按下关闭」与「Escape 关闭并归还焦点」只在 jsdom 里断言：无头 Edge 无法点击，内置浏览器没有可见视口；真实浏览器这一层未取证。
- P3 顺手补了 `ProgressInsightPanel.vue` 缺失的 `AppIcon` 显式 import——该文件自远端 `d425073` 起就在模板里用 `<AppIcon>` 却没导入，环比箭头从未渲染；修后实测 `unresolvedAppIcon=0`、`deltaSvg=1`。
- 900px 宽下顶部四条进度条的标签互相压字（存量问题，与 P3 无关）；按 AGENTS「不测量过就不改断点阈值」，只登记不动手。
- 无头 Edge 必须带独立 `--user-data-dir`：本机默认 profile 被占用时进程静默退出、不写截图也不报错（本次排查到 20 个 `msedge.exe` 常驻后才定位）。
- P4 的浏览器证据用「同源 iframe 探针页」量几何，探针里读 DOM 必须每次重新取 `frame.contentDocument`：攥着导航前那份 `about:blank` 会一直判 timeout（本次踩过）。
- 内置浏览器在后台标签页会冻结 CSS 动画：`getBoundingClientRect()` 量到的是 `card-pop` 的 `from` 态（`scale(0.97)` + `translateY(14px)`），实测工时卡宽 1346.4 正好是 1388 × 0.97。量几何前必须在 iframe 里注入 `animation: none !important; transition: none !important`，否则量出来的「回归」是假的。
- 无头 Edge 的 stdout 重定向是死的（`--dump-dom` 与 `console.log` 都写不出文件），精确读数只能靠内置浏览器 `evaluateScript` 取探针文本；截图 OCR 只能当补充。
- 探针加长后 `--virtual-time-budget=40000` 不再够用：进程正常退出却不写截图，提到 120000 才有输出。
- P4b 在 900px 下实测出洞察卡横向溢出 19px（三个触发器被卡片的 `overflow: hidden` 裁掉，隐藏触发器后归零）。改为触发器固定排在标签下方一行（`.fact__label` 改 flex column）：1440 下三个大数字仍在同一基线、卡片高 164.0 不变，900 下 165.9 不变、三档 `ovX=0`。改「放不下才换行」会只让第三格换行、把 `54%` 顶高一截，已实测否决。
- 装饰性数值（KPI 三读数、顶部四条进度条、档案里没有明细可核对的行）按验收只在数据层标注 `decorative` + 理由，屏上不渲染触发器——屏上挂一个点开只有「这是演示数值」的面板反而更像口径。
- 工作进度卡的柱顶标签本身就是口径面板的输入项，不再另挂触发器；`dupPanelIds=0` 实测确认没有两个触发器指向同一面板。
- P7 的基线脚本没有沿用 `scripts/screenshot.sh` 的 `--screenshot` 命令行方式：msedge 写不了被重定向的 stdout，且命令行截图既不能播种 localStorage（管理区三页会被守卫弹回登录页），也不能模拟 reduced-motion（截到的是入场动画中间态）；改用 CDP 直连后三件事都能做，仍然零依赖。
- 旧版单文件页 `public/flux/index.html` 不进基线：它无条件跑 `requestAnimationFrame` 且 `flowTime = Math.random() * 100`，每次相位都不同；文件冻结不能改，只能排除，Vue 版首页照常入基线。
- 整页截图用 `Page.getLayoutMetrics` 的 `cssContentSize` 加 `captureBeyondViewport`；`useFluidField` 没有 resize 监听，只在 `frame()` / `renderStill()` 里 `syncSize()`，尺寸不变就不会重设 drawingBuffer，所以整页截图不会把六张胶囊清空（实测首页六张都在）。
- 包体预算上浮约 20% 是判断值不是测量结论：能挡住整库级引入（JS 余量约 20 KiB，一次加几十 KiB 就撞线），挡不住每次几百字节的缓慢上涨。

## 复现命令

```bash
# 仓库与依赖事实
git fetch origin && git log --oneline origin/main -3
git grep -n "color-scheme" origin/main -- src index.html
git grep -n -i "provenance\|溯源\|数据来源" origin/main -- src

# Dribbble 反爬与可读端点
curl -s -o /dev/null -w "%{http_code} %{size_download}\n" --noproxy '*' https://dribbble.com/tags/dashboard
curl -s -o /dev/null -w "%{http_code}\n" --noproxy '*' "https://dribbble.com/shots?tags=dashboard"

# 基线截图（P7 起固化：自起 vite preview + 无头 Edge + CDP；同一构建重复跑，manifest 里的 sha256 应逐项一致）
npm run baseline
OUT_DIR=.qoder/tmp/baseline-2 npm run baseline

# 包体预算（npm run build 末尾已自动跑，这里是单独复跑）
npm run budget:check
```
