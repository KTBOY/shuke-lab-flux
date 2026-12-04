import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import { WidgetRegistry, studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'
import type { WidgetDefinition } from '@/dashboard-studio/widgets/widgetRegistry'

const FakeWidget = defineComponent({
  template: '<div>fake</div>',
})

function makeDefinition(type = 'metric'): WidgetDefinition {
  return {
    type,
    version: 1,
    title: 'Metric',
    loader: async () => FakeWidget,
    defaultLayout: { w: 4, h: 2, minW: 2, minH: 1 },
  }
}

describe('WidgetRegistry', () => {
  it('registers, lists and removes a widget definition', () => {
    const registry = new WidgetRegistry()
    const definition = makeDefinition()

    registry.register(definition)
    expect(registry.get('metric')).toEqual(definition)
    expect(registry.list().map((item) => item.type)).toEqual(['metric'])
    expect(registry.unregister('metric')).toBe(true)
    expect(registry.get('metric')).toBeUndefined()
    expect(registry.unregister('metric')).toBe(false)
  })

  it('rejects duplicate types unless replace is explicit', () => {
    const registry = new WidgetRegistry()
    registry.register(makeDefinition())

    expect(() => registry.register({ ...makeDefinition(), title: 'Duplicate' })).toThrow(
      /already registered/,
    )
    expect(() =>
      registry.register({ ...makeDefinition(), title: 'Replacement' }, { replace: true }),
    ).not.toThrow()
    expect(registry.get('metric')?.title).toBe('Replacement')
  })

  it.each([
    [{ ...makeDefinition(), type: '' }, /type/],
    [{ ...makeDefinition(), version: 0 }, /version/],
    [{ ...makeDefinition(), title: ' ' }, /title/],
    [{ ...makeDefinition(), loader: null as unknown as WidgetDefinition['loader'] }, /loader/],
    [{ ...makeDefinition(), defaultLayout: { w: 0, h: 2 } }, /layout/i],
    [{ ...makeDefinition(), defaultLayout: { w: 2, h: 0 } }, /layout/i],
    [{ ...makeDefinition(), defaultLayout: { w: 2, h: 2, minW: 0 } }, /layout/i],
  ])('rejects invalid widget configuration', (definition, expected) => {
    const registry = new WidgetRegistry()

    expect(() => registry.register(definition)).toThrow(expected)
  })

  it('keeps its own copy of the default layout', () => {
    const registry = new WidgetRegistry()
    const layout = { w: 4, h: 2, minW: 2, minH: 1 }
    const definition: WidgetDefinition = {
      ...makeDefinition(),
      defaultLayout: layout,
    }
    registry.register(definition)

    layout.w = 12

    expect(registry.get('metric')?.defaultLayout.w).toBe(4)
  })

  it('starts the singleton without production widgets', () => {
    expect(studioWidgetRegistry.list()).toEqual([])
  })
})
