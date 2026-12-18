<!--
 * @Author: zlc
 * @Description: 近 7 天操作量卡 —— 七个自然日柱条改用 sk-chart-duo 折纸柱图渲染，
 *               使用蓝色折纸皮肤，悬停读数与读屏播报同读当前柱。
-->
<template>
  <section class="panel volume">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="volume__total tnum">{{ formatCount(total) }} {{ ui.unit }}</span>
    </header>

    <p v-if="total === 0" class="volume__empty muted">{{ ui.empty }}</p>
    <template v-else>
      <div ref="host" class="volume__chart"></div>
      <p class="sr-only" aria-live="polite">{{ readout }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import { FoldBarChart } from 'sk-chart-duo'
import type { FoldBarDatum, TooltipPart } from 'sk-chart-duo'
import { useWorkbench } from '@/composables/useWorkbench'
import { operationVolumeStyle } from '@/data/operation-volume-style'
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

const host = ref<HTMLElement | null>(null)
let chart: FoldBarChart | null = null

function lastDatum(): VolumeDatum | undefined {
  const bucket = buckets.value[buckets.value.length - 1]
  return bucket ? toDatum(bucket) : undefined
}

function createChart(el: HTMLElement): FoldBarChart {
  const data = buckets.value.map(toDatum)

  return new FoldBarChart(el, {
    data,
    ariaLabel: ui.title,
    theme: 'auto',
    axis: { tickFormat: formatCount },
    valueFormat: formatCount,
    style: operationVolumeStyle,
    tooltip: {
      formatter: (datum): TooltipPart[] => [{ text: readoutOf(datum), tone: 'b' }],
    },
  })
}

function mountChart(el: HTMLElement): void {
  chart = createChart(el)
  const fallback = lastDatum()
  readout.value = fallback ? readoutOf(fallback) : ''
  chart.on('column:enter', (payload) => {
    readout.value = readoutOf(payload.datum)
  })
  chart.on('column:leave', () => {
    readout.value = fallback ? readoutOf(fallback) : ''
  })
}

/** 数据或容器变化时重建，确保事件回调读取当前的日桶。 */
watch(
  [host, dataKey],
  ([el]) => {
    chart?.destroy()
    chart = null
    if (el) mountChart(el)
  },
  { flush: 'post' },
)

onScopeDispose(() => {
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
