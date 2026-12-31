<h1 align="center">FLUX</h1>

<p align="center">
  <strong>搅动一枚流体胶囊，给 Vue 工作台换一套配色。</strong><br />
  A WebGL color lab and an interactive Vue 3 dashboard by shuke Lab.
</p>

<p align="center">
  <a href="https://ktboy.github.io/shuke-lab-flux/#/color-lab" target="_blank" rel="noopener noreferrer"><strong>免登录试色</strong></a>
  ·
  <a href="https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench" target="_blank" rel="noopener noreferrer">工作台</a>
  ·
  <a href="https://ktboy.github.io/shuke-lab-flux/#/permissions" target="_blank" rel="noopener noreferrer">权限星图</a>
  ·
  <a href="#快速开始">快速开始</a>
</p>

[![FLUX 实机演示，从流体选色到工作台趋势变化，再到权限星图展开](assets/flux-tour.webp)](https://ktboy.github.io/shuke-lab-flux/#/color-lab)

跟着「极光」的蓝色，从流体胶囊看到工作台的选中菜单，再看它点亮星图上的授权路径。

## 01　颜色实验室

在六枚胶囊中找到 **AURORA**，移动指针搅动蓝紫色的云雾。点击胶囊上方的主题名，在浅色与深色预览之间切换，检查正文和按钮的对比度。

[![移动指针搅动极光胶囊，切换深浅色预览并应用预设主题](assets/flux-color-lab.webp)](https://ktboy.github.io/shuke-lab-flux/#/color-lab)

- **带到工作台**　选中预设后点「应用到仪表盘」，再点「查看完整工作台」。浏览器会记住这套主题。
- **带到自己的项目**　输入品牌 HEX，预览后点「复制主题 CSS」。六套预设还可以导出 CSS 或 JSON。

[打开颜色实验室 →](https://ktboy.github.io/shuke-lab-flux/#/color-lab)

## 02　登录与工作台

**把登录趋势从 24 小时切到 7 天。** 点「一键体验」，等登录按钮收成对勾、卡片依次入场。在「登录脉搏」里切换时间范围，观察总数和曲线一起变化，沿曲线移动指针查看每天的读数。

[![一键体验登录动效，工作台卡片弹入，切换到七天查看登录趋势](assets/flux-workbench.webp)](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)

工作台使用演示数据。首次打开管理页面会先进入演示登录，完成后返回目标页。要换一个身份，可以选择演示用户，输入任意非空密码并按提示填写验证码。请勿输入真实密码。

[体验工作台 →](https://ktboy.github.io/shuke-lab-flux/#/dashboard/workbench)　[查看登录日志 →](https://ktboy.github.io/shuke-lab-flux/#/login-logs)

## 03　权限星图

**陈嘉禾为什么能导出数据？** 点开「用户」分支，选择陈嘉禾。他同时拥有「运营」和「编辑」两个角色。切换右侧的角色选择器，沿着光点追踪菜单，只有「运营」这条路径通向「数据导出」。

[![展开用户分支，选择陈嘉禾，在运营和编辑之间切换并追溯各自的菜单权限](assets/flux-permissions.webp)](https://ktboy.github.io/shuke-lab-flux/#/permissions)

也可以反过来查。在星图页按 **Ctrl + K** 或 **⌘ K**，输入「谁能导出数据？」。命令面板会根据本地权限数据列出用户、角色和菜单之间的关系。

[探索权限星图 →](https://ktboy.github.io/shuke-lab-flux/#/permissions)　[直接查看陈嘉禾的授权路径 →](https://ktboy.github.io/shuke-lab-flux/#/permissions?kind=user&id=chen-jiahe)

## 继续探索

- [内容仪表盘](https://ktboy.github.io/shuke-lab-flux/#/dashboard)　查看折纸柱状图，启动工时计时器，按月浏览日程。
- [用户管理](https://ktboy.github.io/shuke-lab-flux/#/users)　搜索成员、编辑资料、分配角色，查看账户状态。
- [部门管理](https://ktboy.github.io/shuke-lab-flux/#/departments) · [菜单管理](https://ktboy.github.io/shuke-lab-flux/#/menus) · [操作日志](https://ktboy.github.io/shuke-lab-flux/#/operation-logs)　浏览组织结构、菜单层级和操作记录。

## 快速开始

使用 **Node.js 22.12.0 或更高版本** 和 npm。项目使用本地演示数据，无需配置后端服务。

```bash
git clone https://github.com/KTBOY/shuke-lab-flux.git
cd shuke-lab-flux
npm ci
npm run dev
```

启动后打开[本地工作台](http://localhost:5173/#/dashboard/workbench)，或直达[免登录颜色实验室](http://localhost:5173/#/color-lab)。如果端口已被占用，请使用终端显示的地址。

只想研究流体效果？下载 [原版单文件](public/flux/index.html)，直接用浏览器打开，或访问[在线单文件版](https://ktboy.github.io/shuke-lab-flux/flux/index.html)。

## 开发参考

**Vue 3 · TypeScript · Vite · Pinia · WebGL · sk-chart-duo**

界面用原生 CSS 和 SVG 构建。六枚胶囊共用一个动画时钟，每枚都有独立的 WebGL 画布。筛选时，隐藏的画布暂停绘制，重新显示时从上次停下的位置继续流动。

<details>
<summary><strong>配色如何从胶囊进入工作台</strong></summary>

1. [主题数据](src/data/fluxThemes.ts)定义每套预设的三个主色。[片元着色器](src/webgl/fluxShader.ts)通过多层噪声扭曲坐标，在三种颜色之间插值。
2. [流体渲染](src/composables/useFluidField.ts)把指针速度转换为流速变化。系统开启「减少动态效果」时显示静态帧，WebGL 不可用时回退到渐变背景。
3. [主题映射](src/data/themeBridge.ts)把预设颜色转换成界面使用的 CSS 变量。[主题状态](src/composables/useDashboardTheme.ts)应用变量并保存主题 ID。部分图表保留固定配色。
4. 自定义 HEX 用于[即时预览与复制 CSS](src/components/flux/FluxThemePreview.vue)。要修改内置预设，请编辑 `src/data/fluxThemes.ts`，保留冻结的 `public/flux/index.html` 原样。

</details>

<details>
<summary><strong>源码导航</strong></summary>

| 关注点         | 入口                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 颜色实验室     | [工作室](src/components/flux/FluxStudio.vue) · [流体胶囊](src/components/flux/FluxCapsule.vue)                                                        |
| 登录与页面跳转 | [登录页](src/views/LoginView.vue) · [演示身份](src/composables/useAuth.ts) · [路由](src/router/index.ts)                                              |
| 工作台         | [页面编排](src/views/WorkbenchView.vue) · [卡片组件](src/components/workbench/) · [指标计算](src/data/workbenchStats.ts)                              |
| 内容仪表盘     | [页面布局](src/views/DashboardView.vue) · [示例数据](src/data/dashboard.ts)                                                                           |
| 权限追溯       | [星图交互](src/components/permissions/PermissionStarMap.vue) · [角色与菜单关系](src/data/permissions.ts) · [本地问答规则](src/data/commandPalette.ts) |
| 界面样式       | [设计变量](src/styles/tokens.css) · [基础样式](src/styles/base.css)                                                                                   |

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

欢迎在 [Issues](https://github.com/KTBOY/shuke-lab-flux/issues) 分享你想尝试的配色或交互。提交改动前，请阅读[贡献指南](CONTRIBUTING.md)和[工程约定](AGENTS.md)。

如果 FLUX 给了你新的界面灵感，欢迎给项目一颗 Star。

[许可证](LICENSE)
