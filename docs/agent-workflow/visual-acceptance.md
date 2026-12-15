# 视觉与交互验收

1. 按 .agents/skills/flux-visual-review/SKILL.md 固定路由、视口、主题、数据、选中项和操作序列。修改前采集原状。检查脚本是否覆盖目标，缺少的镜头用实际浏览器补拍。视频分析图仅放 .codex/video-analysis/。
2. 对照桌面和窄屏、明暗主题，量主画布和边栏占比、对齐、文字截断、滚动来源、焦点和选中态。说明哪些差异有意保留。颜色、字号、圆角和阴影沿用 tokens.css。
3. 正常速度录制触发前、首次反馈、中间帧、完成态。复测快速反向、键盘、焦点、切换路由与减弱动效。遵守同屏表演级动效上限。图形任务另按 flux-graphics 测帧。
4. 修改前后分别构建后采集。以下 PowerShell 对同一份 dist 连跑两次，使用新目录，比较镜头集合和摘要。前后版本可以有预期差异。基线冻结时间并减弱动效，只验证静态稳定性。

```powershell
$previous = $env:OUT_DIR
$root = ".qoder/tmp/check-$([guid]::NewGuid())"
try {
  foreach ($run in 'a','b') {
    $env:OUT_DIR = "$root/$run"
    npm run baseline
    if ($LASTEXITCODE) { throw "baseline $run failed" }
  }
  $lists = @{}
  foreach ($run in 'a','b') {
    $shots = (Get-Content "$root/$run/manifest.json" -Raw | ConvertFrom-Json).shots
    if (!$shots.Count) { throw 'No shots' }
    foreach ($shot in $shots) {
      if (!$shot.stable -or $shot.pageErrors.Count -or !$shot.sha256) { throw $shot.file }
    }
    $lists[$run] = @($shots | ForEach-Object { "$($_.file) $($_.sha256)" })
  }
  if (Compare-Object $lists.a $lists.b) { throw "Unstable shots in $root" }
} finally { $env:OUT_DIR = $previous }
```

逐项报告场景、期望、实际、证据路径、结论。检查 WebGL 可用性和实际画面。缺少浏览器、参考或设备时明确待验范围，不以哈希一致代替视觉评价。
