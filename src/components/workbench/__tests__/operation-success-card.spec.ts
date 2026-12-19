import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { it, expect } from 'vitest'
import { createWorkbench, provideWorkbench } from '@/composables/useWorkbench'
import OperationSuccessCard from '../OperationSuccessCard.vue'

function setupCard() {
  const workbench = createWorkbench()
  const host = defineComponent({
    setup() {
      provideWorkbench(workbench)
      return () => h(OperationSuccessCard, { config: {} })
    },
  })
  const view = mount(host, { global: { stubs: { RouterLink: RouterLinkStub } } })
  return { view, workbench }
}
it('临时预览不改已选链接，Escape 清除，主周期不改近一天统计', async () => {
  const { view, workbench } = setupCard()
  workbench.selectRange('30d')
  await nextTick()
  expect(view.text()).toContain('98.1%')
  expect(view.text()).toContain('共 54 次操作')
  expect(view.get('svg').element.style.getPropertyValue('--step')).toBe('5deg')
  const [ok, failed] = view.findAll('button')
  await failed.trigger('click')
  expect(view.text()).toContain('1.9%')
  await ok.trigger('pointerenter', { pointerType: 'mouse' })
  expect(view.text()).toContain('53次')
  expect(view.getComponent(RouterLinkStub).props('to')).toMatchObject({
    query: { result: 'failed' },
  })
  await ok.trigger('pointerleave')
  expect(view.text()).toContain('1.9%')
  await failed.trigger('keydown', { key: 'Escape' })
  expect(view.text()).toContain('查看全部操作')
  await ok.trigger('click')
  await ok.trigger('click')
  expect(view.text()).toContain('98.1%')
  view.unmount()
})
it('极小失败比例有标记，归零后清除选择，空窗口无链接', async () => {
  const { view, workbench } = setupCard()
  const set = async (ok: number, total: number) => {
    workbench.snapshot.value = {
      ...workbench.snapshot.value,
      operationSuccess: { ok, total, percent: total ? (100 * ok) / total : null },
    }
    await nextTick()
  }
  await set(9999, 10000)
  expect(view.get('svg').element.style.getPropertyValue('--step')).toBe('360deg')
  expect(view.text()).toContain('>99.9%')
  expect(view.find('path').exists()).toBe(true)
  await view.findAll('button')[1].trigger('click')
  expect(view.text()).toContain('<0.1%')
  await set(1, 1)
  expect(view.text()).toContain('100.0%')
  expect(view.find('path').exists()).toBe(false)
  await set(0, 1)
  expect(view.text()).toContain('0.0%')
  await set(0, 0)
  expect(view.text()).toContain('暂无操作')
  expect(view.find('a').exists()).toBe(false)
  view.unmount()
})
