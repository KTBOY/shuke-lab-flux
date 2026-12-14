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
        <p class="sr-only">{{ ui.totalLabel }}</p>
        <p class="pulse__total tnum">
          <RollingNumber :value="summary.total" :grouping="true" intro />
          <span class="pulse__unit">{{ ui.countUnit }}</span>
        </p>
        <p class="pulse__delta label">
          <b>{{ deltaText }}</b> {{ ui.deltaLabel }}
        </p>

        <dl class="pulse__metrics">
          <div class="pulse__metric">
            <dt class="label muted">{{ ui.peakLabel }}</dt>
            <dd class="tnum">
              {{ peakCount }}
              <span class="sr-only">{{ peakLabel }}</span>
            </dd>
          </div>
          <div class="pulse__metric">
            <dt class="label muted">{{ ui.meanLabel }}</dt>
            <dd class="tnum">
              {{ meanText }}
              <span class="sr-only">/ {{ range.unit }}</span>
            </dd>
          </div>
          <div class="pulse__metric">
            <dt class="label muted">{{ ui.rangeLabel }}</dt>
            <dd>{{ range.label }}</dd>
          </div>
        </dl>

        <p class="sr-only">{{ range.caliber }}</p>

        <div class="pulse__acts">
          <button type="button" class="pulse__act pulse__act--primary" @click="openLog">
            {{ ui.viewLog }} <AppIcon name="arrow-up-right" :size="14" />
          </button>
          <button
            type="button"
            class="pulse__act"
            :disabled="refreshing"
            :aria-busy="refreshing"
            @click="onRefresh"
          >
            <AppIcon name="history" :size="14" />{{
              refreshing ? ui.refreshing : refreshed ? ui.refreshed : ui.refresh
            }}
          </button>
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

    <p v-if="summary.total > 0" class="pulse__summary sr-only">{{ summaryText }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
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
  --dur-state: 0.18s;
  --ease: ease;
  container-type: inline-size;
  background-image: radial-gradient(
    ellipse 85% 105% at top left,
    color-mix(in srgb, var(--studio-accent) 23%, var(--studio-accent-soft)),
    transparent
  );
}

.pulse__head {
  flex-wrap: wrap;
}

.pulse__ranges {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--r-control);
  background: var(--studio-line);
}

.pulse__range {
  padding: 5px 12px;
  border-radius: var(--r-control);
  color: var(--studio-ink-muted);
  font-size: var(--fs-label);
  transition:
    background-color var(--dur-state) var(--ease),
    color var(--dur-state) var(--ease);
}

/* 选中态除底色外还加粗：颜色之外留一条文字线索 */
.pulse__range--on {
  background: var(--studio-surface);
  box-shadow: var(--sd-panel);
  color: var(--c-ink);
  font-weight: 600;
}

.pulse__body {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(214px, 0.8fr) minmax(0, 1.25fr);
  gap: 18px;
  min-height: 216px;
}

.pulse__stats {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.pulse__total {
  display: flex;
  align-items: flex-start;
  margin-top: auto;
  gap: 6px;
  font-size: var(--fs-pulse);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.pulse__unit {
  padding-top: 9px;
  font-size: var(--fs-title);
  font-weight: 400;
  color: var(--studio-ink-muted);
}

.pulse__delta b {
  display: inline-block;
  padding: 2px 6px;
  border-radius: var(--r-pill);
  background: var(--studio-accent-soft);
  color: var(--studio-ink);
  margin-right: 6px;
}

.pulse__metrics {
  display: flex;
  gap: 24px;
  margin: 16px 0 auto;
  padding-top: 12px;
  border-top: 1px solid var(--studio-line);
}

.pulse__metric dd {
  margin: 2px 0 0;
  font-size: var(--fs-title);
  font-weight: 600;
}

.pulse__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.pulse__act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 84px;
  padding: 7px 10px;
  border: 1px solid var(--c-hairline);
  border-radius: var(--r-pill);
  background: var(--studio-surface);
  font-size: var(--fs-label);
  transition:
    border-color var(--dur-state) var(--ease),
    transform var(--dur-state) var(--ease);
}

.pulse__act--primary {
  background: var(--studio-ink);
  color: var(--studio-surface);
  box-shadow: var(--sd-panel);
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
  margin: 22px 8px 0;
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

  .pulse__chart {
    min-height: 180px;
    margin-top: 0;
  }
  .pulse__range {
    padding: 7px 9px;
  }
  .pulse__acts {
    margin-top: 18px;
  }
}
</style>
