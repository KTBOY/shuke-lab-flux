<template>
  <div class="studio-widget-host">
    <component :is="component" v-if="status === 'ready' && component" :config="config" />

    <div v-else-if="status === 'error'" class="panel studio-widget-host__state" role="alert">
      <p class="studio-widget-host__message">{{ STUDIO_WIDGET_HOST_COPY.error }}</p>
      <p v-if="errorMessage" class="studio-widget-host__detail">{{ errorMessage }}</p>
      <button type="button" class="studio-widget-host__retry" @click="reload">
        {{ STUDIO_WIDGET_HOST_COPY.retry }}
      </button>
    </div>

    <div v-else class="panel studio-widget-host__state" role="status" aria-live="polite">
      <p class="studio-widget-host__message">
        {{
          status === 'missing' ? STUDIO_WIDGET_HOST_COPY.missing : STUDIO_WIDGET_HOST_COPY.loading
        }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useWidgetComponent } from '@/dashboard-studio/widgets/useWidgetComponent'
import { STUDIO_WIDGET_HOST_COPY } from '@/data/dashboardStudio'

defineOptions({ name: 'DashboardStudio-WidgetHost' })

interface Props {
  type: string
  config?: Readonly<Record<string, unknown>>
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
})

const { component, status, error, reload } = useWidgetComponent(() => props.type)

const errorMessage = computed(() => (error.value instanceof Error ? error.value.message : ''))
</script>

<style scoped>
.studio-widget-host {
  min-width: 0;
}

.studio-widget-host__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
}

.studio-widget-host__message {
  color: var(--c-ink-2);
  font-size: var(--fs-body);
}

.studio-widget-host__detail {
  max-width: 100%;
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
  overflow-wrap: anywhere;
}

.studio-widget-host__retry {
  padding: 6px 14px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  box-shadow: var(--sd-float);
  color: var(--c-ink);
  font-size: var(--fs-label);
  transition:
    border-color 0.16s ease,
    transform 0.18s ease;
}

.studio-widget-host__retry:hover {
  border-color: var(--c-line-dash);
  transform: translateY(-1px);
}

.studio-widget-host__retry:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}
</style>
