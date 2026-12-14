<!--
 * @Author: zlc
 * @Description: 操作成功率卡，60 个刻度标示占比，中心保留精确读数。
-->
<template>
  <section class="panel success">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="label muted">{{ ui.caliber }}</span>
    </header>
    <div v-if="rate.percent !== null" class="success__body tnum">
      <div class="success__dial">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path
            v-for="i in 60"
            :key="i"
            pathLength="1"
            :class="{ 'success__tick--on': i <= Math.round(rate.percent * 0.6) }"
            :d="i % 5 ? 'M50 4V12' : 'M50 2V14'"
            :transform="`rotate(${(i - 1) * 6} 50 50)`"
          />
        </svg>
        <strong>{{ rate.percent.toFixed(1) }}{{ ui.unit }}</strong>
      </div>
      <dl class="success__readout">
        <dt>{{ ui.count }}</dt>
        <dd>{{ rate.total }}</dd>
        <dt>{{ ui.ok }}</dt>
        <dd>{{ rate.ok }}</dd>
        <dt>{{ ui.failed }}</dt>
        <dd>{{ rate.total - rate.ok }}</dd>
      </dl>
    </div>
    <p v-else class="muted">{{ ui.empty }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI } from '@/data/workbench'

defineOptions({ name: 'Workbench-OperationSuccessCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

withDefaults(defineProps<Props>(), { config: () => ({}) })

const ui = WORKBENCH_UI.operationSuccess
const { snapshot } = useWorkbench()

const rate = computed(() => snapshot.value.operationSuccess)
</script>

<style scoped>
.success {
  --dur-fill: 320ms;
  --ease: ease-out;
}
.success__body {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  flex: 1;
  gap: 16px;
}
.success__dial {
  display: grid;
  width: min(58%, 138px);
  place-items: center;
  font-size: var(--fs-metric);
}
.success__dial > * {
  grid-area: 1/1;
}
.success__dial svg {
  width: 100%;
  stroke: var(--studio-line);
  stroke-width: 1.7;
}
@keyframes tick-fill {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
.success__tick--on {
  stroke-dasharray: 1;
  animation: tick-fill var(--dur-fill) var(--ease) both;
  stroke: color-mix(in srgb, var(--studio-accent-strong) 85%, var(--studio-ink));
}
.success__readout {
  margin: 0;
  font-size: var(--fs-label);
  color: var(--studio-ink-muted);
}
.success__readout dd {
  margin: 0 0 6px;
  color: var(--studio-ink);
  font-size: var(--fs-title);
  font-weight: 600;
}
</style>
