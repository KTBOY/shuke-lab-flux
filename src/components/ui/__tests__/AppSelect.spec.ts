import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import AppSelect from '@/components/ui/AppSelect.vue'
import type { SelectOption } from '@/components/ui/select'

const OPTIONS: readonly SelectOption<string>[] = [
  { value: 'studio', label: 'FLUX 工作室' },
  { value: 'platform', label: '平台组' },
]

let mounted: VueWrapper | null = null

function mountSelect(props: Record<string, unknown> = {}) {
  mounted = mount(AppSelect, {
    attachTo: document.body,
    props: { modelValue: 'studio', options: OPTIONS, ...props },
  })
  return mounted
}

function menuOptions(): HTMLElement[] {
  return Array.from(document.body.querySelectorAll<HTMLElement>('.app-select__option'))
}

afterEach(() => {
  mounted?.unmount()
  mounted = null
  document.body.replaceChildren()
})

describe('AppSelect 基础下拉组件', () => {
  it('展示当前选中项与占位符，并带 combobox 语义', () => {
    const view = mountSelect()
    const button = view.get('button.app-select')
    expect(button.text()).toContain('FLUX 工作室')
    expect(button.attributes('role')).toBe('combobox')
    expect(button.attributes('aria-haspopup')).toBe('listbox')
    expect(button.attributes('aria-expanded')).toBe('false')
    view.unmount()

    const empty = mountSelect({ modelValue: '', placeholder: '请选择部门' })
    expect(empty.get('.app-select__value').text()).toBe('请选择部门')
    expect(empty.get('.app-select__value').classes()).toContain('app-select__value--placeholder')
  })

  it('点击展开列表，选中项带勾选标记，点选后回传值与事件并收起', async () => {
    const view = mountSelect()
    const button = view.get('button.app-select')
    await button.trigger('click')

    expect(button.attributes('aria-expanded')).toBe('true')
    const list = document.body.querySelector('.app-select__menu')
    expect(list?.getAttribute('role')).toBe('listbox')
    expect(button.attributes('aria-controls')).toBe(list?.id)
    const options = menuOptions()
    expect(options).toHaveLength(2)
    expect(options[0].getAttribute('aria-selected')).toBe('true')
    expect(options[0].querySelector('.app-select__check')).not.toBeNull()
    expect(options[1].getAttribute('aria-selected')).toBe('false')

    options[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(view.emitted('update:modelValue')?.[0]).toEqual(['platform'])
    expect(view.emitted('change')?.[0]).toEqual(['platform'])
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.body.querySelector('.app-select__menu')).toBeNull()
  })

  it('键盘方向键移动、Enter 确认，点击触发器与 Esc 可收起', async () => {
    const view = mountSelect()
    const button = view.get('button.app-select')
    await button.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(button.attributes('aria-expanded')).toBe('true')
    const options = menuOptions()
    expect(button.attributes('aria-activedescendant')).toBe(options[0].id)

    await button.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(button.attributes('aria-activedescendant')).toBe(options[1].id)

    await button.trigger('keydown', { key: 'Enter' })
    expect(view.emitted('update:modelValue')?.[0]).toEqual(['platform'])
    expect(button.attributes('aria-expanded')).toBe('false')

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    await button.trigger('keydown', { key: 'Escape' })
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(view.emitted('change')).toHaveLength(1)

    await button.trigger('click')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
  })

  it('跳过禁用选项，Esc 不冒泡给外层处理器，外部指针按下与 Tab 都会收起', async () => {
    const options: readonly SelectOption<string>[] = [
      { value: 'a', label: '甲' },
      { value: 'b', label: '乙', disabled: true },
      { value: 'c', label: '丙' },
    ]
    const outerKeys: string[] = []
    const outerKeydown = (event: KeyboardEvent): void => {
      outerKeys.push(event.key)
    }
    document.addEventListener('keydown', outerKeydown)
    const view = mountSelect({ options, modelValue: 'a' })
    const button = view.get('button.app-select')

    await button.trigger('click')
    const items = menuOptions()
    expect(items[1].getAttribute('aria-disabled')).toBe('true')
    await button.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(button.attributes('aria-activedescendant')).toBe(items[2].id)

    await button.trigger('keydown', { key: 'Escape' })
    expect(outerKeys).not.toContain('Escape')
    expect(outerKeys).not.toContain('ArrowDown')
    expect(button.attributes('aria-expanded')).toBe('false')

    await button.trigger('click')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(button.attributes('aria-expanded')).toBe('false')

    await button.trigger('click')
    await button.trigger('keydown', { key: 'Tab' })
    expect(button.attributes('aria-expanded')).toBe('false')
    document.removeEventListener('keydown', outerKeydown)
  })

  it('禁用状态下不可展开，空选项展示空态文案', async () => {
    const view = mountSelect({ disabled: true })
    const button = view.get('button.app-select')
    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
    view.unmount()

    const empty = mountSelect({ options: [], modelValue: '', emptyLabel: '暂无部门' })
    await empty.get('button.app-select').trigger('click')
    expect(document.body.querySelector('.app-select__empty')?.textContent).toContain('暂无部门')
  })
})
