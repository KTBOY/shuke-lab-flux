import type { FoldBarStyleConfig } from 'sk-chart-duo'

// 沿用 sh-design 换肤示例的渐变结构，配成蓝色纸面。
export const operationVolumeStyle: FoldBarStyleConfig = {
  barGradient: {
    active: [
      [0, '#2546B8'],
      [0.42, '#3569DC'],
      [0.82, '#BFD4FA'],
      [1, '#EDF4FF'],
    ],
    normal: [
      [0, '#305BC6'],
      [0.42, '#4C83E8'],
      [0.82, '#C9DDFC'],
      [1, '#F0F6FF'],
    ],
  },
  foldGradient: [
    [0, '#92B8F3'],
    [0.38, '#BED5FA'],
    [1, '#F2F7FF'],
  ],
  pill: {
    gradient: [
      [0, '#F1F7FF'],
      [0.45, '#B7D5FF'],
      [1, '#4B89E7'],
    ],
    shadow: { color: '#3565B7', opacity: 0.75 },
  },
}
