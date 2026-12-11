<!--
 * @Author: zlc
 * @Description: 登录左栏 —— 深墨网格面上的刻度时钟（读设备时间，页面隐藏时暂停）、登录链路轨迹与演示状态卡。
 *               轨迹只在登录成功阶段点亮，空闲保持静态；时钟每秒走一格，隐藏页面时不空转。
-->
<template>
  <section class="visual" :class="{ 'visual--live': live, 'visual--confirmed': confirmed }">
    <span class="visual__brand">{{ BRAND }}</span>

    <div class="visual__clock">
      <svg class="visual__dial" viewBox="0 0 100 100" aria-hidden="true">
        <line
          v-for="tick in TICKS"
          :key="tick"
          class="visual__tick"
          x1="50"
          y1="5"
          x2="50"
          :y2="tick % 5 === 0 ? 12 : 8.5"
          :class="{ 'visual__tick--lit': (second - tick + 60) % 60 < 15 }"
          :transform="`rotate(${tick * 6} 50 50)`"
        />
        <circle class="visual__dial-ring" cx="50" cy="50" r="36" />
      </svg>
      <div>
        <p class="visual__time tnum">{{ timeText }}</p>
        <p class="visual__caption">{{ ui.clockCaption }} · {{ dateText }}</p>
      </div>
    </div>

    <div class="visual__link">
      <svg class="visual__track" viewBox="0 0 100 24" aria-hidden="true">
        <path class="visual__path" :d="TRACK" />
        <path class="visual__pulse" :d="TRACK" pathLength="1" />
        <circle
          v-for="(node, index) in NODES"
          :key="node.x"
          class="visual__node"
          :cx="node.x"
          :cy="node.y"
          r="1.8"
          :style="{ '--i': index }"
        />
        <g class="visual__confirmation">
          <path class="visual__check-glow" :d="CHECK_TRACK" pathLength="1" />
          <path class="visual__check-track" :d="CHECK_TRACK" pathLength="1" />
          <circle cx="40" cy="10" r="0.85" />
          <circle cx="47" cy="17" r="0.85" />
          <circle cx="61" cy="5" r="0.85" />
        </g>
      </svg>
      <p class="visual__caption">{{ ui.trackCaption }}</p>
    </div>

    <div class="visual__status">
      <p class="visual__caption">{{ ui.statusTitle }}</p>
      <p class="visual__phase" aria-live="polite">{{ phaseLabel }}</p>
      <dl class="visual__rows">
        <div v-for="row in ui.statusRows" :key="row.id" class="visual__row">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </div>

    <div class="visual__foot">
      <p class="visual__slogan">{{ LOGIN_UI.slogan }}</p>
      <p class="visual__note">{{ LOGIN_UI.visualNote }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref } from 'vue'
import { BRAND, LOGIN_UI } from '@/data/dashboard'
import { LOGIN_VISUAL_UI } from '@/data/login'
import type { LoginPhase } from '@/data/login'

defineOptions({ name: 'Login-Visual' })

interface Props {
  phase: LoginPhase
}

const props = defineProps<Props>()

const ui = LOGIN_VISUAL_UI
const TICKS = Array.from({ length: 60 }, (_, index) => index)
const TRACK = 'M4 18 Q 14 4 27 8 Q 38 12 50 12 Q 62 12 73 6 Q 83 1 96 14'
const CHECK_TRACK = 'M40 10 L47 17 L61 5'
const NODES = [
  { x: 4, y: 18 },
  { x: 27, y: 8 },
  { x: 50, y: 12 },
  { x: 73, y: 6 },
  { x: 96, y: 14 },
]

const now = ref(Date.now())
let timer: number | null = null

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

const timeText = computed(() => {
  const date = new Date(now.value)
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
})

const dateText = computed(() => {
  const date = new Date(now.value)
  return `${date.getMonth() + 1}月${date.getDate()}日`
})

const second = computed(() => new Date(now.value).getSeconds())

/** 轨迹只在成功阶段点亮：校验通过（morphing）时左栏保持静态 */
const live = computed(() => props.phase !== 'idle' && props.phase !== 'morphing')
const confirmed = computed(() => props.phase === 'confirmed' || props.phase === 'navigating')
const phaseLabel = computed(() => ui.phaseLabel[props.phase])

function stop(): void {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
}

function start(): void {
  if (timer === null) timer = window.setInterval(() => (now.value = Date.now()), 1000)
}

/** 页面隐藏时停表，回来时立刻补一格再继续走 */
function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    stop()
    return
  }
  now.value = Date.now()
  start()
}

