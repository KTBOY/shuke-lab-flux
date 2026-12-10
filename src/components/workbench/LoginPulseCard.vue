<!--
 * @Author: zlc
 * @Description: 登录脉搏主卡 —— 周期选择放在标题行，左半是次数、环比、峰值、均值、口径与两个操作按钮，
 *               右半是折线（窄卡把折线移到摘要下面）。次数、峰值、均值与折线同读一份快照。
-->
<template>
  <section class="panel pulse">
    <header class="panel__head pulse__head">
      <h2 class="panel__title">{{ ui.title }}</h2>

      <div class="pulse__ranges" role="group" :aria-label="ui.rangeLabel">
        <button
          v-for="item in ranges"
          :key="item.id"
          type="button"
          class="pulse__range"
          :class="{ 'pulse__range--on': item.id === rangeId }"
          :aria-pressed="item.id === rangeId"
          @click="selectRange(item.id)"
        >
          {{ item.label }}
        </button>
      </div>
    </header>

    <div class="pulse__body">
      <div class="pulse__stats">
        <p class="label muted">{{ ui.totalLabel }}</p>
        <p class="pulse__total tnum">
          <RollingNumber :value="summary.total" :grouping="true" intro />
          <span class="pulse__unit">{{ ui.countUnit }}</span>
        </p>
        <p class="pulse__delta label">{{ ui.deltaLabel }} {{ deltaText }}</p>

        <dl class="pulse__metrics">
          <div class="pulse__metric">
            <dt class="label muted">{{ ui.peakLabel }}</dt>
            <dd class="tnum">
              {{ peakCount }}
              <span class="pulse__meta">{{ peakLabel }}</span>
            </dd>
          </div>
          <div class="pulse__metric">
            <dt class="label muted">{{ ui.meanLabel }}</dt>
            <dd class="tnum">
              {{ meanText }}
              <span class="pulse__meta">/ {{ range.unit }}</span>
            </dd>
          </div>
        </dl>

        <p class="pulse__caliber label muted">{{ range.caliber }}</p>

        <div class="pulse__acts">
          <button
            type="button"
            class="pulse__act"
            :disabled="refreshing"
            :aria-busy="refreshing"
            @click="onRefresh"
          >
            {{ refreshing ? ui.refreshing : refreshed ? ui.refreshed : ui.refresh }}
          </button>
          <button type="button" class="pulse__act" @click="openLog">{{ ui.viewLog }}</button>
          <span class="sr-only" aria-live="polite">{{ refreshed ? ui.refreshed : '' }}</span>
        </div>
      </div>

      <PulseLineChart
        v-if="summary.total > 0"
        class="pulse__chart"
        :buckets="summary.buckets"
        :label="summaryText"
        :unit="ui.countUnit"
        :hint="ui.chartHint"
      />
      <p v-else class="pulse__empty muted">{{ ui.empty }}</p>
    </div>

    <p v-if="summary.total > 0" class="pulse__summary muted">{{ summaryText }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue'
import PulseLineChart from '@/components/workbench/PulseLineChart.vue'
import RollingNumber from '@/components/workbench/RollingNumber.vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import { formatCount, formatDelta } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-LoginPulseCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

const ui = WORKBENCH_UI.pulse
const { rangeId, range, ranges, snapshot, refreshing, selectRange, refresh, openLog } =
  useWorkbench()

const refreshed = ref(false)
let timer: number | null = null

const summary = computed(() => snapshot.value.pulse)
const peakCount = computed(() => summary.value.peak?.count ?? 0)
const peakLabel = computed(() => summary.value.peak?.label ?? '')
const meanText = computed(() => summary.value.mean.toFixed(1))
const deltaText = computed(() =>
  summary.value.deltaPercent === null
    ? ui.deltaUnavailable
    : formatDelta(summary.value.deltaPercent),
)
const summaryText = computed(() =>
  fillWorkbenchText(ui.summary, {
    range: range.value.label,
    count: formatCount(summary.value.total),
    peakLabel: peakLabel.value,
    peak: peakCount.value,
    unit: range.value.unit,
    mean: meanText.value,
  }),
)

/** 样本没变也要给一次反馈：按钮文案切到「已刷新」，读屏区播报一次 */
async function onRefresh(): Promise<void> {
  await refresh()
  if (timer !== null) window.clearTimeout(timer)
  refreshed.value = true
  timer = window.setTimeout(() => {
    refreshed.value = false
    timer = null
  }, 1400)
}

onScopeDispose(() => {
  if (timer !== null) window.clearTimeout(timer)
})
</script>

<style scoped>
.pulse {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 18px;
  container-type: inline-size;
}

.pulse__head {
  flex-wrap: wrap;
}

.pulse__ranges {
  display: inline-flex;
  padding: 2px;
  border-radius: var(--r-pill);
  background: var(--studio-surface);
  box-shadow: var(--sd-float);
}

.pulse__range {
  padding: 4px 10px;
  border-radius: var(--r-pill);
  color: var(--studio-ink-muted);
  font-size: var(--fs-label);
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

/* 选中态除底色外还加粗：颜色之外留一条文字线索 */
.pulse__range--on {
  background: var(--studio-accent);
  color: var(--c-ink);
  font-weight: 600;
}

.pulse__body {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.6fr);
  gap: 18px;
  min-height: 0;
}

.pulse__stats {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.pulse__total {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: var(--fs-display);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.pulse__unit {
  font-size: var(--fs-title);
  font-weight: 400;
  color: var(--studio-ink-muted);
}

.pulse__meta {
  font-size: var(--fs-label);
  font-weight: 400;
  color: var(--studio-ink-muted);
}

.pulse__delta {
  margin-top: 6px;
}

.pulse__metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: auto;
}

.pulse__metric dd {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 0;
  font-size: var(--fs-metric);
}

.pulse__caliber {
  margin-top: 10px;
}

.pulse__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.pulse__act {
  padding: 4px 10px;
  border: 1px solid var(--c-hairline);
  border-radius: var(--r-pill);
  background: var(--studio-surface);
  font-size: var(--fs-label);
  transition:
    border-color 0.16s ease,
    transform 0.18s ease;
}

.pulse__act:not(:disabled):hover {
  border-color: var(--c-line-dash);
  transform: translateY(-1px);
}

.pulse__act:disabled {
  color: var(--studio-ink-muted);
  cursor: default;
}

.pulse__range:focus-visible,
.pulse__act:focus-visible {
  outline: 2px solid var(--studio-accent-strong);
  outline-offset: 2px;
}

.pulse__chart {
  min-width: 0;
}

.pulse__summary {
  font-size: var(--fs-label);
}

.pulse__empty {
  display: grid;
  place-items: center;
  min-height: 120px;
}

/* 窄卡：折线移到摘要下面，操作按钮仍在左半 */
@container (max-width: 560px) {
  .pulse__body {
    grid-template-columns: minmax(0, 1fr);
  }

  .pulse__metrics {
    margin-top: 12px;
  }
}
</style>
