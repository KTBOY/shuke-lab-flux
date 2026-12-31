<h1 align="center">FLUX 工作台</h1>

<p align="center">
  <strong>今天几点最忙？团队里谁能导出数据？</strong><br />
  用交互图表看趋势，用权限星图查授权。<br />
  Vue 3 · TypeScript · 开源管理工作台
</p>

<p align="center">
  <a href="https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench" target="_blank" rel="noopener noreferrer"><strong>在线体验工作台 ↗</strong></a>
  ·
  <a href="https://ktboy.github.io/shuke-lab-flux/#/permissions" target="_blank" rel="noopener noreferrer">权限星图</a>
  ·
  <a href="#快速开始">快速开始</a>
</p>

[![FLUX 工作台实录，登录后查看运营卡片与折纸柱状图，展开授权路径，切换深色模式](assets/flux-tour.webp)](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)

首次打开时，点 **「一键体验」** 就能进入演示。所有数据都来自本地样例，登录后会自动回到你打开的页面。请勿输入真实密码。

## 01　工作台

**先看今天，再拉远到一周。** 登录按钮收成对勾，工作台卡片依次弹入。在「登录脉搏」里从「24 小时」切到「7 天」，总数和曲线一起更新。沿曲线移动指针，或用左右方向键逐个查看读数。

[![登录动效与工作台卡片入场，切换七天趋势并开启深色模式](assets/flux-workbench.webp)](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)

[进入工作台 →](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)

## 02　交互图表

**哪一天的操作最集中？** 向下滚动到「近 7 天操作量」，把指针移过折纸柱状图。每根柱子展开时都会标出当天成功和失败的次数。上方的仪表盘单独显示近 24 小时的操作成功率。

[![光标在七根折纸柱之间移动，逐日显示操作总量和成功、失败明细](assets/flux-analytics.webp)](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)

