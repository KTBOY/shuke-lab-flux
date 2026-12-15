# 模式和角色路由

只读、仅规划等范围限制优先于模式。未指定时，普通业务用 standard，视觉、时序和渲染按主要问题选择专用模式，跨模块契约变化用 full。quick 仅用于明确允许精简的低风险任务。发现风险升级时说明原因。以下为完整开发场景的顺序，验收失败退原作者。

| 模式     | 执行顺序                                                                                 |
| -------- | ---------------------------------------------------------------------------------------- |
| quick    | ui-engineer 或 frontend-executor 自测，注明省略阶段                                      |
| standard | planner → frontend-executor → tester → reviewer                                          |
| visual   | visual-director 定义镜头 → ui-engineer → tester → visual-director 回看 → reviewer        |
| motion   | visual-director 分析时序 → motion-engineer → tester → visual-director 回看               |
| graphics | planner → graphics-engineer → tester → reviewer，画面变化加 visual-director 对照         |
| full     | planner → 按需视觉决策 → 业务、UI、动效或渲染负责人 → tester → 涉及视觉时回看 → reviewer |

仅规划由 planner 给出计划，视觉分析可先交 visual-director。仅诊断由对应专家报告证据后停止。新增依赖先按 AGENTS.md 获批。架构冲突、契约变化、安全风险或同一问题两次失败时暂停相关任务，交 planner 重评。

## 派发契约

- planner、reviewer、visual-director 使用 gpt-6.3-astra high。frontend-executor、ui-engineer、tester 使用 gpt-6.2-sol medium。motion-engineer、graphics-engineer 使用 gpt-6.2-sol high。
- 先核对可用模型和等级。优先原生角色。无角色参数时，专属角色读仓库 .codex/agents，通用角色读用户 ~/.codex/agents，取对应同名 TOML 的 developer_instructions 原文，独立上下文显式指定模型和推理等级。传仓库绝对路径和规则路径。若缺角色、模型或派发能力，披露缺口，按职责分阶段执行，不声称独立验收。
- 任务卡含目标、非目标、现有改动、前置、任务号、计划位置、只读参考、唯一写入范围、验收步骤和返回证据。仅共享相关片段。只并行无依赖且写集互斥的任务。基线和构建共享产物，串行运行。
- 规划默认写 IMPLEMENTATION_PLAN.md，保护不同任务的旧计划，冲突改用 docs/plans/任务名/IMPLEMENTATION_PLAN.md。只读请求内联。主控记录待办、待验、阻塞、完成。
