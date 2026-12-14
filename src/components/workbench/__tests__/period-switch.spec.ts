/**
 * @Author: zlc
 * @Description: 周期切换单测 —— 选中态只由 aria-pressed 与 --on 类承载，
 *               连续快速切换后读数停在最后一次选择，同档重选不产生新请求，空数据直接进可读空状态。
 */
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoginPulseCard from '@/components/workbench/LoginPulseCard.vue'
import { createWorkbench, provideWorkbench } from '@/composables/useWorkbench'
import type { WorkbenchContext } from '@/composables/useWorkbench'
import { WORKBENCH_UI } from '@/data/workbench'
import type { WorkbenchSource } from '@/data/workbench'

let mounted: VueWrapper | null = null

function mountCard(source?: WorkbenchSource) {
  const workbench: WorkbenchContext = createWorkbench(source ? { source } : {})
  const Host = defineComponent({
    setup() {
      provideWorkbench(workbench)
      return () => h(LoginPulseCard, { config: {} })
    },
  })
  mounted = mount(Host, { attachTo: document.body })
  return { wrapper: mounted, workbench }
}

function rangeButtons(wrapper: VueWrapper) {
  return wrapper.findAll('.pulse__range')
}

afterEach(() => {
  mounted?.unmount()
  mounted = null
  vi.useRealTimers()
})

describe('LoginPulseCard 周期切换', () => {
  it('初始选中 24 小时：三个分段按钮只有一个 aria-pressed 为真', () => {
    const { wrapper } = mountCard()
    const buttons = rangeButtons(wrapper)

    expect(buttons).toHaveLength(3)
    expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
    ])
    expect(buttons[0].classes()).toContain('pulse__range--on')
    expect(buttons[1].classes()).not.toContain('pulse__range--on')
    expect(wrapper.get('.pulse__ranges').attributes('role')).toBe('group')
    expect(wrapper.get('.pulse__ranges').attributes('aria-label')).toBe(
      WORKBENCH_UI.pulse.rangeLabel,
    )
  })

  it('分段按钮是真按钮，键盘可直接聚焦操作', () => {
    const { wrapper } = mountCard()
    const buttons = rangeButtons(wrapper)

    for (const button of buttons) {
      expect(button.element.tagName).toBe('BUTTON')
      expect(button.attributes('type')).toBe('button')
      expect(button.attributes('tabindex')).toBeUndefined()
      expect(button.attributes('disabled')).toBeUndefined()
    }
  })

  it('切到 7 天与 30 天：选中态、读数、摘要与折线桶数一起换', async () => {
    const { wrapper, workbench } = mountCard()

    await rangeButtons(wrapper)[1].trigger('click')
    await flushPromises()

    expect(workbench.rangeId.value).toBe('7d')
    expect(rangeButtons(wrapper)[1].attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.pulse__total .sr-only').text()).toBe('290')
    expect(wrapper.get('.pulse__summary').text()).toContain('近 7 天 共 290 次登录')
    expect(wrapper.findAll('.chart__plot')).toHaveLength(1)

    await rangeButtons(wrapper)[2].trigger('click')
    await flushPromises()

    expect(workbench.rangeId.value).toBe('30d')
    expect(wrapper.get('.pulse__total .sr-only').text()).toBe('750')
    expect(wrapper.get('.pulse__summary').text()).toContain('近 30 天 共 750 次登录')
  })

  it('每档折线穿过实际计数，键盘读数与末点一致', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const { wrapper, workbench } = mountCard()
    for (const button of rangeButtons(wrapper)) {
      await button.trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(850)
      const { buckets } = workbench.snapshot.value.pulse
      const max = Number(wrapper.get('.chart__guide').text())
      const path = wrapper.get('.chart__line').attributes('d') ?? ''
      const coords = [...path.matchAll(/[ML]([\d.]+) ([\d.-]+)/g)]
      expect(coords.length).toBeGreaterThanOrEqual(buckets.length)
      for (const [, , y] of coords) {
        expect(Number(y)).toBeGreaterThanOrEqual(0)
        expect(Number(y)).toBeLessThanOrEqual(100)
      }
      buckets.forEach((bucket, i) => {
        const x = ((i * 100) / (buckets.length - 1)).toFixed(2)
        const point = coords.find(([, left]) => left === x)
        expect(Number(point?.[2])).toBeCloseTo(100 - (bucket.count * 100) / max, 1)
      })
      expect(wrapper.findAll('.chart__dot')).toHaveLength(buckets.length === 7 ? 7 : 1)
      await wrapper.get('.chart__plot').trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.get('.chart__foot').text()).toContain(buckets[buckets.length - 1].label)
      expect(wrapper.get('.chart__cursor').element.getAttribute('style')).toContain('left: 100%')
    }
  })

  it('连续快速切换：读数停在最后一次选择，忙状态收尾', async () => {
    const { wrapper, workbench } = mountCard()
    const buttons = rangeButtons(wrapper)

    await buttons[1].trigger('click')
    await buttons[2].trigger('click')
    await buttons[0].trigger('click')
    await flushPromises()

    expect(workbench.rangeId.value).toBe('24h')
    expect(workbench.snapshot.value.rangeId).toBe('24h')
    expect(workbench.snapshot.value.pulse.total).toBe(66)
    expect(workbench.refreshing.value).toBe(false)
    expect(buttons[0].attributes('aria-pressed')).toBe('true')
  })

  it('同档重选不产生新请求：快照引用与忙状态都不动', async () => {
    const { wrapper, workbench } = mountCard()
    const before = workbench.snapshot.value

    await rangeButtons(wrapper)[0].trigger('click')
    await flushPromises()

    expect(workbench.snapshot.value).toBe(before)
    expect(workbench.refreshing.value).toBe(false)
    expect(workbench.refreshedAt.value).toBe(0)
  })

  it('空数据：折线换成可读空状态，环比写「无可比周期」', () => {
    const { wrapper } = mountCard({ loginEvents: [], operationEvents: [], dataScopes: [] })

    expect(wrapper.find('.pulse__empty').text()).toBe(WORKBENCH_UI.pulse.empty)
    expect(wrapper.find('.chart__plot').exists()).toBe(false)
    expect(wrapper.get('.pulse__delta').text()).toContain(WORKBENCH_UI.pulse.deltaUnavailable)
  })
})