[查看操作日志 →](https://ktboy.github.io/shuke-lab-flux/#/operation-logs)

## 03　权限星图

**陈嘉禾为什么能导出数据？** 展开「用户」分支，选择陈嘉禾。沿着光点从成员追到角色，再追到菜单。把「运营」切换成「编辑」，就能看到「数据导出」只出现在运营路径上。

[![展开用户分支，选择陈嘉禾，切换运营和编辑角色，对比可访问的菜单](assets/flux-permissions.webp)](https://ktboy.github.io/shuke-lab-flux/#/permissions)

也可以反过来查。在工作台按 **Ctrl + K** 或 **⌘ K**，输入「谁能导出数据？」。命令面板会根据本地授权关系列出对应的成员和角色。

[探索权限星图 →](https://ktboy.github.io/shuke-lab-flux/#/permissions)　[直接查看陈嘉禾的授权路径 →](https://ktboy.github.io/shuke-lab-flux/#/permissions?kind=user&id=chen-jiahe)

## 04　团队与角色

**从工位找到人，从矩阵看分工。** 在「立体工作室」点选成员，翻转工牌查看可用菜单。切到「角色矩阵」，同一行里的勾选标记就能告诉你，这名成员同时承担了哪些角色。

[![在立体工作室选择不同成员，翻转工牌，切换到角色矩阵](assets/flux-team.webp)](https://ktboy.github.io/shuke-lab-flux/#/users)

[用户管理 →](https://ktboy.github.io/shuke-lab-flux/#/users)　[部门与成员 →](https://ktboy.github.io/shuke-lab-flux/#/departments)　[菜单授权 →](https://ktboy.github.io/shuke-lab-flux/#/menus)

## 05　登录与操作日志

**哪个时段的登录最密集？** 点击热力图上方的「高峰」定位到对应小时。斜纹标出有失败记录的时段，表格里的「查看详情」可以展开单次登录的账号、来源和结果。

[![在登录活动热力图定位高峰时段，从记录列表打开登录详情](assets/flux-audit.webp)](https://ktboy.github.io/shuke-lab-flux/#/login-logs)

[查看登录热力图 →](https://ktboy.github.io/shuke-lab-flux/#/login-logs)　[排查失败操作 →](https://ktboy.github.io/shuke-lab-flux/#/operation-logs)

## 工作台偏好

在[参数配置](https://ktboy.github.io/shuke-lab-flux/#/settings)中展开 **「主题与外观 → 调整配色」**。选择六套预设中的一套，预览深浅两种外观，点击「应用到工作台」。浏览器会记住你的选择。动图使用的是「极光」预设。

<details>
<summary><strong>自定义品牌色与导出</strong></summary>

- 选择预设后，可以导出 CSS 变量或 JSON 色板。
- 输入自定义 HEX 可以即时预览对比度，并用「复制主题 CSS」带走自定义配色。「应用到工作台」使用选中的预设。

</details>

## 快速开始

使用 **Node.js 22.12.0 或更高版本** 和 npm。项目使用本地演示数据，无需配置后端服务。

```bash
git clone https://github.com/KTBOY/shuke-lab-flux.git
cd shuke-lab-flux
npm ci
npm run dev
```

启动后打开[本地工作台](http://localhost:5173/#/dashboard/workbench)，选择「一键体验」。如果端口已被占用，请使用终端显示的地址。

## 开发参考

**Vue 3 · TypeScript · Vite · Pinia · sk-chart-duo**

工作台、权限星图和团队管理共用演示数据。登录曲线与折纸柱状图由 SVG 绘制。参数配置中的配色预览使用 WebGL，系统开启「减少动态效果」时显示静态画面。

<details>
<summary><strong>源码导航</strong></summary>

| 关注点     | 入口                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 工作台     | [页面编排](src/views/WorkbenchView.vue) · [卡片组件](src/components/workbench/) · [指标计算](src/data/workbenchStats.ts)                          |
| 登录与回跳 | [登录页](src/views/LoginView.vue) · [演示身份](src/composables/useAuth.ts) · [路由](src/router/index.ts)                                          |
| 权限追溯   | [星图交互](src/components/permissions/PermissionStarMap.vue) · [角色与菜单关系](src/data/permissions.ts) · [本地问答](src/data/commandPalette.ts) |
| 团队管理   | [成员视图](src/views/UserManagementView.vue) · [用户与角色](src/data/userManagement.ts)                                                           |
| 日志查询   | [活动热力图与记录详情](src/views/AuditLogsView.vue) · [日志统计](src/data/audit-logs.ts)                                                          |
| 参数配置   | [主题与外观](src/views/ConsoleToolsView.vue) · [预设与预览](src/components/flux/FluxStudio.vue) · [主题映射](src/data/themeBridge.ts)             |
| 界面样式   | [设计变量](src/styles/tokens.css) · [基础样式](src/styles/base.css)                                                                               |

</details>

<details>
<summary><strong>检查、构建与静态部署</strong></summary>

| 命令                                          | 用途                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| `npm run lint:check` · `npm run format:check` | 检查代码规范与格式                                                       |
| `npm run type-check`                          | 检查 Vue 与 TypeScript 类型                                              |
| `npm run test:unit` · `npm run coverage`      | 运行单元测试或检查覆盖率                                                 |
| `npm run build`                               | 检查类型、生成 `dist/` 并验证[包体预算](scripts/check-bundle-budget.mjs) |
| `npm run preview`                             | 在本地预览构建结果                                                       |
| `npm run baseline`                            | 构建后使用本机 Edge 生成可重复对照的静态截图                             |

项目使用哈希路由和相对资源路径。部署时发布 `dist/` 目录即可，子路径无需额外配置页面重写。仓库通过 [GitHub Actions](.github/workflows/deploy-pages.yml) 发布到 [GitHub Pages](https://ktboy.github.io/shuke-lab-flux/)。

完整命令见 [package.json](package.json)。演示登录只用于呈现前端流程，实际业务需要由服务端完成身份认证和权限校验。

</details>

## 参与 FLUX

欢迎在 [Issues](https://github.com/KTBOY/shuke-lab-flux/issues) 分享你遇到的管理场景或希望改进的交互。提交改动前，请阅读[贡献指南](CONTRIBUTING.md)和[工程约定](AGENTS.md)。

如果 FLUX 给了你新的界面灵感，欢迎给项目一颗 Star。

[许可证](LICENSE)
