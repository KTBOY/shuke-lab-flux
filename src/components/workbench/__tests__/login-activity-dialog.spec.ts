/**
 * @Author: zlc
 * @Description: 登录明细对话框单测 —— 打开时取一份稳定快照（范围、总数、记录），
 *               翻页与关闭都读这份快照；焦点进面板、Tab 在面板内循环、Esc 与关闭按钮可关，
 *               关闭后焦点回到触发按钮；空范围给可读提示而不是空表格。
 */
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import LoginActivityDialog from '@/components/workbench/LoginActivityDialog.vue'
import { createWorkbench, provideWorkbench } from '@/composables/useWorkbench'
import type { WorkbenchContext } from '@/composables/useWorkbench'
import { WORKBENCH_UI } from '@/data/workbench'
import type { WorkbenchSource } from '@/data/workbench'

const PAGE_SIZE = 15

let mounted: VueWrapper | null = null

function mountDialog(source?: WorkbenchSource) {
  const workbench: WorkbenchContext = createWorkbench(source ? { source } : {})
  const Host = defineComponent({
    setup() {
      provideWorkbench(workbench)
      return () => [
        h('button', { class: 'trigger', type: 'button', onClick: workbench.openLog }, '打开明细'),
        h(LoginActivityDialog),
      ]
    },
  })
  mounted = mount(Host, { attachTo: document.body })
  return { wrapper: mounted, workbench }
}

function panel(): HTMLElement {
  const element = document.querySelector<HTMLElement>('.log__panel')
  if (!element) throw new Error('面板没挂上，用例前提不成立')
  return element
}

function rows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.log__table tbody tr'))
}

function subtitle(): string {
  return panel().querySelector('.log__head .label')?.textContent ?? ''
}

function pageText(): string {
  return panel().querySelector('.log__pager .label')?.textContent ?? ''
}

function pageButtons(): HTMLButtonElement[] {
  return Array.from(panel().querySelectorAll<HTMLButtonElement>('.log__page'))
}

async function openFromTrigger(wrapper: VueWrapper): Promise<HTMLButtonElement> {
  const trigger = wrapper.get<HTMLButtonElement>('button.trigger')
  trigger.element.focus()
  await trigger.trigger('click')
  await flushPromises()
  return trigger.element
}

afterEach(() => {
  mounted?.unmount()
  mounted = null
})

describe('LoginActivityDialog', () => {
  it('打开时焦点进面板，表格按时间倒序每页 15 条', async () => {
    const { wrapper } = mountDialog()

    await openFromTrigger(wrapper)

    expect(document.querySelector('.log')?.classList.contains('log--open')).toBe(true)
    expect(document.activeElement).toBe(panel())
    expect(rows()).toHaveLength(PAGE_SIZE)
    expect(subtitle()).toBe('24 小时 · 共 66 条')
    expect(pageText()).toBe('第 1 / 5 页')
    expect(panel().querySelectorAll('th')).toHaveLength(WORKBENCH_UI.log.columns.length)
  })

  it('翻页：首页上一页禁用，末页下一页禁用，末页只剩下的几条', async () => {
    const { wrapper } = mountDialog()
    await openFromTrigger(wrapper)

    const [prev, next] = pageButtons()
    expect(prev.disabled).toBe(true)
    expect(next.disabled).toBe(false)

    const firstRow = rows()[0].textContent
    await next.click()
    await flushPromises()

    expect(pageText()).toBe('第 2 / 5 页')
    expect(rows()).toHaveLength(PAGE_SIZE)
    expect(rows()[0].textContent).not.toBe(firstRow)

    for (let step = 0; step < 3; step += 1) {
      await pageButtons()[1].click()
      await flushPromises()
    }

    expect(pageText()).toBe('第 5 / 5 页')
    expect(rows()).toHaveLength(66 - 4 * PAGE_SIZE)
    expect(pageButtons()[1].disabled).toBe(true)
  })

  it('打开期间切范围不换表：翻页与关闭都读打开时那份快照', async () => {
    const { wrapper, workbench } = mountDialog()
    await openFromTrigger(wrapper)
    const before = rows()[0].textContent

    workbench.selectRange('7d')
    await flushPromises()

    expect(workbench.rangeId.value).toBe('7d')
    expect(subtitle()).toBe('24 小时 · 共 66 条')
    expect(rows()[0].textContent).toBe(before)
  })

  it('关闭后重开仍是当前范围：7 天状态下总条数为 290', async () => {
    const { wrapper, workbench } = mountDialog()
    workbench.selectRange('7d')
    await flushPromises()

    const trigger = await openFromTrigger(wrapper)
    expect(subtitle()).toBe('7 天 · 共 290 条')

    await wrapper.get('button.trigger').trigger('click')
    await flushPromises()
    workbench.closeLog()
    await flushPromises()

    trigger.focus()
    await wrapper.get('button.trigger').trigger('click')
    await flushPromises()

    expect(subtitle()).toBe('7 天 · 共 290 条')
    expect(workbench.rangeId.value).toBe('7d')
  })

  it('Esc 关闭后焦点回到触发按钮', async () => {
    const { wrapper } = mountDialog()
    const trigger = await openFromTrigger(wrapper)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()

    expect(document.querySelector('.log')?.classList.contains('log--open')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('关闭按钮关闭后焦点回到触发按钮', async () => {
    const { wrapper } = mountDialog()
    const trigger = await openFromTrigger(wrapper)

    panel().querySelector<HTMLButtonElement>('.log__close')?.click()
    await flushPromises()

    expect(document.querySelector('.log')?.classList.contains('log--open')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('Tab 只在面板内循环，焦点不会跑到被遮住的卡片后面', async () => {
    const { wrapper } = mountDialog()
    await openFromTrigger(wrapper)

    const close = panel().querySelector<HTMLButtonElement>('.log__close')
    const [, next] = pageButtons()
    if (!close) throw new Error('缺关闭按钮，用例前提不成立')

    next.focus()
    panel().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement).toBe(close)

    panel().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
    )
    expect(document.activeElement).toBe(next)
  })

  it('空范围：给可读提示，不出表格与翻页器', async () => {
    const { wrapper } = mountDialog({ loginEvents: [], operationEvents: [], dataScopes: [] })

    await openFromTrigger(wrapper)

    expect(panel().querySelector('.log__empty')?.textContent).toBe(WORKBENCH_UI.log.empty)
    expect(rows()).toHaveLength(0)
    expect(pageButtons()).toHaveLength(0)
  })
})
