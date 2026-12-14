import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ConsoleToolsView from '@/views/ConsoleToolsView.vue'

function openTools(kind: 'settings' | 'dictionary') {
  return mount(ConsoleToolsView, {
    attachTo: document.body,
    props: { kind },
    global: {
      stubs: {
        WorkbenchShell: { template: '<main><slot /></main>' },
        RouterLink: { template: '<a><slot /></a>' },
        FluxStudio: { template: '<section class="studio-stub" />' },
      },
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('style')
  localStorage.clear()
})

describe('编辑操作栏关闭后的键盘焦点', () => {
  it('放弃外观草稿后回到当前生效的选项', async () => {
    const view = openTools('settings')
    const radios = view.findAll('input[name="appearance"]')
    await radios[1].setValue()
    await view.findAll('.tools__commit button')[1].trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(radios[2].element)
    expect(view.find('.tools__commit').exists()).toBe(false)
    view.unmount()
  })

  it('换组后放弃修改时回到当前组，隐藏输入框不抢焦点', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const view = openTools('dictionary')
    const buttons = view.findAll('.tools__trigger')
    await buttons[1].trigger('click')
    await view.get('.tools__slot--open .tools__input').setValue('已通过')
    await buttons[2].trigger('click')
    await view.findAll('.tools__commit button')[1].trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(buttons[2].element)
    expect(buttons[2].attributes('aria-expanded')).toBe('true')
    view.unmount()
  })
})

describe('参数配置 · 主题', () => {
  it('主题区直接内嵌颜色实验室界面', () => {
    const view = openTools('settings')
    expect(view.find('.studio-stub').exists()).toBe(true)
    view.unmount()
  })
})
