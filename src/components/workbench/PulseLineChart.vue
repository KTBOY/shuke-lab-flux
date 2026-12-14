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
      <span
        v-for="n in 5"
        :key="n"
        class="chart__guide label tnum"
        :style="{ top: (n - 1) * 25 + '%' }"
        aria-hidden="true"
        ><span>{{ (5 - n) * interval }}</span></span
      >
      <svg class="chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="chart__area" :d="area" />
        <path class="chart__line" :d="line" />
      </svg>
      <span
        v-for="x in markers"
        :key="x"
        class="chart__dot"
        :style="{ left: x * 100 + '%', top: topAt(x) + '%' }"
        aria-hidden="true"
      ></span>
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
    </div>

    <div class="chart__axis label tnum">
      <span v-for="tick in ticks" :key="tick.index" :style="{ left: tick.x + '%' }">{{
        tick.label
      }}</span>
    </div>

    <p class="chart__foot label tnum">
      <span aria-live="polite">{{ readout }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { WORKBENCH_RANGES } from '@/data/workbench'
import type { WorkbenchBucket } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-PulseLineChart' })

interface Props {
  buckets: readonly WorkbenchBucket[]
  /** 绘图区的可访问名：卡片把当前范围的整句摘要传进来 */
  label: string
  /** 指针与键盘读数的计数单位 */
  unit?: string
  /** 没有选中桶时的那行提示 */
  hint?: string
}

const props = withDefaults(defineProps<Props>(), { unit: '', hint: '' })

/** 所有周期共用横坐标，保留每个真实桶的位置，额外采样让短区间的尖峰也能平滑过渡。 */
const samples = Array.from(
  new Set(
    [...WORKBENCH_RANGES.map((range) => range.bucketCount), 145].flatMap((count) =>
      Array.from({ length: count }, (_, i) => i / (count - 1)),
    ),
  ),
).sort((a, b) => a - b)
const interval = computed(() => {
  const peak = Math.max(1, ...props.buckets.map((bucket) => bucket.count))
  const step = peak > 20 ? 5 : 1
  return Math.ceil(peak / (4 * step)) * step
})
const DURATION_MS = 520
const shape = shallowRef<number[]>([])
const active = ref<number | null>(null)
let rafId: number | null = null

function isReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isSame(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((v, i) => Math.abs(v - right[i]) < 1e-6)
}

/** 分段三次 Hermite 插值。斜率变号时取水平切线，同向时取调和均值，防止零值下穿。 */
function sample(buckets: readonly WorkbenchBucket[]): number[] {
  const values = buckets.map((bucket) => bucket.count / (interval.value * 4))
  const last = values.length - 1
  const slopes = values.map((y, i) => {
    const a = y - values[i - 1]
    const b = values[i + 1] - y
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  })
  return samples.map((x) => {
    if (last < 1) return values[0] ?? 0
    const i = Math.min(Math.floor(x * last), last - 1)
    const t = x * last - i
    return (
      values[i] +
      (values[i + 1] - values[i]) * t * t * (3 - 2 * t) +
      t * (1 - t) * ((1 - t) * slopes[i] - t * slopes[i + 1])
    )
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
  return values
    .map((value, index) => {
      const x = (samples[index] * 100).toFixed(2)
      const y = (100 - value * 100).toFixed(2)
      return `${index === 0 ? 'M' : 'L'}${x} ${y}`
    })
    .join(' ')
}

function topAt(x: number): number {
  const right = samples.findIndex((value) => value >= x)
  const y = shape.value[right] ?? 0
  if (right <= 0 || samples[right] === x) return 100 - y * 100
  const fraction = (x - samples[right - 1]) / (samples[right] - samples[right - 1])
  return 100 - 100 * (shape.value[right - 1] * (1 - fraction) + y * fraction)
}

const line = computed(() => pathOf(shape.value))
const area = computed(() => (line.value ? `${line.value} L100 100 L0 100 Z` : ''))
const markers = computed(() =>
  props.buckets.length === 7 ? props.buckets.map((_, i) => i / 6) : [1],
)
const ticks = computed(() => {
  const list = props.buckets
  const last = list.length - 1
  if (last < 1) return []
  const divisions = last === 6 ? 3 : Math.min(4, last)
  return Array.from({ length: divisions + 1 }, (_, i) => {
    const index = Math.round((i * last) / divisions)
    return { index, x: (index / last) * 100, label: list[index].label }
  })
})

/* 选中桶的落点取此刻显示的曲线：过渡途中游标跟着曲线走，不跳到目标值 */
const activeLeft = computed(() => {
  const last = props.buckets.length - 1
  if (active.value === null || last <= 0) return 0
  return (active.value / last) * 100
})
const activeTop = computed(() => topAt((active.value ?? 0) / Math.max(1, props.buckets.length - 1)))
const readout = computed(() => {
  const bucket = active.value === null ? null : props.buckets[active.value]
  if (!bucket) return props.hint
  return [bucket.label, '·', bucket.count, props.unit].filter((part) => part !== '').join(' ')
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
  margin: 8px 6px 0 24px;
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
  overflow: visible;
}

.chart__line {
  fill: none;
  stroke: var(--studio-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.chart__area {
  fill: var(--c-tick-soft);
  mask-image: linear-gradient(var(--studio-ink), transparent);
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
  background: var(--studio-surface);
  border: 2px solid var(--studio-ink);
}

.chart__cursor {
  background: var(--studio-ink);
  box-shadow: 0 0 0 4px var(--studio-accent-soft);
}

.chart__hair {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--studio-line);
  pointer-events: none;
}

.chart__guide {
  position: absolute;
  width: 100%;
  border-top: 1px dashed var(--studio-line);
  pointer-events: none;
}
.chart__guide span {
  position: absolute;
  right: calc(100% + 6px);
  transform: translateY(-50%);
}
.chart__axis {
  height: 25px;
  position: relative;
  margin: 8px 6px 0 24px;
}
.chart__axis span {
  position: absolute;
  transform: translateX(-50%);
}
.chart__axis span:last-child {
  transform: translateX(-85%);
}

.chart__foot {
  min-height: 1.4em;
  padding-top: 2px;
  color: var(--studio-ink-muted);
}

@container (max-width: 270px) {
  .chart__axis span:nth-child(even):not(:last-child) {
    display: none;
  }
}
</style>
