<!--
 * @Author: zlc
 * @Description: 近 7 天操作量卡 —— 七个自然日柱条改用 sk-chart-duo 折纸柱图渲染，
 *               柱高与柱顶计数来自数据层的日桶；悬停读数与读屏播报同读当前柱，跟随主题与深浅重建。
-->
<template>
  <section class="panel volume">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="volume__total tnum">{{ formatCount(total) }} {{ ui.unit }}</span>
    </header>

    <p v-if="total === 0" class="volume__empty muted">{{ ui.empty }}</p>
    <template v-else>
      <div ref="host" class="volume__chart" :style="chartBox"></div>
      <p class="sr-only" aria-live="polite">{{ readout }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue'
import { FoldBarChart } from 'sk-chart-duo'
import type { FoldBarDatum, ThemePack, TooltipPart } from 'sk-chart-duo'
import { useColorMode } from '@/composables/useColorMode'
import { useDashboardTheme } from '@/composables/useDashboardTheme'
import { useWorkbench } from '@/composables/useWorkbench'
import { crestioChartTheme } from '@/data/crestioChartTheme'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import { formatCount } from '@/data/workbenchStats'
import type { OperationBucket } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-OperationVolumeCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

interface VolumeDatum extends FoldBarDatum {
  ok: number
  failed: number
}

const ui = WORKBENCH_UI.operationVolume
const { snapshot } = useWorkbench()

/** 图表高度（像素）：设计空间 1 CSS px = 1 单位，顶部留给日期与柱顶计数两行 */
const CHART_HEIGHT = 132
const chartBox = { height: `${CHART_HEIGHT}px` }

const buckets = computed(() => snapshot.value.operationVolume.buckets)
const total = computed(() => snapshot.value.operationVolume.total)
const dataKey = computed(() =>
  buckets.value.map((bucket) => `${bucket.label}:${bucket.count}:${bucket.failed}`).join('|'),
)

function toDatum(bucket: OperationBucket): VolumeDatum {
  return {
    label: bucket.label,
    value: bucket.count,
    ok: bucket.count - bucket.failed,
    failed: bucket.failed,
  }
}

function readoutOf(datum: FoldBarDatum): string {
  const volume = datum as VolumeDatum
  return fillWorkbenchText(ui.breakdown, {
    date: volume.label,
    ok: volume.ok,
    failed: volume.failed,
  })
}

const readout = ref('')

function compactTheme(): ThemePack {
  const pack = crestioChartTheme()

  return {
    ...pack,
    tokens: {
      ...pack.tokens,
      number: { ...pack.tokens?.number, fontSize: 12, letterSpacing: '-0.2px' },
      label: { ...pack.tokens?.label, fontSize: 11 },
      tooltip: { ...pack.tokens?.tooltip, fontSize: 10 },
    },
  }
}

const host = ref<HTMLElement | null>(null)
let chart: FoldBarChart | null = null
let observer: ResizeObserver | null = null
let frame = 0
let lastWidth = 0

function lastDatum(): VolumeDatum | undefined {
  const bucket = buckets.value[buckets.value.length - 1]
  return bucket ? toDatum(bucket) : undefined
}

function createChart(el: HTMLElement, width: number): FoldBarChart {
  const data = buckets.value.map(toDatum)

  return new FoldBarChart(el, {
    data,
    width,
    height: CHART_HEIGHT,
    ariaLabel: ui.title,
    theme: compactTheme(),
    padding: { top: 42, right: 4, bottom: 6, left: 4 },
    stair: { bottomOffset: 2, topOffset: 4 },
    fold: { run: Math.max(6, width / 75) },
    axis: { ticks: [] },
    xAxis: { showGrid: false },
    state: { defaultActive: Math.max(0, data.length - 1) },
    valueFormat: (value) => formatCount(value),
    style: {
      stripePattern: { enabled: true },
      barGradient: {
        normal: [[0, 'color-mix(in srgb,var(--c-accent) 55%,transparent)']],
      },
      labelY: 12,
      numberY: 32,
      washEnabled: false,
      pill: { enabled: false },
      fadeMask: { enabled: false },
    },
    tooltip: {
      height: 24,
      radius: 8,
      paddingX: 9,
      offsetY: -28,
      minY: CHART_HEIGHT - 28,
      formatter: (datum): TooltipPart[] => [{ text: readoutOf(datum), tone: 'b' }],
    },
  })
}

function mountChart(el: HTMLElement, width: number): void {
  chart = createChart(el, width)
  const fallback = lastDatum()
  readout.value = fallback ? readoutOf(fallback) : ''
  chart.on('column:enter', (payload) => {
    readout.value = readoutOf(payload.datum)
  })
  chart.on('column:leave', () => {
    readout.value = fallback ? readoutOf(fallback) : ''
  })
}

/** 主题或数据变化时按当前令牌整只重建（库没有换肤接口） */
function rebuildChart(): void {
  const el = host.value
  if (!el || !chart) return
  chart.destroy()
  chart = null
  mountChart(el, lastWidth)
}

const { themeVersion } = useDashboardTheme()
watch(themeVersion, rebuildChart)

const { colorModeVersion } = useColorMode()
watch(colorModeVersion, rebuildChart)

watch(dataKey, rebuildChart)

onMounted(() => {
  const el = host.value
  if (!el) return

  /* 入场动画期间卡片带 transform，getBoundingClientRect 会量到缩放后的宽度；clientWidth 是布局宽 */
  lastWidth = el.clientWidth
  mountChart(el, lastWidth)

  observer = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1]
    if (!entry) return
    const { width } = entry.contentRect
    if (width < 1 || Math.abs(width - lastWidth) < 0.01) return
    lastWidth = width

    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => chart?.resize(width, CHART_HEIGHT))
  })
  observer.observe(el)
})

onScopeDispose(() => {
  if (frame) cancelAnimationFrame(frame)
  observer?.disconnect()
  chart?.destroy()
  chart = null
})
</script>

<style scoped>
.volume {
  min-width: 0;
}

.volume__total {
  font-size: var(--fs-body);
  color: var(--studio-ink-muted);
  font-weight: 500;
}

.volume__chart {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
}

/* 库给 <svg> 根元素设了 tabindex 以支持键盘切列，压掉点击黑框，键盘聚焦换成琥珀描边 */
.volume__chart :deep(svg:focus) {
  outline: none;
}

.volume__chart :deep(svg:focus-visible) {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
  border-radius: var(--r-card);
}

.volume__empty {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 76px;
}
</style>
