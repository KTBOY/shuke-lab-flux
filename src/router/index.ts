/**
 * @Author: zlc
 * @Description: 工作台及其管理页面共用登录守卫，登录页独立于应用外壳。
 */
import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import AppShell from '@/layouts/AppShell.vue'
import { guardVerdict, useAuth } from '@/composables/useAuth'
import { ADMIN_PAGES } from '@/data/admin-pages'

/** 路由名收口在此，组件只引用常量，不散写字面量路径 */
export const ROUTE_NAME = {
  dashboard: 'dashboard',
  workbench: 'workbench',
  loginLogs: 'login-logs',
  operationLogs: 'operation-logs',
  users: 'users',
  permissions: 'permissions',
  notFound: 'not-found',
  login: 'login',
} as const

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AppShell,
    children: [
      {
        path: '',
        redirect: { name: ROUTE_NAME.workbench },
      },
      // 兼容早期分享链接，主题设置与其他管理页面走同一登录守卫。
      { path: 'color-lab', redirect: { name: 'settings' } },
      { path: 'color-lab/legacy', redirect: { name: 'settings' } },
      {
        path: 'dashboard',
        name: ROUTE_NAME.dashboard,
        // 管理区：未登录由守卫送去登录页，判定只认这面 meta 旗，不在守卫里散写路径
        meta: { requiresAuth: true },
        // 仪表盘与它的九块卡片只在点进去时才要下载
        component: () => import('@/views/DashboardView.vue'),
      },
      {
        // 登录后的默认落点：与内容仪表盘并列的独立页面，路由名与路径都带 workbench
        path: 'dashboard/workbench',
        name: ROUTE_NAME.workbench,
        meta: { requiresAuth: true, workbenchShell: true },
        // 工作台外壳、六张卡片与明细对话框只在点进去时才要下载
        component: () => import('@/views/WorkbenchView.vue'),
      },
      {
        path: 'login-logs',
        name: ROUTE_NAME.loginLogs,
        meta: { requiresAuth: true, workbenchShell: true },
        component: () => import('@/views/AuditLogsView.vue'),
        props: { kind: 'login' },
      },
      {
        path: 'operation-logs',
        name: ROUTE_NAME.operationLogs,
        meta: { requiresAuth: true, workbenchShell: true },
        component: () => import('@/views/AuditLogsView.vue'),
        props: { kind: 'operation' },
      },
      ...ADMIN_PAGES.map(({ routeName }): RouteRecordRaw => ({
        path: routeName,
        name: routeName,
        meta: { requiresAuth: true, workbenchShell: true },
        component:
          routeName === 'menus'
            ? () => import('@/views/MenuManagementView.vue')
            : routeName === 'departments' || routeName === 'positions'
              ? () => import('@/views/OrganizationView.vue')
              : () => import('@/views/ConsoleToolsView.vue'),
        props: routeName === 'menus' ? false : { kind: routeName },
      })),
      {
        path: 'users',
        name: ROUTE_NAME.users,
        meta: { requiresAuth: true, workbenchShell: true },
        // 用户管理与表格组件只在点进去时才要下载，与仪表盘同一懒加载口径
        component: () => import('@/views/UserManagementView.vue'),
      },
      {
        path: 'permissions',
        name: ROUTE_NAME.permissions,
        meta: { requiresAuth: true, workbenchShell: true },
        // 星图组件只在点进去时才要下载，与仪表盘同一懒加载口径
        component: () => import('@/views/PermissionMapView.vue'),
      },

      {
        // 兜底必须排在最后：哈希里写了不存在的路径时落到 404 页，而不是外壳里一片空白
        path: ':pathMatch(.*)*',
        name: ROUTE_NAME.notFound,
        component: () => import('@/views/NotFoundView.vue'),
      },
    ],
  },
  {
    // 登录页不套外壳：它有自己的左右分栏构图，也不该带着顶栏与页脚出现
    path: '/login',
    name: ROUTE_NAME.login,
    component: () => import('@/views/LoginView.vue'),
  },
]

export const router = createRouter({
  // 站点是纯静态托管（GitHub Pages / 直接双击 dist/index.html），没有 SPA rewrite，
  // history 模式下刷新 /dashboard/workbench 会被服务端判成 404，故用哈希路由
  history: createWebHashHistory(),
  routes,
})

/*
 * 登录守卫：决策表在 useAuth.guardVerdict（纯函数、有单测），这里只做三件执行动作——
 * 未登录进管理区 → 登录页并带 redirect（登录后原样回跳）；已登录进登录页 → 工作台；其余放行。
 * 未知地址保留公开的 404 提示。
 */
router.beforeEach((to) => {
  const { isLoggedIn } = useAuth()
  const verdict = guardVerdict({
    requiresAuth: to.matched.some((record) => record.meta.requiresAuth === true),
    isLoginRoute: to.name === ROUTE_NAME.login,
    isAuthenticated: isLoggedIn.value,
  })
  if (verdict === 'to-login') {
    return { name: ROUTE_NAME.login, query: { redirect: to.fullPath } }
  }
  if (verdict === 'to-workbench') return { name: ROUTE_NAME.workbench }
  return true
})
