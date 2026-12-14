<!--
 * @Author: zlc
 * @Description: 数据权限分布卡 —— 按演示映射聚合的人数与占比，水平条带标签与数值；
 *               分母是映射里的去重人数，条长按占比铺满轨道。
-->
<template>
  <section class="panel scope">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="label muted">{{ caliberText }}</span>
    </header>

    <p v-if="users === 0" class="scope__empty muted">{{ ui.empty }}</p>
    <ul v-else class="scope__rows">
      <li v-for="row in rows" :key="row.scope" class="scope__row">
        <span class="label">{{ row.label }}</span>
        <span class="scope__track">
          <span class="scope__fill" :style="{ width: `${row.percent}%` }"></span>
        </span>
        <span class="scope__value tnum"
          >{{ row.users }} {{ ui.unit }} · {{ Math.round(row.percent) }}%</span
        >
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'

defineOptions({ name: 'Workbench-DataScopeCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

const ui = WORKBENCH_UI.dataScope
const { snapshot } = useWorkbench()

const rows = computed(() => snapshot.value.dataScopes)
const users = computed(() => snapshot.value.dataScopeUsers)
const caliberText = computed(() => fillWorkbenchText(ui.caliber, { total: users.value }))
</script>

<style scoped>
.scope__rows {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
}

.scope__row {
  display: grid;
  grid-template-columns: 6em minmax(0, 1fr) 7em;
  font-size: var(--fs-label);
  align-items: center;
  gap: 8px;
}

.scope__track {
  height: 6px;
  border-radius: var(--r-pill);
  background: var(--studio-line);
}

.scope__fill {
  display: block;
  height: 100%;
  border-radius: var(--r-pill);
  background: var(--studio-accent-strong);
}

.scope__row:nth-child(2) .scope__fill {
  background: var(--c-series-blue);
}
.scope__row:nth-child(3) .scope__fill {
  background: var(--c-series-violet);
}
.scope__row:nth-child(4) .scope__fill {
  background: var(--c-series-red);
}
.scope__row:nth-child(5) .scope__fill {
  background: var(--c-series-green);
}

.scope__value {
  text-align: right;
  white-space: nowrap;
}

.scope__empty {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 76px;
}
</style>
