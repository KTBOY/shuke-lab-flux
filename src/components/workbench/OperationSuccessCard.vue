<!--
 * @Author: zlc
 * @Description: 操作成功率卡 —— 沿用工时计时卡的表盘语言：外圈三档刻度 + 内圈进度环，
 *               中心保留精确读数，下方横排总量与成败；环按百分比一次性填充。
-->
<template>
  <section class="panel success">
    <header class="panel__head">
      <h2 class="panel__title">{{ ui.title }}</h2>
      <span class="label muted">{{ ui.caliber }}</span>
    </header>
    <div v-if="rate.percent !== null" class="success__body tnum">
      <div class="success__ring" :style="{ '--p': progress }">
        <span class="success__ticks" aria-hidden="true"></span>
        <span class="success__arc" aria-hidden="true"></span>
        <div class="success__center">
          <strong class="success__value">{{ rate.percent.toFixed(1) }}{{ ui.unit }}</strong>
          <span class="success__caption">{{ ui.caption }}</span>
        </div>
      </div>
      <dl class="success__readout">
        <div class="success__stat">
          <dt>{{ ui.count }}</dt>
          <dd>{{ rate.total }}</dd>
        </div>
        <div class="success__stat">
          <dt>{{ ui.ok }}</dt>
          <dd>{{ rate.ok }}</dd>
        </div>
        <div class="success__stat">
          <dt>{{ ui.failed }}</dt>
          <dd>{{ rate.total - rate.ok }}</dd>
        </div>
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
const progress = computed(() => rate.value.percent ?? 0)
</script>

<style scoped>
@property --success-p {
  syntax: '<number>';
  inherits: false;
  initial-value: 0;
}

.success {
  --dur-fill: 320ms;
  --ease: ease-out;
  --ring-size: clamp(148px, 54%, 204px);
  --ring-inset: 14px;
}

.success__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
}

.success__ring {
  position: relative;
  display: grid;
  flex: none;
  width: var(--ring-size);
  aspect-ratio: 1;
  place-items: center;
}

/* 三层叠出时钟表盘：象限 > 整点 > 分钟，刻度色走 --c-tick 三档令牌随主题翻转 */
.success__ticks {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    repeating-conic-gradient(var(--c-tick) 0 1.6deg, transparent 1.6deg 90deg),
    repeating-conic-gradient(var(--c-tick-mid) 0 1.1deg, transparent 1.1deg 30deg),
    repeating-conic-gradient(var(--c-tick-soft) 0 0.7deg, transparent 0.7deg 6deg);
  mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px));
}

.success__arc {
  --success-p: 0;
  position: absolute;
  inset: var(--ring-inset);
  border-radius: 50%;
  background: conic-gradient(var(--c-accent-deep) calc(var(--success-p) * 1%), var(--c-line) 0);
  mask: radial-gradient(farthest-side, transparent calc(100% - 9px), #000 calc(100% - 8px));
  animation: success-fill var(--dur-fill) var(--ease) both;
}

.success__center {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.success__value {
  font-size: var(--fs-metric);
  font-weight: 300;
  letter-spacing: 0.01em;
  line-height: 1;
  white-space: nowrap;
}

.success__caption {
  font-size: var(--fs-mini);
  color: var(--c-ink-3);
}

.success__readout {
  display: flex;
  justify-content: space-evenly;
  width: 100%;
  margin: 0;
  gap: 8px;
}

.success__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.success__stat dt {
  font-size: var(--fs-label);
  color: var(--studio-ink-muted);
}

.success__stat dd {
  margin: 0;
  color: var(--studio-ink);
  font-size: var(--fs-title);
  font-weight: 600;
}

@keyframes success-fill {
  from {
    --success-p: 0;
  }
  to {
    --success-p: var(--p);
  }
}
</style>
