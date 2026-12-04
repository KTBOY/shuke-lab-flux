import { computed, onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'
import type { Component, ComputedRef, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { studioWidgetRegistry, WidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'
import type { WidgetDefinition } from '@/dashboard-studio/widgets/widgetRegistry'

export type WidgetComponentStatus = 'missing' | 'loading' | 'ready' | 'error'

export interface UseWidgetComponentResult {
  component: ShallowRef<Component | null>
  definition: ComputedRef<WidgetDefinition | undefined>
  status: Ref<WidgetComponentStatus>
  error: Ref<unknown>
  reload: () => Promise<void>
}

export function useWidgetComponent(
  type: MaybeRefOrGetter<string>,
  registry: WidgetRegistry = studioWidgetRegistry,
): UseWidgetComponentResult {
  const component = shallowRef<Component | null>(null)
  const status = ref<WidgetComponentStatus>('missing')
  const error = shallowRef<unknown>(null)
  const definition = computed(() => registry.get(toValue(type)))

  let requestId = 0
  let disposed = false

  async function load(): Promise<void> {
    const id = ++requestId
    const current = definition.value

    component.value = null
    error.value = null

    if (!current) {
      status.value = 'missing'
      return
    }

    status.value = 'loading'
    try {
      const loaded = await current.loader()
      if (disposed || id !== requestId) return
      component.value = loaded
      status.value = 'ready'
    } catch (caught) {
      if (disposed || id !== requestId) return
      error.value = caught
      status.value = 'error'
    }
  }

  watch(definition, () => void load(), { immediate: true })

  onScopeDispose(() => {
    disposed = true
    requestId += 1
  })

  return {
    component,
    definition,
    status,
    error,
    reload: load,
  }
}
