/**
 * @Author: zlc
 * @Description: 口径触发器的可访问性与收尾 —— 可访问名、展开态、aria-controls 指向真实面板，
 *               键盘与面板外按下可关闭，卸载时摘掉全局监听
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MetricProvenance from '@/components/dashboard/MetricProvenance.vue'
import { ONBOARDING_PROVENANCE, PROGRESS_PROVENANCE } from '@/data/dashboard'

const { items, shared } = PROGRESS_PROVENANCE
const item = items.total

let wrapper: { unmount: () => void } | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountTrigger() {
  const mounted = mount(MetricProvenance, { props: { item, shared }, attachTo: document.body })
  wrapper = mounted
  const trigger = mounted.get('button.prov__trigger')
  const panel = document.getElementById(String(trigger.attributes('aria-controls')))
  return { trigger, panel }
}

describe('MetricProvenance', () => {
  it('触发器是可聚焦按钮，带可访问名与折叠态', () => {
    const { trigger, panel } = mountTrigger()
    expect(trigger.element.tagName).toBe('BUTTON')
    expect(trigger.attributes('type')).toBe('button')
    expect(trigger.attributes('aria-label')).toBe(item.ariaLabel)
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(panel).not.toBeNull()
    expect(panel?.style.display).toBe('none')
  })

  it('点击展开：面板可见并接管焦点；再点收起：焦点回到触发器', async () => {
    const { trigger, panel } = mountTrigger()

    await trigger.trigger('click')
    await nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(panel?.style.display).not.toBe('none')
    expect(document.activeElement).toBe(panel)

    await trigger.trigger('click')
    await nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger.element)
  })

  it('Escape 关闭并把焦点还给触发器', async () => {
    const { trigger } = mountTrigger()
    await trigger.trigger('click')
    await nextTick()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger.element)
  })

  it('面板内按下不关闭，面板外按下关闭', async () => {
    const { trigger, panel } = mountTrigger()
    await trigger.trigger('click')
    await nextTick()

    panel?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('true')

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('false')
  })

  it('面板写入口径说明、输入项、计算式与数据状态', async () => {
    const { trigger, panel } = mountTrigger()
    await trigger.trigger('click')
    const text = panel?.textContent ?? ''

    expect(text).toContain(item.title)
    expect(text).toContain(item.note)
    expect(text).toContain(item.formula)
    expect(text).toContain(shared.status)
    for (const input of item.inputs) {
      expect(text).toContain(input.label)
      expect(text).toContain(input.value)
    }
  })

  it('卸载时摘掉全局监听', async () => {
    const remove = vi.spyOn(document, 'removeEventListener')
    const { trigger } = mountTrigger()
    await trigger.trigger('click')

    wrapper?.unmount()
    wrapper = null
    const events = remove.mock.calls.map(([type]) => type)
    expect(events).toContain('pointerdown')
    expect(events).toContain('keydown')
    remove.mockRestore()
  })

  it('vars 填掉实时读数的占位符，inputVars 按行给状态', async () => {
    const mounted = mount(MetricProvenance, {
      props: {
        item: ONBOARDING_PROVENANCE.items.rate,
        shared: ONBOARDING_PROVENANCE.shared,
        vars: { rate: 40, done: 2, total: 5 },
        inputVars: (input: { label: string }) => ({
          state: input.label === '入职面试' ? '已完成' : '未完成',
        }),
      },
      attachTo: document.body,
    })
    wrapper = mounted

    await mounted.get('button.prov__trigger').trigger('click')
    const panel = document.getElementById(
      String(mounted.get('button.prov__trigger').attributes('aria-controls')),
    )
    const text = (panel?.textContent ?? '').replace(/\s+/g, '')

    expect(text).toContain('40%')
    expect(text).toContain('2÷5=40%')
    expect(text).not.toContain('{rate}')
    expect(text).not.toContain('{state}')
    expect(text).toContain('入职面试已完成')
  })

  it('缺值的占位符留空，不静默回退成 0', async () => {
    const mounted = mount(MetricProvenance, {
      props: {
        item: ONBOARDING_PROVENANCE.items.rate,
        shared: ONBOARDING_PROVENANCE.shared,
        vars: { rate: 40 },
      },
      attachTo: document.body,
    })
    wrapper = mounted

    await mounted.get('button.prov__trigger').trigger('click')
    const panel = document.getElementById(
      String(mounted.get('button.prov__trigger').attributes('aria-controls')),
    )
    const text = (panel?.textContent ?? '').replace(/\s+/g, '')
    expect(text).toContain('÷=40%')
    expect(text).not.toContain('0÷')
  })

  it('深色卡上的触发器带深色修饰类', () => {
    const mounted = mount(MetricProvenance, {
      props: { item, shared, tone: 'dark' as const },
      attachTo: document.body,
    })
    wrapper = mounted
    expect(mounted.get('button.prov__trigger').classes()).toContain('prov__trigger--dark')
  })
})
