# FLUX 开发协作

在仓库根启动 Codex，输入以下任一请求。模式写在技能名后面，属于自然语言指令。普通单人请求沿用原项目约定。

- `$flux-dev quick 修正工作台按钮文案，保持原行为`
- `$flux-dev standard 修复工作台筛选状态丢失并补回归测试`
- `$flux-dev visual 对照提供的设计稿，只评审首屏构图，不修改文件`
- `$flux-dev motion 优化面板快速反向切换，保留键盘操作`
- `$flux-dev graphics 只诊断颜色实验室切换筛选后的帧耗时`
- `$flux-dev full 规划并实现 Dashboard Studio 配置迁移，兼容旧配置`

查看[角色路由](routing.md)、[视觉验收](visual-acceptance.md)和[工程检查](quality-gates.md)。

项目提供 .codex/agents 下三个专属角色和 .agents/skills 下的技能。个人配置复用 ~/.codex/agents 下的 planner、frontend-executor、ui-engineer、tester、reviewer，以及 ~/.agents/skills/dual-dev。其他机器需另行安装个人部分。用 codex debug prompt-input probe 在本机检查发现情况，不外发完整提示。项目规则需要在可信仓库中加载。