onMounted(() => {
  now.value = Date.now()
  start()
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onScopeDispose(() => {
  stop()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<style scoped>
.visual {
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
  --dur-node: 0.3s;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  padding: clamp(22px, 4vw, 46px);
  border-right: 1px solid var(--c-hairline-dark);
  /* 深墨面 + 两组细线叠出网格，全部取现有令牌，深浅模式下面色不变 */
  background:
    linear-gradient(var(--c-hairline-dark) 1px, transparent 1px) 0 0 / 100% 34px,
    linear-gradient(90deg, var(--c-hairline-dark) 1px, transparent 1px) 0 0 / 34px 100%,
    var(--c-dark);
  color: var(--c-on-dark);
  animation: rise-in 0.5s var(--ease-out) backwards;
}

.visual__brand {
  align-self: flex-start;
  padding: 8px 20px;
  border: 1px solid var(--c-hairline-dark);
  border-radius: var(--r-pill);
  background: var(--c-dark-2);
  font-size: var(--fs-title);
  letter-spacing: -0.01em;
}

.visual__clock {
  display: grid;
  place-items: center;
  align-self: center;
  text-align: center;
}

.visual__clock > * {
  grid-area: 1 / 1;
}

.visual__dial {
  width: clamp(150px, 22vw, 300px);
  aspect-ratio: 1;
  border-radius: var(--r-pill);
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--c-accent) 14%, transparent),
    transparent 71%
  );
}

.visual__tick {
  stroke: var(--c-on-dark-soft);
  stroke-width: 0.55;
  opacity: 0.42;
}

.visual__tick--lit {
  stroke: var(--c-accent);
  opacity: 1;
  stroke-linecap: round;
}

.visual__dial-ring {
  fill: none;
  stroke: var(--c-hairline-dark);
  stroke-width: 0.5;
}

.visual__time {
  font-size: var(--fs-display);
  font-weight: 520;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.visual__caption {
  color: var(--c-on-dark-soft);
  font-size: var(--fs-mini);
}

.visual__track {
  display: block;
  width: 100%;
  height: clamp(54px, 8vw, 100px);
}

.visual__confirmation {
  opacity: 0;
  transition: opacity var(--dur-node) var(--ease-out);
}

.visual--confirmed .visual__confirmation {
  opacity: 1;
}

.visual--confirmed :is(.visual__path, .visual__node) {
  opacity: 0.18;
}

.visual__confirmation circle {
  fill: var(--c-on-dark);
}

.visual__check-track,
.visual__check-glow {
  fill: none;
  stroke: var(--c-accent);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset var(--dur-check) var(--ease-out);
}

.visual__check-track {
  stroke-width: 1.3;
}

.visual__check-glow {
  stroke-width: 4;
  opacity: 0.25;
}

.visual--confirmed :is(.visual__check-track, .visual__check-glow) {
  stroke-dashoffset: 0;
}

.visual__path {
  fill: none;
  stroke: var(--c-on-dark-soft);
  stroke-width: 1.5;
  opacity: 0.45;
  vector-effect: non-scaling-stroke;
  transition:
    stroke 0.3s var(--ease-out),
    opacity 0.3s var(--ease-out);
}

.visual__node {
  fill: var(--c-dark-2);
  stroke: var(--c-on-dark-soft);
  stroke-width: 0.6;
  transition: opacity var(--dur-node) var(--ease-out);
}

.visual__pulse {
  fill: none;
  stroke: var(--c-accent);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-dasharray: 0.07 1.1;
  stroke-dashoffset: 0.08;
  opacity: 0;
}

.visual--live .visual__pulse {
  animation: visual-travel var(--dur-connect) linear both;
}

.visual--live:not(.visual--confirmed) .visual__path {
  stroke: var(--c-accent);
  opacity: 1;
}

/* 节点沿轨迹依次点亮：一次性播放，空闲态不挂动画 */
.visual--live .visual__node {
  animation: node-on var(--dur-node) var(--ease-out) both;
  animation-delay: calc(var(--i) * var(--dur-connect) / 5);
}

.visual__status {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--c-hairline-dark);
  border-radius: var(--r-card);
  background: var(--c-dark-2);
}

.visual__phase {
  font-size: var(--fs-title);
  font-weight: 500;
}

.visual__rows {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 4px 0 0;
}

.visual__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: var(--fs-mini);
}

.visual__row dt {
  color: var(--c-on-dark-soft);
}

.visual__row dd {
  margin: 0;
}

.visual__slogan {
  font-size: var(--fs-metric);
  font-weight: 300;
  letter-spacing: -0.02em;
  line-height: 1.3;
}

.visual__note {
  margin-top: 8px;
  color: var(--c-on-dark-soft);
  font-size: var(--fs-label);
}

@keyframes node-on {
  from {
    fill: var(--c-dark-2);
  }

  to {
    fill: var(--c-accent);
  }
}

@keyframes visual-travel {
  0% {
    opacity: 0;
    stroke-dashoffset: 0.08;
  }
  10% {
    opacity: 1;
  }
  88% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    stroke-dashoffset: -1.01;
  }
}

@media (max-width: 900px) {
  .visual {
    gap: 14px;
    padding: 18px;
    border-right: 0;
    border-bottom: 1px solid var(--c-hairline-dark);
  }

  /* 窄屏只留品牌、时钟与状态，轨迹由表单区的等价节点接手 */
  .visual__link,
  .visual__foot {
    display: none;
  }

  .visual__dial {
    width: 150px;
  }

  .visual__time {
    font-size: var(--fs-metric);
  }

  .visual__slogan {
    font-size: var(--fs-title);
  }
}
</style>
