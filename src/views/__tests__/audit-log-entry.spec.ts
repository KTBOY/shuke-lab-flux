import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { expect, it } from 'vitest'
import AuditLogsView from '../AuditLogsView.vue'

it('操作日志入口按结果筛选，重置清除预设并保留其他参数', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: AuditLogsView }],
  })
  await router.push('/?result=failed&keep=1')
  const view = mount(AuditLogsView, {
    props: { kind: 'operation' },
    global: {
      plugins: [router],
      stubs: {
        WorkbenchShell: { template: '<main><slot name="modes"/><slot/></main>' },
        PulseLineChart: true,
        AppSelect: true,
      },
    },
  })
  const rows = () => view.findAll('tbody [data-result]')
  expect(rows()).toHaveLength(1)
  expect(rows()[0].attributes('data-result')).toBe('failed')
  await view.get('form button[type="button"]').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ keep: '1' })
  expect(view.get('.receipt').text()).toContain('98.1%')
  await view.get('.receipt button').trigger('click')
  expect(rows()).toHaveLength(1)
  expect(rows()[0].attributes('data-result')).toBe('failed')
  await view.get('.receipt button').trigger('click')
  expect(rows()).toHaveLength(15)
  await router.push('/?result=success')
  expect(rows().every((row) => row.attributes('data-result') === 'success')).toBe(true)
  await router.push('/?result=failed&result=failed')
  expect(rows()).toHaveLength(15)
  await router.push('/?result=failed')
  await view.setProps({ kind: 'login' })
  expect(view.get('.audit__controls button[aria-pressed=true]').text()).toContain('7')
  view.unmount()
})
