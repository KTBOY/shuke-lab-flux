# 工程检查

使用 .nvmrc 的 Node 版本。检查 git status，区分现有失败和新增回归。开发中按范围验证，提交前执行 AGENTS.md 全套检查，完整流程额外对齐 CI 覆盖率。任一命令失败记录并处理，未通过不得标记为全绿。

```powershell
foreach ($task in 'lint:check','format:check','type-check','test:unit','coverage','build') {
  npm run $task
  if ($LASTEXITCODE) { throw $task }
}
git diff --exit-code HEAD -- public/flux/index.html
if ($LASTEXITCODE) { throw 'Frozen source changed' }
if ((Get-FileHash public/flux/index.html).Hash -ne (Get-FileHash dist/flux/index.html).Hash) {
  throw 'Frozen output changed'
}
```

- build 包含体积预算。禁止全仓自动修复、改冻结页或顺手升级依赖。核对 pinia 3.0.4、sk-chart-duo 0.2.0 精确版本。
- Dashboard Studio 先验证类型、版本和运行时 Schema，再进入 store 和渲染。覆盖非法输入和旧版本。主题和组件走对应 Registry。
- 视觉任务追加[视觉验收](visual-acceptance.md)。只改协作配置时重点验证 TOML、技能格式、发现结果、相对链接和路由，不声称已验证应用行为。
- 汇报命令、环境、失败复现、未测项和最终差异。按授权决定是否提交。
