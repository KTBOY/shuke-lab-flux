/**
 * @Author: zlc
 * @Description: tokens.css 的 color-scheme 契约 —— 浅色套声明 light、深色套声明 dark，
 *               让 UA 控件（滚动条 / 下拉 / 日期）跟随站点主题而不是系统偏好；
 *               由 vitest 把真实样式表注入文档后读计算值，用例里不复制声明。
 */
import { afterEach, describe, expect, it } from 'vitest'
import '@/styles/tokens.css'

function rootColorScheme(): string {
  return getComputedStyle(document.documentElement).colorScheme
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
})

describe('tokens.css color-scheme', () => {
  it('未设 data-theme 时根元素为 light', () => {
    expect(rootColorScheme()).toBe('light')
  })

  it('data-theme=dark 时翻成 dark，摘掉属性后回到 light', () => {
    document.documentElement.setAttribute('data-theme', 'dark')
    expect(rootColorScheme()).toBe('dark')

    document.documentElement.removeAttribute('data-theme')
    expect(rootColorScheme()).toBe('light')
  })
})
