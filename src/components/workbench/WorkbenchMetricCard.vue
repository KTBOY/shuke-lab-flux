<!--
 * @Author: zlc
 * @Description: 工作台指标卡 —— 两张侧卡共用这一个组件，配置里的 metric 决定口径与文案；
 *               大数字静态上屏（周期切换只滚主卡数字，动效预算留给主卡与折线）。
-->
<template>
  <section v-if="copy" class="panel metric">
    <header class="panel__head">
      <h2 class="panel__title">{{ copy.title }}</h2>
      <AppIcon
        class="metric__icon"
        :name="config.metric === 'api-calls' ? 'zap' : 'people'"
        :size="19"
      />
    </header>

    <p class="metric__value tnum">
      {{ formatCount(value) }}
      <span class="metric__unit">{{ copy.unit }}</span>
    </p>
    <p class="label muted">{{ value === 0 ? copy.empty : copy.caliber }}</p>
  </section>
</template>

<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI, isWorkbenchMetricId } from '@/data/workbench'
import { formatCount } from '@/data/workbenchStats'

defineOptions({ name: 'Workbench-MetricCard' })

interface Props {
  config: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), { config: () => ({}) })

const { snapshot } = useWorkbench()

/** 配置在进 store 之前已校验过，这里只做类型收窄 */
const copy = computed(() => {
  const metric = props.config.metric
  return isWorkbenchMetricId(metric) ? WORKBENCH_UI.metric[metric] : null
})

const value = computed(() =>
  props.config.metric === 'api-calls' ? snapshot.value.apiCalls : snapshot.value.onlineUsers,
)
</script>

<style scoped>
.metric .panel__head {
  color: var(--studio-ink-muted);
}
.metric__icon {
  color: var(--c-tick-mid);
}

.metric__value {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-block: auto;
  font-size: var(--fs-display);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.metric__unit {
  padding-top: 4px;
  font-size: var(--fs-title);
  font-weight: 400;
  color: var(--studio-ink-muted);
}
</style>
