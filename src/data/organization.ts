import { permissionUsers, permissionPositions, getPermissionUser } from '@/data/permissions'
import type { PermissionUser } from '@/data/permissions'

import { ORGANIZATION } from '@/data/org-departments'
import type { OrgDepartment } from '@/data/org-departments'
export { ORGANIZATION } from '@/data/org-departments'
export type { OrgDepartment } from '@/data/org-departments'

export const ORG_UI = {
  description: '查看部门路径、负责人和直接成员。',
  filter: '所属部门',
  anyDepartment: '全部部门',
  anyStatus: '全部状态',
  enabled: '正常',
  disabled: '停用',
  status: '状态',
  graph: '部门结构图',
  lead: '负责人',
  members: '直属成员',
  people: '人',
  empty: '暂无成员。',
  usersLink: '在用户管理中查看',
  goToDepartment: '打开所在部门',
  department: '部门',
  position: '岗位',
  person: '成员',
  zoomIn: '放大结构图',
  zoomOut: '缩小结构图',
  zoomReset: '重置缩放',
  positionsDescription: '按部门查看本工作室的演示岗位和成员。',
  addPosition: '新增岗位',
  editPosition: '编辑岗位',
  removePosition: '删除岗位',
  removeConfirm: '确认删除这个岗位？',
  assignMembers: '在用户管理中分配成员',
  positionName: '岗位名称',
  save: '保存',
  cancel: '取消',
  saved: '岗位目录已更新。',
  saveFailed: '无法保存，请检查岗位和浏览器存储状态。',
  assigned: '岗位仍有成员，请先调整成员分配。',
}

export function userDepartment(userId: string): string | undefined {
  const positionId = getPermissionUser(userId)?.positionId
  return permissionPositions.value.find((position) => position.id === positionId)?.departmentId
}

export function departmentMembers(department: string): PermissionUser[] {
  return permissionUsers.value.filter((user) => userDepartment(user.id) === department)
}

export function departmentPath(department: OrgDepartment): OrgDepartment[] {
  const parent = ORGANIZATION.find((item) => item.id === department.parent)
  return parent ? [...departmentPath(parent), department] : [department]
}

export function departmentLead(department: OrgDepartment): string {
  return getPermissionUser(department.lead)?.name ?? '—'
}
