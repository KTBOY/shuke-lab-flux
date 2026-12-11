import { fluxThemeToTokens, mixFluxRgb, fluxRgbToHex } from '@/data/themeBridge'
import type { FluxRgb, FluxTheme } from '@/data/fluxThemes'
import type { WorkbenchBucket } from '@/data/workbenchStats'

const LIGHT: FluxRgb = [1, 1, 1]
const DARK: FluxRgb = [0, 0, 0]

export function normalizeBrandHex(input: string): string | null {
  const value = input.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(value)) return `#${[...value].map((digit) => digit + digit).join('')}`
  return /^[0-9a-f]{6}$/.test(value) ? `#${value}` : null
}

function hexToRgb(hex: string): FluxRgb {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ]
}

export function brandColorTheme(input: string): FluxTheme | null {
  const hex = normalizeBrandHex(input)
  if (!hex) return null
  const rgb = hexToRgb(hex)
  return {
    id: 'custom',
    en: hex.toUpperCase(),
    cn: FLUX_PREVIEW_UI.customName,
    paid: hex,
    colors: [mixFluxRgb(rgb, LIGHT, 0.28), rgb, mixFluxRgb(rgb, DARK, 0.24)],
  }
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}

export const MIN_TEXT_CONTRAST = 4.5

export function textContrast(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function previewThemeTokens(theme: FluxTheme, dark: boolean): Record<string, string> {
  const tokens = fluxThemeToTokens(theme)
  const accent = tokens['--c-accent']
  const light = fluxRgbToHex(LIGHT)
  const ink = fluxRgbToHex(DARK)
  tokens['--c-accent-on'] = textContrast(light, accent) > textContrast(ink, accent) ? light : ink
  if (dark) {
    tokens['--c-accent-deep'] = fluxRgbToHex(mixFluxRgb(theme.colors[1], LIGHT, 0.35))
    tokens['--c-accent-soft'] = fluxRgbToHex(mixFluxRgb(theme.colors[2], DARK, 0.8))
  }
  return tokens
}

export function previewThemeCss(theme: FluxTheme): string {
  const block = (selector: string, tokens: Record<string, string>): string =>
    `${selector} {\n${Object.entries(tokens)
      .map(([name, value]) => `  ${name}: ${value};`)
      .join('\n')}\n}`
  const light = previewThemeTokens(theme, false)
  const dark = previewThemeTokens(theme, true)
  const overrides = Object.fromEntries(
    Object.entries(dark).filter(([name, value]) => value !== light[name]),
  )
  return `${block(':root', light)}\n\n${block(':root[data-theme="dark"]', overrides)}\n`
}

export const FLUX_PREVIEW_UI = {
  title: '仪表盘预览',
  appearance: '预览外观',
  light: '浅色',
  dark: '深色',
  brandColor: '品牌色',
  customName: '自定义',
  hexPlaceholder: '#2e7aff',
  hexError: '输入 3 位或 6 位十六进制颜色，例如 #2e7aff。',
  resetBrand: '使用预设色',
  activity: '内容浏览',
  activityUnit: '次',
  chartHint: '移动指针或按方向键查看读数',
  buttonSample: '查看完整工作台',
  chartCaption: '近 5 日 · 示例数据',
  tableTitle: '内容计划',
  columns: ['项目', '进度'],
  rows: [
    { name: '主题文档', progress: 80 },
    { name: '首页演示', progress: 60 },
  ],
  contrast: '文字对比度',
  bodyPair: '正文 / 卡片',
  buttonPair: '按钮文字 / 底色',
  contrastPass: '达标',
  contrastFail: '低于 4.5:1',
  copyCss: '复制主题 CSS',
  copied: 'CSS 已复制',
  copyFallback: '已选中 CSS，按 Ctrl+C 或 ⌘C 复制。',
  example: '在 Vue 项目里使用',
  cssLabel: '主题 CSS',
  exampleCode: `<!-- 将上方的 CSS 保存为 flux-theme.css -->
<script setup lang="ts">
import './flux-theme.css'

function toggleAppearance() {
  const root = document.documentElement
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <button class="action" @click="toggleAppearance">
    切换外观
  </button>
</template>

<style scoped>
.action {
  background: var(--c-accent);
  color: var(--c-accent-on);
  border: 2px solid var(--c-accent-deep);
}
</style>`,
}

export const FLUX_PREVIEW_BUCKETS: readonly WorkbenchBucket[] = [18, 26, 22, 44, 33].map(
  (count, index) => ({ start: index, label: `12/${index + 5}`, count }),
)
