/**
 * @Author: zlc
 * @Description: 演示权限种子及用户、角色、岗位的共享目录
 */

import { computed, shallowRef } from 'vue'
import { ORGANIZATION, SEED_DEPARTMENTS } from '@/data/org-departments'

/* ---------------- 类型 ---------------- */
export type PermissionNodeKind = 'user' | 'role' | 'menu'

export type PermissionUserStatus = 'enabled' | 'disabled'

export interface PermissionUser {
  id: string
  name: string
  /** 职务说明，展示在用户列表与详情面板 */
  title: string
  roleIds: string[]
  /** 演示用账号状态：模板项目没有后端，此字段与用户数据同源，供管理页展示与切换初始值 */
  status: PermissionUserStatus
}

export interface PermissionRole {
  id: string
  name: string
  desc: string
  menuIds: string[]
}

export interface PermissionMenu {
  id: string
  name: string
  desc: string
}

/* ---------------- 菜单（权限项） ---------------- */
export const PERMISSION_MENUS: PermissionMenu[] = [
  { id: 'dashboard', name: '仪表盘', desc: '查看工作台指标与卡片总览' },
  { id: 'user-manage', name: '用户管理', desc: '新增、停用与分配用户账号' },
  { id: 'role-manage', name: '角色管理', desc: '维护角色定义与成员归属' },
  { id: 'permission-map', name: '权限星图', desc: '以星图方式查看权限全貌与链路' },
  { id: 'content', name: '内容管理', desc: '内容生产、排期与上下架' },
  { id: 'device', name: '设备管理', desc: '办公设备领用与归还登记' },
  { id: 'schedule', name: '排班管理', desc: '排班表维护与调班审批' },
  { id: 'work-hours', name: '工时统计', desc: '工时汇总、核算与趋势查看' },
  { id: 'export', name: '数据导出', desc: '报表导出与下载记录' },
  { id: 'settings', name: '系统设置', desc: '站点参数与安全策略配置' },
  { id: 'audit-log', name: '操作日志', desc: '关键操作的审计留痕查询' },
  { id: 'dictionary', name: '字典管理', desc: '枚举字典与参数项维护' },
  { id: 'recruit', name: '招聘管理', desc: '职位发布与候选人流程' },
  { id: 'calendar', name: '日程日历', desc: '团队日程与会议安排' },
  { id: 'review', name: '绩效评价', desc: '周期评价与结果归档' },
  { id: 'notice', name: '消息通知', desc: '站内通知的发送与模板' },
]

/* ---------------- 角色 ---------------- */
export const PERMISSION_ROLES: PermissionRole[] = [
  {
    id: 'super',
    name: '超级管理员',
    desc: '拥有全部菜单与数据权限，仅限平台负责人持有',
    menuIds: PERMISSION_MENUS.map((menu) => menu.id),
  },
  {
    id: 'system',
    name: '系统管理员',
    desc: '负责账号、角色与系统配置的日常维护',
    menuIds: [
      'dashboard',
      'user-manage',
      'role-manage',
      'permission-map',
      'device',
      'schedule',
      'audit-log',
      'settings',
      'dictionary',
    ],
  },
  {
    id: 'ops',
    name: '运营',
    desc: '内容排期、排班协同与数据复盘',
    menuIds: ['dashboard', 'content', 'schedule', 'work-hours', 'export'],
  },
  {
    id: 'editor',
    name: '编辑',
    desc: '内容生产与字典条目维护',
    menuIds: ['dashboard', 'content', 'dictionary'],
  },
  {
    id: 'finance',
    name: '财务',
    desc: '工时核算与财务报表导出',
    menuIds: ['dashboard', 'work-hours', 'export'],
  },
  {
    id: 'guest',
    name: '访客',
    desc: '只读查看仪表盘，不开放任何写操作',
    menuIds: ['dashboard'],
  },
]

