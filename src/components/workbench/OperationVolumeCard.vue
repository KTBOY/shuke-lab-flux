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
      <li v-for="bucket in buckets" :key="bucket.start" class="volume__bar">
        <span class="volume__plot">
          <span class="volume__col" :style="{ height: `${columnHeight(bucket.count)}px` }"></span>
        </span>
        <span class="label tnum">{{ bucket.label }}</span>
        <span class="sr-only">{{ bucket.count }} {{ ui.unit }}</span>
      </li>
    </ul>

    <p class="label muted">{{ ui.caliber }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI } from '@/data/workbench'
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

const buckets = computed(() => snapshot.value.operationVolume.buckets)
const total = computed(() => snapshot.value.operationVolume.total)
const peak = computed(() => Math.max(1, ...buckets.value.map((bucket) => bucket.count)))

function columnHeight(count: number): number {
  return Math.max(MIN_COLUMN, Math.round((count / peak.value) * PLOT_HEIGHT))
}
</script>

<style scoped>
.volume {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 16px;
  container-type: inline-size;
}

.volume__total {
  font-size: var(--fs-title);
  font-weight: 500;
}

.volume__bars {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.volume__bar {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  text-align: center;
}

.volume__plot {
  display: flex;
  flex: 1;
  align-items: flex-end;
}

.volume__col {
  width: 100%;
  border-radius: 4px 4px 0 0;
  background: var(--studio-accent);
}

.volume__empty {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 76px;
}

/* 窄卡收成隔日标签：七列太挤时先保首尾与中间 */
@container (max-width: 380px) {
  .volume__bar:nth-child(even) .label {
    display: none;
  }
}
</style>
