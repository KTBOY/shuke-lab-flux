import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import type { PermissionNodeKind } from '@/data/permissions'
import {
  PERMISSION_KIND_LABEL,
  PERMISSION_MENUS,
  PERMISSION_MENU_GROUPS,
  permissionRoles,
  permissionUsers,
} from '@/data/permissions'

export interface MapItem {
  id: string
  name: string
}

export interface MapBranch {
  id: string
  kind: PermissionNodeKind
  title: string
  items: readonly MapItem[]
}

export function mapBranches(topology: boolean): MapBranch[] {
  if (topology)
    return PERMISSION_MENU_GROUPS.map((group) => ({
      id: group.id,
      kind: 'menu',
      title: group.title,
      items: group.menus,
    }))
  return [
    { id: 'user', kind: 'user', title: PERMISSION_KIND_LABEL.user, items: permissionUsers.value },
    { id: 'role', kind: 'role', title: PERMISSION_KIND_LABEL.role, items: permissionRoles.value },
    { id: 'menu', kind: 'menu', title: PERMISSION_KIND_LABEL.menu, items: PERMISSION_MENUS },
  ]
}

/** 深链以真实对象定位所属分支，关闭详情后只保留分支，不依赖组件的上一次选择。 */
export function resolveMapState(query: LocationQuery, branches: MapBranch[]) {
  const { kind, id, branch } = query
  const hasTarget = kind !== undefined || id !== undefined
  const group = branches.find((item) =>
    hasTarget
      ? item.kind === kind && item.items.some((entry) => entry.id === id)
      : item.id === branch,
  )
  const selected = group?.items.find((item) => item.id === id)
  return { group, selected, invalid: !group && (hasTarget || branch !== undefined) }
}

export const MENU_PAGES: Readonly<Record<string, RouteLocationRaw>> = {
  dashboard: { name: 'dashboard' },
  'user-manage': { name: 'users' },
  'role-manage': { name: 'permissions', query: { view: 'list' } },
  'permission-map': { name: 'permissions' },
  settings: { name: 'settings' },
  'audit-log': { name: 'operation-logs' },
  dictionary: { name: 'dictionary' },
}
