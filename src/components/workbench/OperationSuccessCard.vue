<template>
  <section class="panel success" @keydown.esc="reset">
    <header class="panel__head">
      <h2 class="panel__title" tabindex="-1" ref="heading">{{ ui.title }}</h2>
      <span class="label muted">{{ ui.caliber }}</span>
    </header>
    <div v-if="rate.total" class="success__body tnum">
      <div class="success__ring" @pointermove="move" @pointerleave="rest" @pointercancel="rest">
        <div ref="face" class="success__face" aria-hidden="true">
          <svg
            viewBox="0 0 204 204"
            fill="none"
            stroke-width="20"
            :style="{ '--step': segmented ? 270 / rate.total + 'deg' : '360deg' }"
          >
            <defs>
              <linearGradient :id="id" x1="1" y1="1" x2="0" y2="0">
                <stop stop-color="var(--c-mint)" />
                <stop offset="1" stop-color="var(--c-ocean)" />
              </linearGradient>
            </defs>
            <!-- 整圆按 400 等分，左下起顺时针取 300 份。 -->
            <g transform="rotate(135 102 102)">
              <circle
                v-for="item in items"
                :key="item.key"
                cx="102"
                cy="102"
                r="88"
                pathLength="400"
                :stroke="item.key === 'failed' ? 'var(--c-series-red)' : 'url(#' + id + ')'"
                :stroke-dasharray="(item.n / rate.total) * 300 + ' 400'"
                :stroke-dashoffset="item.key === 'failed' ? -progress * 3 : 0"
                :opacity="active && active !== item.key ? 0.16 : 1"
              />
              <path
                v-if="!segmented && failed && progress > 97"
                d="M169 102h7"
                stroke="var(--c-failure)"
                stroke-width="3"
                :transform="'rotate(' + (progress + 100) * 1.35 + ' 102 102)'"
              />
            </g>
          </svg>
        </div>
        <div
          class="success__center"
          aria-live="polite"
          aria-atomic="true"
          :class="{ success__failure: active === 'failed' }"
        >
          <strong
            >{{ selected ? selected.n : percent(progress)
            }}<small>{{ selected ? ui.times : ui.unit }}</small></strong
          >
          <span>{{
            selected
              ? selected.label + ' · ' + percent((selected.n / rate.total) * 100) + ui.unit
              : ui.count.replace('{total}', String(rate.total))
          }}</span>
        </div>
      </div>
      <div class="success__stats">
        <button
          v-for="item in items"
          :key="item.key"
          type="button"
          :disabled="!item.n"
          :data-key="item.key"
          :class="{ success__failure: item.key === 'failed' }"
          :aria-pressed="pinned === item.key"
          @pointerenter="
            (e) => {
              if (e.pointerType === 'mouse' && item.n) hovered = item.key
            }
          "
          @pointerleave="hovered = null"
          @focus="
            (e) => {
              if ((e.currentTarget as HTMLElement).matches(':focus-visible')) focused = item.key
            }
          "
          @blur="focused = null"
          @click="toggle(item.key)"
        >
          {{ item.label }}<b>{{ item.n }}</b>
        </button>
      </div>
      <RouterLink
        class="success__logs"
        :to="{ name: ROUTE_NAME.operationLogs, query: { result: pinned ?? undefined } }"
        >{{
          locked
            ? ui.logs.replace('{result}', locked.label).replace('{count}', String(locked.n))
            : ui.allLogs
        }}</RouterLink
      >
    </div>
    <p v-else class="muted">{{ ui.empty }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, useId, useTemplateRef, watch, nextTick } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI } from '@/data/workbench'
