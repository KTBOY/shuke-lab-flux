import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  window.localStorage.clear()
})
afterEach(() => window.localStorage.clear())

describe('演示权限目录', () => {
  it('在岗位和角色修改后复用同一份关系，并拒绝删除有引用的记录', async () => {
    const directory = await import('@/data/permissions')
    const { answerPermissionQuestion } = await import('@/data/commandPalette')
    const { userDepartment } = await import('@/data/organization')
    const role = { id: 'test-role', name: '主题审核', desc: '', menuIds: ['export'] }
    const position = { id: 'test-position', name: '主题设计', departmentId: 'editorial' }
    expect(directory.updatePermissionRole(role)).toBe(true)
    expect(directory.updatePermissionPosition(position)).toBe(true)

    const user = directory.getPermissionUser('lin-xiaolu')!
    expect(
      directory.updatePermissionUser({ ...user, roleIds: [role.id], positionId: position.id }),
    ).toBe(true)
    const updated = directory.getPermissionUser(user.id)!
    expect(updated.title).toBe('主题设计')
    expect(userDepartment(user.id)).toBe('editorial')
    expect(directory.menusOfUser(updated).map((menu) => menu.id)).toEqual(['export'])

    const answer = answerPermissionQuestion('谁能导出数据？')
    expect(
      answer?.type === 'who-can' &&
        answer.chains.some((chain) => chain.user.id === user.id && chain.role.id === role.id),
    ).toBe(true)
    expect(directory.removePermissionRole(role.id)).toBe(false)
    expect(directory.removePermissionPosition(position.id)).toBe(false)

    expect(directory.updatePermissionUser({ ...updated, status: 'disabled' })).toBe(true)
    const disabled = answerPermissionQuestion('谁能导出数据？')
    expect(
      disabled?.type === 'who-can' && disabled.chains.some((chain) => chain.user.id === user.id),
    ).toBe(false)

    vi.resetModules()
    const restored = await import('@/data/permissions')
    expect(restored.getPermissionUser(user.id)).toMatchObject({
      status: 'disabled',
      positionId: position.id,
    })
    expect(restored.getPermissionRole(role.id)?.menuIds).toEqual(['export'])
  })

  it('错误版本或孤儿引用恢复演示种子', async () => {
    localStorage.setItem(
      'flux-permission-directory-v1',
      JSON.stringify({
        version: 1,
        roles: [],
        positions: [],
        users: [
          {
            id: 'orphan',
            name: 'Orphan',
            title: 'Test',
            roleIds: ['missing'],
            positionId: null,
            status: 'enabled',
          },
        ],
      }),
    )
    const directory = await import('@/data/permissions')
    expect(directory.getPermissionUser('orphan')).toBeUndefined()
    expect(directory.getPermissionUser('zhou-mingyuan')?.status).toBe('enabled')
  })
})
