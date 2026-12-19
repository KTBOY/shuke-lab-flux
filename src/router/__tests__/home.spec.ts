import { expect, it } from 'vitest'
import { DEMO_LOGIN_USER_ID, useAuth } from '@/composables/useAuth'
import { router, ROUTE_NAME } from '@/router'

it('首页沿用工作台登录守卫，颜色实验室保留公开入口', async () => {
  await router.push('/')
  expect(router.currentRoute.value).toMatchObject({
    name: ROUTE_NAME.login,
    query: { redirect: '/dashboard/workbench' },
  })

  await router.push({ name: ROUTE_NAME.colorLab })
  expect(router.currentRoute.value.path).toBe('/color-lab')

  const auth = useAuth()
  auth.loginAs(DEMO_LOGIN_USER_ID)
  try {
    await router.push('/')
    expect(router.currentRoute.value.fullPath).toBe('/dashboard/workbench')
  } finally {
    auth.logout()
  }
})