import type { OperationResult } from '@/data/workbench'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Workbench-OperationSuccessCard' })
interface Props {
  config: Readonly<Record<string, unknown>>
}
withDefaults(defineProps<Props>(), { config: () => ({}) })
const ui = WORKBENCH_UI.operationSuccess
const { snapshot } = useWorkbench()
const rate = computed(() => snapshot.value.operationSuccess)
const progress = computed(() => rate.value.percent ?? 0)
const failed = computed(() => rate.value.total - rate.value.ok)
// 在最小表盘上，每段至少保留约 5px 的弧长。
const segmented = computed(() => rate.value.total <= 72)
const id = useId()
const heading = useTemplateRef('heading')
const items = computed(
  () =>
    [
      { key: 'success', label: ui.ok, n: rate.value.ok },
      { key: 'failed', label: ui.failed, n: failed.value },
    ] as const,
)
const pinned = ref<OperationResult | null>(null)
const hovered = ref<OperationResult | null>(null)
const focused = ref<OperationResult | null>(null)
const active = computed(() => focused.value ?? hovered.value ?? pinned.value)
const selected = computed(() => items.value.find((i) => i.key === active.value))
const locked = computed(() => items.value.find((i) => i.key === pinned.value))
function percent(n: number) {
  return n > 0 && n < 0.1 ? '<0.1' : n < 100 && n.toFixed(1) === '100.0' ? '>99.9' : n.toFixed(1)
}
function reset() {
  pinned.value = focused.value = hovered.value = null
}
function toggle(key: OperationResult) {
  const next = pinned.value === key ? null : key
  reset()
  pinned.value = next
}
watch(items, (list) => {
  for (const item of list) {
    if (item.n) continue
    if (
      (document.activeElement?.getAttribute('data-key') === item.key &&
        heading.value?.closest('section')?.contains(document.activeElement)) ||
      (!rate.value.total && heading.value?.closest('section')?.contains(document.activeElement))
    )
      void nextTick(() => heading.value?.focus())
    for (const state of [focused, hovered, pinned]) if (state.value === item.key) state.value = null
  }
})
watch(failed, (count, previous) => {
  if (count > previous && !motion?.matches) {
    face.value
      ?.querySelector('circle:nth-child(2)')
      ?.animate?.([{ strokeWidth: 26 }, { strokeWidth: 20 }], 260)
  }
})
const face = useTemplateRef('face')
const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
let frame = 0
function rest() {
  cancelAnimationFrame(frame)
  face.value?.removeAttribute('style')
}
function move(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || motion?.matches) return
  const target = e.currentTarget as HTMLElement
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    if (!face.value) return
    const box = target.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width - 0.5
    const y = (e.clientY - box.top) / box.height - 0.5
    face.value.style.transform =
      'perspective(460px) rotateX(' + -6 * y + 'deg) rotateY(' + 6 * x + 'deg)'
  })
}
motion?.addEventListener('change', rest)
window.addEventListener('blur', rest)
onScopeDispose(() => {
  rest()
  motion?.removeEventListener('change', rest)
  window.removeEventListener('blur', rest)
})
</script>

<style scoped>
.success {
  --dur-fill: 320ms;
  --dur-state: 160ms;
  --ease: ease-out;
  color: var(--c-ink);
}
.success__body,
.success__center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: var(--fs-caption);
  color: var(--c-ink-2);
}
.success__body {
  flex: 1;
}
.success__ring {
  width: clamp(176px, 64%, 232px);
  aspect-ratio: 1.17;
  position: relative;
  display: grid;
  place-items: center;
}
.success__face {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transition: transform var(--dur-state) var(--ease);
}
/* 270° 表盘，每格对应一次操作。密度过高时连续绘制，保留真实占比。 */
.success svg {
  width: 100%;
  mask:
    conic-gradient(from 225deg, currentColor var(--sweep, 270deg), transparent 0),
    repeating-conic-gradient(
      from 225deg,
      transparent,
      currentColor 0.7deg,
      currentColor calc(var(--step) - 0.7deg),
      transparent var(--step)
    );
  mask-composite: intersect;
  animation: reveal var(--dur-fill) var(--ease);
}
@property --sweep {
  syntax: '<angle>';
  inherits: false;
  initial-value: 270deg;
}
@keyframes reveal {
  from {
    --sweep: 0deg;
  }
}
.success circle {
  transition:
    stroke-dasharray var(--dur-fill),
    stroke-dashoffset var(--dur-fill),
    opacity var(--dur-state);
}
.success__center {
  padding-top: 16%;
}
.success__center strong {
  color: var(--c-ink);
  font-size: var(--fs-display);
  font-weight: 650;
  letter-spacing: -0.05em;
  line-height: 1;
}
.success__center small {
  font-size: var(--fs-title);
  margin-left: 3px;
}
.success__stats {
  display: flex;
  width: 100%;
  gap: 10px;
}
.success__stats button {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-height: 44px;
  padding: 0 12px;
  border-radius: var(--r-control);
  background: color-mix(in srgb, currentColor 7%, transparent);
  color: var(--c-gauge);
}
.success__stats button::before {
  content: '';
  width: 7px;
  height: 7px;
  background: currentColor;
  border-radius: var(--r-pill);
}
.success__stats b {
  margin-left: auto;
  font-size: var(--fs-title);
}
.success__stats button:is(:enabled:hover, :focus-visible, [aria-pressed='true']) {
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.success__stats [aria-pressed='true'] {
  outline: 1px solid;
}
.success .success__failure,
.success__failure strong {
  color: var(--c-failure);
}
.success__logs {
  color: inherit;
  padding: 4px;
  text-decoration: none;
}
.success__logs:is(:hover, :focus-visible) {
  text-decoration: underline;
}
</style>
