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
        <path class="visual__path" pathLength="1" :d="TRACK" />
        <path class="visual__pulse" :d="TRACK" pathLength="1" />
        <circle
          v-for="(node, index) in NODES"
          :key="node.x"
          class="visual__node"
          :cx="node.x"
          :cy="node.y"
          r="0.85"
          :style="{ '--i': index }"
        />
        <g class="visual__confirmation">
          <path class="visual__check-glow" :d="CHECK_TRACK" pathLength="1" />
          <path class="visual__check-track" :d="CHECK_TRACK" pathLength="1" />
          <path class="visual__spark" :d="CHECK_TRACK" pathLength="1" />
        </g>
      </svg>
    </div>

    <div class="visual__status">
      <div>
        <p class="visual__caption">{{ ui.statusTitle }}</p>
        <p class="visual__phase">{{ phaseLabel }}</p>
      </div>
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
const NODES = [
  { x: 98, y: 14 },
  { x: 84, y: 7 },
  { x: 72, y: 16 },
  { x: 58, y: 9 },
  { x: 41, y: 9 },
]
const TRACK = 'M' + NODES.map((node) => node.x + ' ' + node.y).join(' L')
const CHECK_TRACK = 'M41 9 L48 16 L62 2'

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
  --dur-enter: 0.5s;
  --grid-line: color-mix(in srgb, var(--c-hairline-dark) 42%, transparent);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: auto 1fr auto auto;
  align-items: center;
  gap: 20px;
  padding: clamp(26px, 3.5vw, 60px);
  border-right: 1px solid var(--c-hairline-dark);
  /* 深墨面 + 两组细线叠出网格，全部取现有令牌，深浅模式下面色不变 */
  background:
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 100% 48px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 48px 100%,
    radial-gradient(
      circle at 75% 38%,
      color-mix(in srgb, var(--c-accent) 10%, transparent),
      transparent 38%
    ),
    var(--c-dark);
  color: var(--c-on-dark);
  animation: rise-in var(--dur-enter) var(--ease-out) backwards;
}

.visual__brand {
  grid-column: 1/-1;
  justify-self: start;
  padding: 8px 20px;
  border: 1px solid var(--c-hairline-dark);
  border-radius: var(--r-pill);
  background: var(--c-dark-2);
  font-size: var(--fs-title);
  letter-spacing: -0.01em;
}

.visual__clock {
  display: grid;
  grid-area: 2/2;
  place-items: center;
  align-self: center;
  text-align: center;
}

.visual__clock > * {
  grid-area: 1 / 1;
}

.visual__dial {
  width: min(24vw, 360px);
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
  font-size: var(--fs-clock);
  font-weight: 520;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.visual__caption {
  color: var(--c-on-dark-soft);
  font-size: var(--fs-mini);
}

.visual__link {
  grid-column: 1/-1;
}
.visual__track {
  display: block;
  width: 100%;
  height: clamp(92px, 10vw, 160px);
}

.visual__confirmation {
  opacity: 0;
  transition: opacity var(--dur-node) var(--ease-out);
}

.visual--confirmed .visual__confirmation {
  opacity: 1;
}

.visual--confirmed :is(.visual__path, .visual__node) {
  opacity: 0.08;
}

.visual__spark {
  fill: none;
  stroke: var(--c-on-dark);
  stroke-linecap: round;
  stroke-width: 1.9;
  stroke-dasharray: 0.001 1.1;
  stroke-dashoffset: 0;
}
.visual--confirmed .visual__spark {
  stroke-dashoffset: -0.999;
  transition: stroke-dashoffset var(--dur-check) var(--ease-out);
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
  stroke-width: 0.85;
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
  stroke-width: 1;
  opacity: 0.15;
  vector-effect: non-scaling-stroke;
  transition:
    stroke var(--dur-node) var(--ease-out),
    opacity var(--dur-node) var(--ease-out);
}

.visual__node {
  fill: var(--c-dark-2);
  stroke: var(--c-on-dark-soft);
  stroke-width: 0.3;
  opacity: 0.5;
  transition: opacity var(--dur-node) var(--ease-out);
}

.visual__pulse {
  fill: none;
  stroke: var(--c-accent);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-dasharray: 0.001 1.1;
  stroke-dashoffset: 0;
  opacity: 0;
}

.visual--live .visual__pulse {
  animation: visual-travel var(--dur-connect) linear both;
}

.visual--live:not(.visual--confirmed) .visual__path {
  stroke: var(--c-accent);
  stroke-dasharray: 1;
  animation: visual-draw var(--dur-connect) linear both;
}

@keyframes visual-draw {
  from {
    stroke-dashoffset: 1;
    opacity: 1;
  }
  to {
    stroke-dashoffset: 0;
    opacity: 1;
  }
}

/* 节点沿轨迹依次点亮：一次性播放，空闲态不挂动画 */
.visual--live .visual__node {
  animation: node-on var(--dur-node) var(--ease-out) both;
  animation-delay: calc(var(--i) * var(--dur-connect) / 4);
}

.visual__status {
  grid-column: 1/-1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px;
  border: 1px solid var(--c-hairline-dark);
  border-radius: var(--r-card);
  background: var(--c-dark-2);
}
.visual__phase {
  font-size: var(--fs-title);
  color: var(--c-accent);
}
.visual__rows {
  display: flex;
  justify-content: space-around;
  flex: 1;
  margin: 0;
  border-left: 1px solid var(--c-hairline-dark);
  font-size: var(--fs-caption);
}
.visual__row dt {
  color: var(--c-on-dark-soft);
}
.visual__row dd {
  margin: 6px 0 0;
}
.visual__foot {
  grid-area: 2/1;
}
.visual__slogan {
  font-size: var(--fs-login);
  font-weight: 600;
  white-space: pre-line;
  line-height: 1.25;
}
.visual__note {
  text-wrap: balance;
  margin-top: 18px;
  color: var(--c-on-dark-soft);
  line-height: 1.85;
  font-size: var(--fs-body);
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
    stroke-dashoffset: 0;
  }
  10% {
    opacity: 1;
  }
  88% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    stroke-dashoffset: -1;
  }
}

@media (max-width: 900px) {
  .visual {
    display: flex;
    justify-content: space-between;
    padding: 0 20px;
  }
  .visual__status,
  .visual__link,
  .visual__foot {
    display: none;
  }
  .visual__dial {
    width: 116px;
  }
  .visual__time {
    font-size: var(--fs-title);
  }
  .visual__caption {
    display: none;
  }
}
</style>