/* ---------------- 用户 ---------------- */
export const PERMISSION_USERS: PermissionUser[] = [
  {
    id: 'zhou-mingyuan',
    name: '周明远',
    title: '平台负责人',
    roleIds: ['super'],
    status: 'enabled',
  },
  { id: 'lin-xiaolu', name: '林小鹿', title: '系统管理员', roleIds: ['system'], status: 'enabled' },
  {
    id: 'chen-jiahe',
    name: '陈嘉禾',
    title: '运营主管',
    roleIds: ['ops', 'editor'],
    status: 'enabled',
  },
  { id: 'su-qing', name: '苏晴', title: '内容编辑', roleIds: ['editor'], status: 'enabled' },
  { id: 'gu-yizhou', name: '顾一舟', title: '财务专员', roleIds: ['finance'], status: 'enabled' },
  {
    id: 'luo-xiaoman',
    name: '罗小满',
    title: '实习生（访客）',
    roleIds: ['guest'],
    status: 'disabled',
  },
  { id: 'han-zimo', name: '韩子墨', title: '运营专员', roleIds: ['ops'], status: 'enabled' },
  {
    id: 'tang-wanting',
    name: '唐婉婷',
    title: '财务助理',
    roleIds: ['finance'],
    status: 'disabled',
  },
  { id: 'he-junjie', name: '何俊杰', title: '系统运维', roleIds: ['system'], status: 'enabled' },
  { id: 'shen-jiayi', name: '沈佳怡', title: '内容策划', roleIds: ['editor'], status: 'enabled' },
  { id: 'zhao-yiming', name: '赵一鸣', title: '外部访客', roleIds: ['guest'], status: 'disabled' },
  {
    id: 'wu-ruoxi',
    name: '吴若曦',
    title: '运营助理',
    roleIds: ['ops', 'editor'],
    status: 'enabled',
  },
  {
    id: 'zheng-kaiwen',
    name: '郑凯文',
    title: '培训讲师',
    roleIds: ['editor', 'guest'],
    status: 'enabled',
  },
]

/* ---------------- 查找与派生 ---------------- */
export const MENU_BY_ID: ReadonlyMap<string, PermissionMenu> = new Map(
  PERMISSION_MENUS.map((menu) => [menu.id, menu]),
)

export const ROLE_BY_ID: ReadonlyMap<string, PermissionRole> = new Map(
  PERMISSION_ROLES.map((role) => [role.id, role]),
)

export const USER_BY_ID: ReadonlyMap<string, PermissionUser> = new Map(
  PERMISSION_USERS.map((user) => [user.id, user]),
)

export interface DirectoryUser extends PermissionUser {
  positionId: string | null
}

export interface PermissionPosition {
  id: string
  name: string
  departmentId: string
}

interface PermissionDirectory {
  version: 1
  users: DirectoryUser[]
  roles: PermissionRole[]
  positions: PermissionPosition[]
}

const DIRECTORY_KEY = 'flux-permission-directory-v1'
const DEPARTMENT_IDS = new Set(ORGANIZATION.map((department) => department.id))

function seedDirectory(): PermissionDirectory {
  const positions = PERMISSION_USERS.map((user) => ({
    id: 'position-' + user.id,
    name: user.title,
    departmentId: SEED_DEPARTMENTS[user.id],
  }))
  return {
    version: 1,
    roles: PERMISSION_ROLES,
    positions,
    users: PERMISSION_USERS.map((user, index) => ({ ...user, positionId: positions[index].id })),
  }
}

function textValue(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= limit
}

function uniqueIds(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length
}

function references(value: unknown, ids: ReadonlySet<string>): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((id: unknown) => typeof id === 'string' && ids.has(id)) &&
    uniqueIds(value)
  )
}

function validateDirectory(value: unknown): value is PermissionDirectory {
  const data = value as Partial<PermissionDirectory> | null
  if (
    data?.version !== 1 ||
    !Array.isArray(data.roles) ||
    !Array.isArray(data.positions) ||
    !Array.isArray(data.users)
  )
    return false
  const menus = new Set(MENU_BY_ID.keys())
  if (
    !data.roles.every(
      (role) =>
        textValue(role?.id, 80) &&
        textValue(role.name, 40) &&
        typeof role.desc === 'string' &&
        role.desc.length <= 160 &&
        references(role.menuIds, menus),
    )
  )
    return false
  if (
    !data.positions.every(
      (position) =>
        textValue(position?.id, 80) &&
        textValue(position.name, 40) &&
        DEPARTMENT_IDS.has(position.departmentId),
    )
  )
    return false
  const roles = new Set(data.roles.map((role) => role.id))
  const positions = new Set(data.positions.map((position) => position.id))
  return (
    roles.size === data.roles.length &&
    positions.size === data.positions.length &&
    uniqueIds(data.roles.map((role) => role.name.trim().toLocaleLowerCase())) &&
    data.users.every(
      (user) =>
        textValue(user?.id, 80) &&
        textValue(user.name, 60) &&
        textValue(user.title, 60) &&
        (user.status === 'enabled' || user.status === 'disabled') &&
        references(user.roleIds, roles) &&
        (user.positionId === null || positions.has(user.positionId)),
    ) &&
    uniqueIds(data.users.map((user) => user.id)) &&
    data.users.some((user) => user.status === 'enabled')
  )
}

