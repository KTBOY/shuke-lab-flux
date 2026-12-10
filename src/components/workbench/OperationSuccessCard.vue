<!--
 * @Author: zlc
 * @Description: 操作成功率卡 —— 外圈刻度环 + 成功率弧线 + 读数；弧线只做一次 320ms 填充，
 *               零操作时读数位置直接写「暂无操作」。
-->
<template>
  <section class="panel success">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
    </header>

    <div class="success__body">
      <svg class="success__dial" viewBox="0 0 100 100" aria-hidden="true">
        <circle class="success__ticks" cx="50" cy="50" r="47" />
        <circle class="success__track" cx="50" cy="50" r="40" />
        <circle
          class="success__value"
          cx="50"
          cy="50"
          r="40"
          :stroke-dasharray="CIRCUMFERENCE"
          :stroke-dashoffset="offset"
        />
      </svg>

      <div class="success__readout">
        <p class="success__rate tnum">{{ rateText }}</p>
        <p class="label muted">{{ detailText }}</p>
      </div>
    </div>

    <p class="label muted">{{ ui.caliber }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'

defineOptions({ name: 'Workbench-OperationSuccessCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

/** 弧线周长：r = 40 的圆，dasharray 取它、dashoffset 按比例留白 */
const CIRCUMFERENCE = 2 * Math.PI * 40

const ui = WORKBENCH_UI.operationSuccess
const { snapshot } = useWorkbench()

const rate = computed(() => snapshot.value.operationSuccess)

/** 一次性填充：首帧弧线为空，下一帧再放开 transition 才有着力点；减动效下直接落终值 */
const armed = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
let rafId: number | null = null

onMounted(() => {
  if (armed.value) return
  rafId = requestAnimationFrame(() => {
    armed.value = true
    rafId = null
  })
})

onScopeDispose(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})

const offset = computed(() => {
  const percent = rate.value.percent
  if (!armed.value || percent === null) return CIRCUMFERENCE
  return CIRCUMFERENCE * (1 - percent / 100)
})

const rateText = computed(() =>
  rate.value.percent === null ? ui.empty : `${rate.value.percent.toFixed(1)}${ui.unit}`,
)

const detailText = computed(() =>
  rate.value.percent === null
    ? ''
    : fillWorkbenchText(ui.detail, { ok: rate.value.ok, total: rate.value.total }),
)
</script>

<style scoped>
.success {
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
  --dur-fill: 0.32s;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 16px;
}

.success__body {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 14px;
}

.success__dial {
  flex: none;
  width: 92px;
  height: 92px;
  /* 整只表盘转 90°：弧线从 12 点方向起笔，40 等分的刻度环转过整四分之一后与原来重合 */
  transform: rotate(-90deg);
}

.success__ticks {
  fill: none;
  stroke: var(--studio-line);
  stroke-width: 3;
  stroke-dasharray: 1 6.38;
}

.success__track {
  fill: none;
  stroke: var(--studio-line);
  stroke-width: 6;
}

.success__value {
  fill: none;
  stroke: var(--studio-accent-strong);
  stroke-width: 6;
  stroke-linecap: round;
  transition: stroke-dashoffset var(--dur-fill) var(--ease-out);
}

.success__readout {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.success__rate {
  font-size: var(--fs-kpi);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}
</style>
