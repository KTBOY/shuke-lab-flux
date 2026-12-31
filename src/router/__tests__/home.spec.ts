import { expect, it } from 'vitest'
import { DEMO_LOGIN_USER_ID, useAuth } from '@/composables/useAuth'
import { router, ROUTE_NAME } from '@/router'

it('首页进入工作台，旧配色链接统一经登录守卫进入参数配置', async () => {
  await router.push('/')
  expect(router.currentRoute.value).toMatchObject({
    name: ROUTE_NAME.login,
    query: { redirect: '/dashboard/workbench' },
  })

  const themePaths = ['/settings', '/color-lab', '/color-lab/legacy']
  for (const path of themePaths) {
    await router.push(path)
    expect(router.currentRoute.value).toMatchObject({
      name: ROUTE_NAME.login,
      query: { redirect: '/settings' },
    })
  }

  const auth = useAuth()
  auth.loginAs(DEMO_LOGIN_USER_ID)
  try {
    await router.push('/')
    expect(router.currentRoute.value.fullPath).toBe('/dashboard/workbench')
    for (const path of themePaths) {
      await router.push(path)
      expect(router.currentRoute.value.fullPath).toBe('/settings')
      expect(router.currentRoute.value.meta.requiresAuth).toBe(true)
    }
  } finally {
    auth.logout()
  }
})