function readDirectory(): PermissionDirectory | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DIRECTORY_KEY) ?? 'null')
    return validateDirectory(value) ? value : null
  } catch {
    return null
  }
}

const directory = shallowRef(readDirectory() ?? seedDirectory())
export const permissionRoles = computed(() => directory.value.roles)
export const permissionPositions = computed(() => directory.value.positions)
export const permissionUsers = computed(() => {
  const byPosition = new Map(
    directory.value.positions.map((position) => [position.id, position.name]),
  )
  return directory.value.users.map((user) => ({
    ...user,
    title: user.positionId ? (byPosition.get(user.positionId) ?? user.title) : user.title,
  }))
})

export function getPermissionUser(id: string): DirectoryUser | undefined {
  return permissionUsers.value.find((user) => user.id === id)
}

export function getPermissionRole(id: string): PermissionRole | undefined {
  return permissionRoles.value.find((role) => role.id === id)
}

function commitDirectory(next: PermissionDirectory): boolean {
  if (!validateDirectory(next)) return false
  try {
    localStorage.setItem(DIRECTORY_KEY, JSON.stringify(next))
  } catch {
    return false
  }
  directory.value = next
  return true
}

function upsert<T extends { id: string }>(items: readonly T[], item: T): T[] {
  return items.some(({ id }) => item.id === id)
    ? items.map((previous) => (previous.id === item.id ? item : previous))
    : [...items, item]
}

export function updatePermissionUser(user: DirectoryUser): boolean {
  const next = { ...user, name: user.name.trim(), roleIds: [...user.roleIds] }
  return commitDirectory({ ...directory.value, users: upsert(directory.value.users, next) })
}

export function removePermissionUser(id: string): boolean {
  return commitDirectory({
    ...directory.value,
    users: directory.value.users.filter((user) => user.id !== id),
  })
}

export function updatePermissionRole(role: PermissionRole): boolean {
  const next = {
    ...role,
    name: role.name.trim(),
    desc: role.desc.trim(),
    menuIds: [...role.menuIds],
  }
  return commitDirectory({ ...directory.value, roles: upsert(directory.value.roles, next) })
}

export function removePermissionRole(id: string): boolean {
  return commitDirectory({
    ...directory.value,
    roles: directory.value.roles.filter((role) => role.id !== id),
  })
}

export function updatePermissionPosition(position: PermissionPosition): boolean {
  const next = { ...position, name: position.name.trim() }
  return commitDirectory({ ...directory.value, positions: upsert(directory.value.positions, next) })
}

export function removePermissionPosition(id: string): boolean {
  return commitDirectory({
    ...directory.value,
    positions: directory.value.positions.filter((position) => position.id !== id),
  })
}

export function syncPermissionDirectory(event: StorageEvent): void {
  if (event.key === DIRECTORY_KEY || event.key === null) {
    directory.value = readDirectory() ?? seedDirectory()
  }
}

/** 角色实际拥有的菜单对象（按映射顺序） */
export function menusOfRole(role: PermissionRole): PermissionMenu[] {
  return role.menuIds
    .map((id) => MENU_BY_ID.get(id))
    .filter((menu): menu is PermissionMenu => menu !== undefined)
}

/** 用户被分配的角色对象（按映射顺序） */
export function rolesOfUser(user: PermissionUser): PermissionRole[] {
  return user.roleIds
    .map(getPermissionRole)
    .filter((role): role is PermissionRole => role !== undefined)
}

/** 用户经全部角色合并后的有效菜单（去重，保持首次出现顺序） */
export function menusOfUser(user: PermissionUser): PermissionMenu[] {
  const seen = new Set<string>()
  const result: PermissionMenu[] = []
  rolesOfUser(user).forEach((role) => {
    menusOfRole(role).forEach((menu) => {
      if (seen.has(menu.id)) return
      seen.add(menu.id)
      result.push(menu)
    })
  })
  return result
}

/** 拥有某角色的用户（详情面板反查用） */
export function usersOfRole(roleId: string): PermissionUser[] {
  return permissionUsers.value.filter((user) => user.roleIds.includes(roleId))
}

