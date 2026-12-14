import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const key = 'flux-console-dictionary-v1'
beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('字典与演示参数', () => {
  it('拒绝空白、重名、过长的显示名称，停用条目也参与校验', async () => {
    const { validDictionary, saveDictionary, loadDictionary } =
      await import('@/data/console-settings')
    const groups = loadDictionary()
    const items = groups[1].items
    items[1].enabled = false
    for (const label of ['  ', ' 成功 ', 'a'.repeat(31)]) {
      items[1].label = label
      expect(validDictionary(items)).toBe(false)
      expect(saveDictionary(groups)).toBe(false)
    }
    expect(localStorage.getItem(key)).toBeNull()
    expect(loadDictionary()[1].items[1].enabled).toBe(true)
  })
  it('编辑草稿不动已保存值，保存后去除空格并按固定编码重读', async () => {
    const store = await import('@/data/console-settings')
    const groups = store.loadDictionary()
    const row = groups[1].items[0]
    row.label = ' 已通过 '
    row.enabled = false
    expect(store.loadDictionary()[1].items[0].label).toBe('成功')
    expect(store.saveDictionary(groups.reverse())).toBe(true)
    row.label = '再次编辑'
    expect(store.loadDictionary()[1].items[0].label).toBe('已通过')
    expect(store.saveDemoCaptcha(false)).toBe(true)
    vi.resetModules()
    const after = await import('@/data/console-settings')
    expect(after.loadDictionary()[1].items[0]).toEqual({
      id: 'success',
      label: '已通过',
      enabled: false,
    })
    expect(after.isDemoCaptchaEnabled()).toBe(false)
  })
  it('损坏数据、重复编码和部分存档合并后的冲突回退到默认组', async () => {
    const { loadDictionary, DICTIONARY_GROUPS } = await import('@/data/console-settings')
    const group = DICTIONARY_GROUPS[1]
    const first = group.items[0]
    for (const raw of [
      '{',
      'null',
      '{}',
      '[null]',
      JSON.stringify([{ ...group, items: [{ ...first, label: '失败' }] }]),
      JSON.stringify([{ ...group, items: [first, { ...first, label: '修改' }] }]),
    ]) {
      localStorage.setItem(key, raw)
      expect(loadDictionary()).toEqual(DICTIONARY_GROUPS)
    }
  })
  it('拒绝写入时返回失败并保留本次会话值，可以继续编辑重试', async () => {
    const store = await import('@/data/console-settings')
    const groups = store.loadDictionary()
    groups[1].items[0].label = '完成'
    const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(store.saveDictionary(groups)).toBe(false)
    expect(store.saveDemoCaptcha(false)).toBe(false)
    expect(store.loadDictionary()[1].items[0].label).toBe('完成')
    expect(store.isDemoCaptchaEnabled()).toBe(false)
    denied.mockRestore()
    groups[1].items[0].label = '重试'
    expect(store.saveDictionary(groups)).toBe(true)
    expect(store.saveDemoCaptcha(true)).toBe(true)
    expect(localStorage.getItem(key)).toContain('重试')
  })
})
