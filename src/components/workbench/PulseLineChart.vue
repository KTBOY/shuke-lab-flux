<!--
 * @Author: zlc
 * @Description: 登录脉搏折线 —— 桶数随范围变化（24 / 7 / 30），先统一重采样到固定点数再逐点插值，
 *               范围切换时折线从当前形状过渡到新形状，端点标记与折线同源、跟着一起走；
 *               连续快速切换时每次都从「此刻显示的形状」起步，最后一帧落在最后一次选择上。
 *               指针、触屏与键盘左右键都能读出当前桶的时间与计数。
-->
<template>
  <div class="chart">
    <div
      class="chart__plot"
      tabindex="0"
      role="group"
      :aria-label="label"
      @pointermove="onPointer"
      @pointerdown="onPointer"
      @pointerleave="onPointerLeave"
      @keydown="onKey"
      @blur="active = null"
    >
      <svg class="chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="chart__area" :d="area" />
        <path class="chart__line" :d="line" />
      </svg>
      <span class="chart__dot" :style="{ top: `${endTop}%` }" aria-hidden="true"></span>
      <span
        v-if="active !== null"
        class="chart__hair"
        :style="{ left: `${activeLeft}%` }"
        aria-hidden="true"
      ></span>
      <span
        v-if="active !== null"
        class="chart__cursor"
        :style="{ left: `${activeLeft}%`, top: `${activeTop}%` }"
        aria-hidden="true"
      ></span>
      <span class="chart__max label tnum" aria-hidden="true">{{ maxCount }} {{ unit }}</span>
    </div>

    <div class="chart__axis label tnum">
      <span v-for="(tick, index) in ticks" :key="index">{{ tick }}</span>
    </div>

    <p class="chart__foot label tnum">
      <span aria-live="polite">{{ readout }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import type { WorkbenchBucket } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-PulseLineChart' })

interface Props {
  buckets: readonly WorkbenchBucket[]
  /** 绘图区的可访问名：卡片把当前范围的整句摘要传进来 */
  label: string
  /** 计数单位，上屏在纵轴顶端与读数里 */
  unit?: string
  /** 没有选中桶时的那行提示 */
  hint?: string
}

const props = withDefaults(defineProps<Props>(), { unit: '', hint: '' })

/** 重采样点数：不同档位桶数不同，统一到这个点数两档才能逐点插值 */
const SAMPLES = 48
/** 顶部留白（百分比），峰值点不贴顶 */
const HEADROOM = 14
const DURATION_MS = 520
/** 轴上取 5 个刻度，窄屏由 CSS 收成 3 个 */
const TICK_RATIOS = [0, 0.25, 0.5, 0.75, 1]

const shape = shallowRef<number[]>([])
const active = ref<number | null>(null)
let rafId: number | null = null

function isReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isSame(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((v, i) => Math.abs(v - right[i]) < 1e-6)
}

/** 桶序列 → 归一化高度序列：按本档自己的峰值归一，折线始终占满绘图高度 */
function sample(buckets: readonly WorkbenchBucket[]): number[] {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.count))
  const last = buckets.length - 1
  return Array.from({ length: SAMPLES }, (_unused, index) => {
    const position = last <= 0 ? 0 : (index / (SAMPLES - 1)) * last
    const low = Math.floor(position)
    const high = Math.min(last, low + 1)
    const from = buckets[low]?.count ?? 0
    const to = buckets[high]?.count ?? 0
    return (from + (to - from) * (position - low)) / max
  })
}