/** 包含某菜单的角色（详情面板反查用） */
export function rolesWithMenu(menuId: string): PermissionRole[] {
  return permissionRoles.value.filter((role) => role.menuIds.includes(menuId))
}

/* ---------------- 统计（全部现算，避免写死数字与数据漂移） ---------------- */
export const PERMISSION_STATS = {
  get userCount() {
    return permissionUsers.value.length
  },
  get roleCount() {
    return permissionRoles.value.length
  },
  menuCount: PERMISSION_MENUS.length,
  /** 角色→菜单映射总条数，星图连线规模的口径 */
  get grantCount() {
    return permissionRoles.value.reduce((sum, role) => sum + role.menuIds.length, 0)
  },
}

/* ---------------- 页面文案 ---------------- */
export const PERMISSION_KIND_LABEL: Record<PermissionNodeKind, string> = {
  user: '用户',
  role: '角色',
  menu: '菜单',
}

export const PERMISSION_MAP_UI = {
  title: '权限星图',
  subtitle: '查看用户、角色与菜单之间的授权关系。',
  backToDashboard: '返回仪表盘',
  usersTitle: '用户',
  usersHint: '选择用户，追溯他的授权路径。',
  overviewHint: '选择节点，展开用户、角色或菜单。',
  branchHint: '选择一项查看授权关系',
  root: '权限全景',
  navigation: '导航',
  groupHint: '选择分组，展开菜单',
  noPage: '此菜单暂无独立页面',
  invalid: '未找到对应节点，已返回概览。',
  noGrants: '暂无关联权限',
  trace: '追溯用户',
  hub: '主节点',
  rootHint: '展开',
  empty: '暂无关联记录',
  resetOverview: '回到概览',
  closeDetail: '关闭节点详情',
  breadcrumbRoot: '权限星图',
  roleMenuCount: '个菜单',
  userRoleCount: '个角色',
  effectiveMenus: '有效菜单',
  grantedBy: '经由角色',
  includedInRoles: '包含于角色',
  heldByUsers: '持有用户',
  traceDone: '已追溯到',
  legendHub: '主节点',
  legendRole: '角色',
  legendMenu: '菜单',
  mapAriaLabel: '权限星图：用户、角色与菜单的授权关系图',
}

export const PERMISSION_DIRECTORY_UI = {
  directory: '权限目录',
  list: '角色列表',
  matrix: '授权矩阵',
  star: '权限星图',
  members: '位成员',
  rules: '项授权',
  menu: '菜单',
  granted: '已授权',
  denied: '未授权',
  replay: '重播追溯',
  pause: '暂停轨迹',
  resume: '恢复轨迹',
  home: '工作台',
  system: '系统管理',
  operations: '运营工具',
  menuDescription: '按分组查看工作台菜单及授权角色。',
  topology: '菜单拓扑',
  menuGroup: '导航分组',
  menuRoles: '授权角色',
  openPage: '打开页面',
  menuList: '分组列表',
  addRole: '新增角色',
  editRole: '编辑角色',
  roleName: '角色名称',
  roleDescription: '角色说明',
  grants: '授予菜单',
  save: '保存',
  cancel: '取消',
  removeRole: '删除角色',
  confirmRemove: '确认删除这个角色？',
  confirm: '确认删除',
  assigned: '角色仍有成员，请先调整成员分配。',
  saveFailed: '保存失败。请确认名称唯一、授权项有效且浏览器存储可写。',
  saved: '角色目录已更新。',
}

const SYSTEM_MENU_IDS = new Set([
  'user-manage',
  'role-manage',
  'permission-map',
  'settings',
  'dictionary',
  'audit-log',
])
export const PERMISSION_MENU_GROUPS = [
  {
    id: 'home',
    title: PERMISSION_DIRECTORY_UI.home,
    menus: PERMISSION_MENUS.filter((menu) => menu.id === 'dashboard'),
  },
  {
    id: 'system',
    title: PERMISSION_DIRECTORY_UI.system,
    menus: PERMISSION_MENUS.filter((menu) => SYSTEM_MENU_IDS.has(menu.id)),
  },
  {
    id: 'operations',
    title: PERMISSION_DIRECTORY_UI.operations,
    menus: PERMISSION_MENUS.filter(
      (menu) => menu.id !== 'dashboard' && !SYSTEM_MENU_IDS.has(menu.id),
    ),
  },
]
