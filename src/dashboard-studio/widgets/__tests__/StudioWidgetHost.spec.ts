import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import StudioWidgetHost from '@/dashboard-studio/widgets/StudioWidgetHost.vue'
import { studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'
import type { WidgetDefinition } from '@/dashboard-studio/widgets/widgetRegistry'
import { STUDIO_WIDGET_HOST_COPY } from '@/data/dashboardStudio'

const registeredTypes: string[] = []

const FakeWidget = defineComponent({
  name: 'FakeWidget',
  props: {
    config: { type: Object, required: true },
  },
  template: '<p class="fake-widget">{{ config.label }}</p>',
})

function registerWidget(type: string, loader: WidgetDefinition['loader']): void {
  studioWidgetRegistry.register({
    type,
    version: 1,
    title: type,
    loader,
    defaultLayout: { w: 4, h: 2 },
  })
  registeredTypes.push(type)
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

afterEach(() => {
  registeredTypes.forEach((type) => studioWidgetRegistry.unregister(type))
  registeredTypes.length = 0
  vi.clearAllMocks()
})

describe('StudioWidgetHost', () => {
  it('renders loading and then the registered widget', async () => {
    const request = deferred<typeof FakeWidget>()
    registerWidget('test-ready', () => request.promise)
    const wrapper = mount(StudioWidgetHost, {
      props: { type: 'test-ready', config: { label: 'Themes' } },
    })

    expect(wrapper.get('[role="status"]').text()).toContain(STUDIO_WIDGET_HOST_COPY.loading)

    request.resolve(FakeWidget)
    await flushPromises()

    expect(wrapper.get('.fake-widget').text()).toBe('Themes')
  })

  it('shows an error and retries the same loader', async () => {
    const loader = vi
      .fn<WidgetDefinition['loader']>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(FakeWidget)
    registerWidget('test-retry', loader)
    const wrapper = mount(StudioWidgetHost, {
      props: { type: 'test-retry', config: {} },
    })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain(STUDIO_WIDGET_HOST_COPY.error)
    expect(wrapper.get('button').text()).toBe(STUDIO_WIDGET_HOST_COPY.retry)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.find('.fake-widget').exists()).toBe(true)
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('shows a missing state for an unregistered widget type', () => {
    const wrapper = mount(StudioWidgetHost, {
      props: { type: 'test-missing', config: {} },
    })

    expect(wrapper.get('[role="status"]').text()).toContain(STUDIO_WIDGET_HOST_COPY.missing)
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
