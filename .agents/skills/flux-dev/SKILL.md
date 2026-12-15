---
name: flux-dev
description: FLUX 项目开发入口。用户显式使用 $flux-dev 或要求 FLUX 多角色协作时，按 quick、standard、visual、motion、graphics、full 调度、验收与交付。
---

# FLUX 主控

仅主控运行。先读根 AGENTS.md 和 docs/agent-workflow/routing.md。检查 git status、任务授权和现有计划。仅分析、仅规划、只读评审不得改业务或启动实现。用户指定模式优先，未指定按风险选择并说明。模式是请求正文中的关键词。

复用用户级 ~/.agents/skills/dual-dev/SKILL.md 的任务包、模型核对、冲突升级和复测规则。以本项目路由选择阶段，不递归启动第二个主控。完整规划复用其 references/plan.md。若个人技能缺失，按路由文档内的最小任务卡执行，披露缺失。只在获准派发时使用子代理。

1. 锁定写入范围，先取得视觉任务的修改前证据，按需读取 docs/agent-workflow/visual-acceptance.md。参考稿交 visual-director 使用 flux-visual-review。只把相关路径、证据和验收项交给执行者。
2. 每个文件只分配一个作者。跨角色共享文件串行交接，主控独写实施状态。动效、渲染分别读取项目 flux-motion、flux-graphics 操作规范。子任务只执行分配阶段。
3. 按 docs/agent-workflow/quality-gates.md 验证最终差异。视觉回看与工程检查分别记录，失败交原作者修复并重验。只有所需证据齐全才通过。
4. 汇报模式、实际角色和模型、变更路径、命令与结果、截图或指标路径、待验与风险。不得自动提交、推送、部署。
