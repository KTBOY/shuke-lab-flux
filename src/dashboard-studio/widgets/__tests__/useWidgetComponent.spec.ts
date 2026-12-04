import { effectScope, nextTick, ref } from 'vue'
import { defineComponent } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useWidgetComponent } from '@/dashboard-studio/widgets/useWidgetComponent'
import { WidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'
import type { WidgetDefinition } from '@/dashboard-studio/widgets/widgetRegistry'

const AlphaWidget = defineComponent({
  name: 'AlphaWidget',
  template: '<div>alpha</div>',
})
const BetaWidget = defineComponent({
  name: 'BetaWidget',
  template: '<div>beta</div>',
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function makeDefinition(type: string, loader: WidgetDefinition['loader']): WidgetDefinition {
  return {
    type,
    version: 1,
    title: type,
    loader,
    defaultLayout: { w: 4, h: 2 },
  }
}

describe('useWidgetComponent', () => {
  it('exposes loading then ready state', async () => {
    const registry = new WidgetRegistry()
    const request = deferred<typeof AlphaWidget>()
    registry.register(makeDefinition('alpha', () => request.promise))
    const scope = effectScope()
    const widget = scope.run(() => useWidgetComponent('alpha', registry))

    expect(widget?.status.value).toBe('loading')
    request.resolve(AlphaWidget)
    await request.promise
    await nextTick()

    expect(widget?.status.value).toBe('ready')
    expect(widget?.component.value).toBe(AlphaWidget)
    expect(widget?.error.value).toBeNull()
    scope.stop()
  })

  it('reports an error and can retry', async () => {
    const registry = new WidgetRegistry()
    const loader = vi
      .fn<WidgetDefinition['loader']>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(AlphaWidget)
    registry.register(makeDefinition('alpha', loader))
    const scope = effectScope()
    const widget = scope.run(() => useWidgetComponent('alpha', registry))

    await Promise.resolve()
    await nextTick()
    expect(widget?.status.value).toBe('error')
    expect(widget?.error.value).toBeInstanceOf(Error)

    await widget?.reload()
    expect(widget?.status.value).toBe('ready')
    expect(widget?.component.value).toBe(AlphaWidget)
    scope.stop()
  })

  it('shows missing for an unregistered type', () => {
    const registry = new WidgetRegistry()
    const scope = effectScope()
    const widget = scope.run(() => useWidgetComponent('missing', registry))

    expect(widget?.status.value).toBe('missing')
    expect(widget?.component.value).toBeNull()
    scope.stop()
  })

  it('ignores a stale request after the type changes', async () => {
    const registry = new WidgetRegistry()
    const alpha = deferred<typeof AlphaWidget>()
    const beta = deferred<typeof BetaWidget>()
    registry.register(makeDefinition('alpha', () => alpha.promise))
    registry.register(makeDefinition('beta', () => beta.promise))
    const type = ref('alpha')
    const scope = effectScope()
    const widget = scope.run(() => useWidgetComponent(type, registry))

    type.value = 'beta'
    await nextTick()
    beta.resolve(BetaWidget)
    await beta.promise
    await nextTick()
    alpha.resolve(AlphaWidget)
    await alpha.promise
    await nextTick()

    expect(widget?.status.value).toBe('ready')
    expect(widget?.component.value).toBe(BetaWidget)
    scope.stop()
  })

  it('does not write state after its scope is disposed', async () => {
    const registry = new WidgetRegistry()
    const request = deferred<typeof AlphaWidget>()
    registry.register(makeDefinition('alpha', () => request.promise))
    const scope = effectScope()
    const widget = scope.run(() => useWidgetComponent('alpha', registry))

    scope.stop()
    request.resolve(AlphaWidget)
    await request.promise
    await nextTick()

    expect(widget?.status.value).toBe('loading')
    expect(widget?.component.value).toBeNull()
  })
})
