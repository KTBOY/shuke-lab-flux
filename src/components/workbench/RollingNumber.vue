<!--
 * @Author: zlc
 * @Description: 逐位滚动数字 —— 每位数字是一条 0–9 的竖带，目标值变化时竖带按位平移过去，
 *               读数因此从当前值滚到目标值，而不是从 0 重来。视觉层对读屏隐藏，
 *               aria-live 只播报目标值，滚动途中不逐帧念数。
-->
<template>
  <span class="roll">
    <span class="roll__visual" aria-hidden="true">
      <span
        v-for="cell in cells"
        :key="cell.key"
        class="roll__cell"
        :class="{ 'roll__cell--digit': cell.digit !== null }"
        :style="cell.style"
      >
        <span v-if="cell.digit !== null" class="roll__strip">
          <span v-for="value in DIGITS" :key="value" class="roll__digit">{{ value }}</span>
        </span>
        <span v-else class="roll__static">{{ cell.char }}</span>
      </span>
    </span>
    <span class="sr-only" aria-live="polite">{{ formatted }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref } from 'vue'

defineOptions({ name: 'Workbench-RollingNumber' })

interface Props {
  /** 目标值：展示文案由它格式化，滚动途中不出现第二种格式 */
  value: number
  decimals?: number
  grouping?: boolean
  prefix?: string
  suffix?: string
  /** 入场时从 0 滚到目标值；减动效下与普通用法一样直接落终值 */
  intro?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  decimals: 0,
  grouping: false,
  prefix: '',
  suffix: '',
  intro: false,
})

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/** 每列错开一点再起步，滚起来才读得出「逐位」而不是整块平移 */
const STAGGER_MS = 42
const MAX_STAGGER_MS = 210

/**
 * 入场滚动：首帧先把竖带停在 0，下一帧再放开，transition 才有着力点；
 * 减动效下不拆这两帧，数字直接落终值。
 */
const armed = ref(!props.intro || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
let rafId: number | null = null

onMounted(() => {
  if (armed.value) return
  rafId = requestAnimationFrame(() => {
    rafId = requestAnimationFrame(() => {
      armed.value = true
      rafId = null
    })
  })
})

onScopeDispose(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})

const formatted = computed(() => {
  const fixed = props.value.toFixed(props.decimals)
  const [intPart, decPart] = fixed.split('.')
  const grouped = props.grouping ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : intPart
  return `${props.prefix}${grouped}${decPart ? `.${decPart}` : ''}${props.suffix}`
})

interface RollCell {
  key: string
  char: string
  digit: number | null
  style: Record<string, string> | undefined
}

const cells = computed<RollCell[]>(() => {
  const chars = formatted.value.split('')
  return chars.map((char, index) => {
    /* key 按「从右数第几位」取：位数变化时低位列原地继续滚，高位列新增或收起 */
    const position = chars.length - 1 - index
    const isDigit = char >= '0' && char <= '9'
    const digit = isDigit ? (armed.value ? Number(char) : 0) : null
    return {
      key: `${position}${isDigit ? 'd' : 's'}`,
      char,
      digit,
      style: isDigit
        ? {
            '--digit': String(digit),
            '--step': `${Math.min(index * STAGGER_MS, MAX_STAGGER_MS)}ms`,
          }
        : undefined,
    }
  })
})
</script>

<style scoped>
.roll {
  --dur-roll: 0.58s;
  --ease-roll: cubic-bezier(0.16, 0.85, 0.24, 1);
  display: inline-flex;
  align-items: baseline;
}

.roll__visual {
  display: inline-flex;
  align-items: flex-start;
  height: 1.15em;
  line-height: 1.15;
}

.roll__cell {
  display: inline-block;
  height: 1.15em;
  overflow: hidden;
}

.roll__cell--digit {
  width: 0.62em;
  mask-image: linear-gradient(transparent, var(--c-ink) 12% 88%, transparent);
}

.roll__strip {
  display: flex;
  flex-direction: column;
  transform: translateY(calc(var(--digit) * -10%));
  transition: transform var(--dur-roll) var(--ease-roll) var(--step, 0ms);
}

.roll__digit {
  height: 1.15em;
  line-height: 1.15;
  text-align: center;
}

.roll__static {
  display: inline-block;
  height: 1.15em;
}
</style>
