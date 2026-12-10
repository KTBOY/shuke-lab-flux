<!--
 * @Author: zlc
 * @Description: 登录左栏 —— 深墨网格面上的刻度时钟（读设备时间，页面隐藏时暂停）、登录链路轨迹与演示状态卡。
 *               轨迹只在登录成功阶段点亮，空闲保持静态；时钟每秒走一格，隐藏页面时不空转。
-->
<template>
  <section class="visual" :class="{ 'visual--live': live }">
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
          :y2="tick % 3 === 0 ? 12 : 8"
          :transform="`rotate(${tick * 30} 50 50)`"
        />
        <line
          class="visual__hand"
          x1="50"
          y1="50"
          x2="50"
          y2="27"
          :transform="`rotate(${hourDeg} 50 50)`"
        />
        <line
          class="visual__hand visual__hand--minute"
          x1="50"
          y1="50"
          x2="50"
          y2="17"
          :transform="`rotate(${minuteDeg} 50 50)`"
        />
      </svg>
      <div>
        <p class="visual__time tnum">{{ timeText }}</p>
        <p class="visual__caption">{{ ui.clockCaption }} · {{ dateText }}</p>
      </div>
    </div>

    <div class="visual__link">
      <svg class="visual__track" viewBox="0 0 100 24" aria-hidden="true">
        <path class="visual__path" d="M4 18 C 22 2, 34 22, 50 12 S 80 2, 96 14" />
        <circle
          v-for="(node, index) in NODES"
          :key="node.x"
          class="visual__node"
          :cx="node.x"
          :cy="node.y"
          r="1.8"
          :style="{ '--i': index }"
        />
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
const TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
/** 轨迹上的五个节点，坐标取自路径的近似落点 */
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

const hourDeg = computed(() => {
  const date = new Date(now.value)
  return (date.getHours() % 12) * 30 + date.getMinutes() * 0.5
})

const minuteDeg = computed(() => {
  const date = new Date(now.value)
  return date.getMinutes() * 6 + date.getSeconds() * 0.1
})

/** 轨迹只在成功阶段点亮：校验通过（morphing）时左栏保持静态 */
const live = computed(() => props.phase !== 'idle' && props.phase !== 'morphing')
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
  display: flex;
  align-items: center;
  gap: 16px;
}

.visual__dial {
  flex: none;
  width: 76px;
  height: 76px;
}

.visual__tick {
  stroke: var(--c-on-dark-soft);
  stroke-width: 1;
}

.visual__hand {
  stroke: var(--c-on-dark);
  stroke-width: 2.4;
  stroke-linecap: round;
}

.visual__hand--minute {
  stroke-width: 1.6;
}

.visual__time {
  font-size: var(--fs-metric);
  font-weight: 300;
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
  height: 54px;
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
}

.visual--live .visual__path {
  stroke: var(--c-accent);
  opacity: 1;
}

/* 节点沿轨迹依次点亮：一次性播放，空闲态不挂动画 */
.visual--live .visual__node {
  animation: node-on var(--dur-node) var(--ease-out) both;
  animation-delay: calc(var(--i) * 70ms);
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

  .visual__slogan {
    font-size: var(--fs-title);
  }
}
</style>
