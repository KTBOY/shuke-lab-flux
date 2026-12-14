import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PermissionStarMap from '../PermissionStarMap.vue'
import { mapBranches, resolveMapState } from '@/data/permission-map'
import { PERMISSION_MENUS, updatePermissionRole, removePermissionRole } from '@/data/permissions'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function openMap(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['permissions', 'menus', 'settings'].map((name) => ({
      path: '/' + name,
      name,
      component: PermissionStarMap,
    })),
  })
  await router.push(url)
  await router.isReady()
  const wrapper = mount(PermissionStarMap, {
    attachTo: document.body,
    props: { topology: url.startsWith('/menus') },
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('权限图分层导航', () => {
  it.each([
    ['/permissions?kind=role&id=super', 'role', 'super'],
    ['/menus?kind=menu&id=settings', 'system', 'settings'],
  ])('关闭深链 %s 先回到原条目，再回到分组按钮', async (url, branch, id) => {
    const { router, wrapper } = await openMap(url)
    try {
      expect(document.activeElement).toBe(wrapper.get('.star-map__detail-title').element)
      await wrapper.get('.star-map__close').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ branch })
      expect(wrapper.find('aside').exists()).toBe(false)
      expect(document.activeElement).toBe(wrapper.get('[data-node="' + id + '"]').element)
      await wrapper.get('.star-map__toolbar button').trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({})
      expect(document.activeElement).toBe(wrapper.get('[data-hub="' + branch + '"]').element)
      expect(wrapper.findAll('[data-node]')).toHaveLength(0)
    } finally {
      wrapper.unmount()
    }
  })

  it('角色键盘展开不打开抽屉，空授权不会生成虚假连线', async () => {
    expect(updatePermissionRole({ id: 'empty', name: '未分配角色', desc: '', menuIds: [] })).toBe(
      true,
    )
    const { wrapper } = await openMap('/permissions')
    try {
      await wrapper.get('[data-hub="role"]').trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(wrapper.find('aside').exists()).toBe(false)
      await wrapper.get('[data-node="empty"]').trigger('keydown', { key: ' ' })
      await flushPromises()
      expect(wrapper.get('.star-map__detail-title').text()).toBe('未分配角色')
      expect(wrapper.findAll('.star-map__item')).toHaveLength(0)
      expect(wrapper.findAll('dd').map((e) => e.text())).toEqual(['0', '0'])
    } finally {
      wrapper.unmount()
      removePermissionRole('empty')
    }
  })

  it('菜单拓扑唯一覆盖目录，失效深链不打开其他分组', () => {
    const branches = mapBranches(true)
    expect(branches.flatMap((branch) => branch.items.map((item) => item.id)).sort()).toEqual(
      PERMISSION_MENUS.map((item) => item.id).sort(),
    )
    expect(resolveMapState({ kind: 'menu', id: 'missing', branch: 'system' }, branches)).toEqual({
      group: undefined,
      selected: undefined,
      invalid: true,
    })
  })
})