function stop(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function morphTo(target: number[]): void {
  stop()
  const from = shape.value
  if (from.length === 0 || isReducedMotion() || isSame(from, target)) {
    shape.value = target
    return
  }

  let startedAt: number | null = null
  const tick = (now: number): void => {
    if (startedAt === null) startedAt = now
    const progress = Math.min((now - startedAt) / DURATION_MS, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    shape.value = target.map((value, index) => from[index] + (value - from[index]) * eased)
    if (progress < 1) {
      rafId = requestAnimationFrame(tick)
    } else {
      shape.value = target
      rafId = null
    }
  }
  rafId = requestAnimationFrame(tick)
}

function pathOf(values: readonly number[]): string {
  if (values.length === 0) return ''
  const step = 100 / (values.length - 1)
  return values
    .map((value, index) => {
      const x = (index * step).toFixed(2)
      const y = (100 - value * (100 - HEADROOM)).toFixed(2)
      return `${index === 0 ? 'M' : 'L'}${x} ${y}`
    })
    .join(' ')
}

/** 归一化高度 → 绘图区内的纵向百分比，与折线用同一套映射 */
function topOf(value: number): number {
  return 100 - value * (100 - HEADROOM)
}

const line = computed(() => pathOf(shape.value))
const area = computed(() => (line.value ? `${line.value} L100 100 L0 100 Z` : ''))
const endTop = computed(() =>
  topOf(shape.value.length > 0 ? shape.value[shape.value.length - 1] : 0),
)
const maxCount = computed(() => Math.max(0, ...props.buckets.map((bucket) => bucket.count)))
const ticks = computed(() => {
  const list = props.buckets
  const last = list.length - 1
  if (last < 0) return []
  return TICK_RATIOS.map((ratio) => list[Math.round(ratio * last)].label)
})

/* 选中桶的落点取此刻显示的曲线：过渡途中游标跟着曲线走，不跳到目标值 */
const activeLeft = computed(() => {
  const last = props.buckets.length - 1
  if (active.value === null || last <= 0) return 0
  return (active.value / last) * 100
})
const activeTop = computed(() => {
  if (active.value === null) return 0
  const index = Math.round((activeLeft.value / 100) * (SAMPLES - 1))
  return topOf(shape.value[index] ?? 0)
})
const readout = computed(() => {
  const bucket = active.value === null ? null : props.buckets[active.value]
  if (!bucket) return props.hint
  return fillWorkbenchText(WORKBENCH_UI.pulse.readout, {
    label: bucket.label,
    count: bucket.count,
    unit: props.unit,
  })
})

function onPointer(event: PointerEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const last = props.buckets.length - 1
  if (box.width <= 0 || last < 0) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
  active.value = Math.round(ratio * last)
}

/** 触屏抬手会补发 pointerleave，读数得留到下一次点按，否则一碰就清空 */
function onPointerLeave(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  active.value = null
}

function onKey(event: KeyboardEvent): void {
  const last = props.buckets.length - 1
  if (last < 0) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const current = active.value ?? last
  active.value = event.key === 'ArrowLeft' ? Math.max(0, current - 1) : Math.min(last, current + 1)
}

watch(
  () => props.buckets,
  (next) => {
    /* 桶换了之后旧下标指向的已不是同一个时间桶，直接收掉游标 */
    active.value = null
    morphTo(sample(next))
  },
  { immediate: true },
)

onScopeDispose(stop)
</script>

<style scoped>
.chart {
  display: flex;
  flex-direction: column;
  container-type: inline-size;
}

.chart__plot {
  position: relative;
  flex: 1;
  min-height: 92px;
  cursor: crosshair;
  /* 横向拖动读数，纵向留给页面滚动 */
  touch-action: pan-y;
}

.chart__plot:focus-visible {
  outline: 2px solid var(--studio-accent-strong);
  outline-offset: 2px;
}

.chart__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.chart__line {
  fill: none;
  stroke: var(--studio-accent-strong);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.chart__area {
  fill: var(--studio-accent-soft);
}

.chart__dot,
.chart__cursor {
  position: absolute;
  width: 9px;
  height: 9px;
  margin: -4.5px 0 0 -4.5px;
  border-radius: var(--r-pill);
  pointer-events: none;
}

.chart__dot {
  right: 0;
  margin-right: -4.5px;
  background: var(--studio-accent-strong);
  box-shadow: 0 0 0 3px var(--studio-accent-soft);
}

.chart__cursor {
  border: 2px solid var(--studio-accent-strong);
  background: var(--studio-surface-card);
}

.chart__hair {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--studio-line);
  pointer-events: none;
}

.chart__max {
  position: absolute;
  top: 0;
  left: 0;
}

.chart__axis {
  display: flex;
  justify-content: space-between;
  padding-top: 4px;
}

.chart__foot {
  min-height: 1.4em;
  padding-top: 2px;
  color: var(--studio-ink-muted);
}

/* 窄卡收成三个刻度：只留首、中、尾，剩下来的三个仍等距铺满 */
@container (max-width: 380px) {
  .chart__axis span:nth-child(2),
  .chart__axis span:nth-child(4) {
    display: none;
  }
}
</style>
