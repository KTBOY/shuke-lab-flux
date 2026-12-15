---
name: flux-graphics
description: FLUX 颜色实验室的 WebGL、GLSL、流体、DPR、帧性能和资源生命周期诊断与实现。只处理图形子任务，不发起调度。
---

# 渲染实现

1. 沿 src/views/FluxStudioView.vue、src/components/flux/、src/composables/useFluidField.ts、src/webgl/fluxShader.ts 定位相关调用。主题以 src/data/fluxThemes.ts 为准。禁止改 public/flux/index.html。只读诊断不写代码。
2. 固定浏览器、设备、视口、DPR、主题、可见数量和操作序列。记录预热与采样时长、帧间隔中位数和 P95、实际绘图缓冲尺寸。区分 CPU 帧间隔与 GPU 时间，不能采集时写明缺口。
3. 一次验证一个假设。检查 shader 编译链接、精度和边界值；按瓶颈调整采样或分辨率，保留清晰度与色彩层次。复用共享调度，六张胶囊保持挂载，筛选只切 visible。检查隐藏停帧、恢复续播、减弱动效静帧、上下文不可用或丢失时的降级与卸载释放。
4. 同条件复测并按 docs/agent-workflow/visual-acceptance.md 对照。报告数据和画面取舍。无头静帧与软件渲染不能证明真实设备 GPU 性能。
