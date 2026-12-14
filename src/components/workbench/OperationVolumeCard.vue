<!--
 * @Author: zlc
 * @Description: 近 7 天操作量卡 —— 七个自然日一列柱条，柱高与标签都来自数据层的日桶；
 *               柱高用固定绘图高度换算成像素，窄卡由容器查询收掉隔日标签。
-->
<template>
  <section class="panel volume">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="volume__total tnum">{{ formatCount(total) }} {{ ui.unit }}</span>
    </header>

    <p v-if="total === 0" class="volume__empty muted">{{ ui.empty }}</p>
    <ul v-else class="volume__bars">
      <li v-for="bucket in buckets" :key="bucket.start">
        <button
          class="volume__bar"
          type="button"
          :aria-label="describe(bucket)"
          @focus="active = bucket"
          @pointerenter="active = bucket"
          @click="active = bucket"
          @blur="active = null"
          @pointerleave="active = null"
        >
          <span class="volume__plot">
            <span class="volume__col" :style="{ height: columnHeight(bucket.count) + 'px' }">
              <span
                class="volume__failed"
                :style="{ height: (bucket.count ? (bucket.failed / bucket.count) * 100 : 0) + '%' }"
              ></span>
            </span>
          </span>
          <span class="label tnum">{{ bucket.label }}</span>
        </button>
      </li>
    </ul>

    <p v-if="total" class="volume__legend label muted" aria-live="polite">
      <template v-if="active === null"
        ><span class="volume__key"></span><span class="volume__key volume__failed"></span
        >{{ ui.legend }}</template
      >
      <template v-else>{{ describe(active) }}</template>
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import type { OperationBucket } from '@/data/workbenchStats'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import { formatCount } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-OperationVolumeCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

/** 绘图高度（像素）：柱高按它换算，卡片高度变化时柱形比例不变 */
const PLOT_HEIGHT = 76
/** 零条目的日子也留一条底线，七列才看得出「有这一天」 */
const MIN_COLUMN = 2

const ui = WORKBENCH_UI.operationVolume
const { snapshot } = useWorkbench()

const active = ref<OperationBucket | null>(null)
function describe(bucket: OperationBucket): string {
  return fillWorkbenchText(ui.breakdown, {
    date: bucket.label,
    ok: bucket.count - bucket.failed,
    failed: bucket.failed,
  })
}

const buckets = computed(() => snapshot.value.operationVolume.buckets)
const total = computed(() => snapshot.value.operationVolume.total)
const peak = computed(() => Math.max(1, ...buckets.value.map((bucket) => bucket.count)))

function columnHeight(count: number): number {
  return Math.max(MIN_COLUMN, Math.round((count / peak.value) * PLOT_HEIGHT))
}
</script>

<style scoped>
.volume {
  container-type: inline-size;
}

.volume__total {
  font-size: var(--fs-body);
  color: var(--studio-ink-muted);
  font-weight: 500;
}

.volume__bars {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  border-top: 1px solid var(--studio-line);
  padding-top: 8px;
}

.volume__bar {
  height: 100%;
  width: 100%;
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  text-align: center;
}

.volume__plot {
  width: 100%;
  display: flex;
  flex: 1;
  align-items: flex-end;
}

.volume__col {
  width: 100%;
  overflow: hidden;
  border-radius: var(--r-control) var(--r-control) 0 0;
  background: var(--c-tick-soft);
}
.volume__bars li:last-child .volume__col {
  background-image: repeating-linear-gradient(
    -45deg,
    transparent 0 3px,
    var(--studio-line) 3px 5px
  );
}
.volume__bar:is(:hover, :focus) .volume__col {
  background-color: var(--studio-accent);
}
.volume__legend {
  display: flex;
  gap: 4px;
  align-items: center;
}
.volume__key {
  width: 9px;
  height: 9px;
  background: var(--c-tick-soft);
}
.volume__failed {
  display: block;
  background: var(--c-series-red);
}
.volume__empty {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 76px;
}

/* 窄卡收成隔日标签：七列太挤时先保首尾与中间 */
@container (max-width: 380px) {
  .volume__bars li:nth-child(even) .label {
    visibility: hidden;
  }
}
</style>
