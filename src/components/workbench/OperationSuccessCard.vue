<template>
  <section class="panel success" @keydown.esc="reset">
    <header class="panel__head">
      <h2 class="panel__title" tabindex="-1" ref="heading">{{ ui.title }}</h2>
      <span class="label muted">{{ ui.caliber }}</span>
    </header>
    <div v-if="rate.total" class="success__body tnum">
      <div class="success__ring" @pointermove="move" @pointerleave="rest" @pointercancel="rest">
        <div ref="face" class="success__face" aria-hidden="true">
          <span class="success__ticks"></span>
          <svg viewBox="0 0 204 204" fill="none" stroke-width="11">
            <defs>
              <linearGradient :id="id" x2="1" y2="1">
                <stop stop-color="var(--c-mint)" />
                <stop offset="1" stop-color="var(--c-ocean)" />
              </linearGradient>
            </defs>
            <g transform="rotate(-90 102 102)">
              <circle
                v-for="item in items"
                :key="item.key"
                cx="102"
                cy="102"
                r="82"
                pathLength="100"
                :stroke="item.key === 'failed' ? 'var(--c-failure)' : 'url(#' + id + ')'"
                :stroke-dasharray="(item.n / rate.total) * 100 + ' 100'"
                :stroke-dashoffset="item.key === 'failed' ? -progress : 0"
                :opacity="active && active !== item.key ? 0.28 : 1"
              />
              <circle cx="102" cy="102" r="87" stroke="var(--c-gauge)" stroke-width="1" />
              <path
                v-if="failed && progress > 97"
                d="M192 102h10"
                stroke="var(--c-failure)"
                stroke-width="3"
                :transform="'rotate(' + (progress - 100) * 1.8 + ' 102 102)'"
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
              : ui.caption
          }}</span>
        </div>
      </div>
      <div class="success__stats">
        <div>
          {{ ui.count }}<b>{{ rate.total }}</b>
        </div>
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
      ?.animate?.([{ strokeWidth: 16 }, { strokeWidth: 11 }], 260)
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
    face.value.style.setProperty('--light', 50 + x * 80 + '% ' + (50 + y * 80) + '%')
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
  color: var(--c-gauge);
}
.success__body,
.success__center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 6px;
  font-size: var(--fs-caption);
}
.success__ring {
  width: clamp(148px, 54%, 204px);
  flex: none;
  aspect-ratio: 1;
  position: relative;
  display: grid;
  place-items: center;
}
.success__face,
.success__ticks,
.success__face:after {
  position: absolute;
  inset: 0;
  border-radius: var(--r-pill);
}
.success__ticks {
  background:
    repeating-conic-gradient(var(--c-accent-deep) 0 2deg, transparent 2deg 90deg),
    repeating-conic-gradient(currentColor 0 1deg, transparent 1deg 6deg);
  mask: radial-gradient(closest-side, transparent 94%, black 95%);
}
.success__face {
  transition: transform var(--dur-state) var(--ease);
}
.success__face:after {
  content: '';
  background: radial-gradient(
    circle at var(--light, 30% 20%),
    var(--c-accent-soft),
    transparent 42%
  );
  opacity: 0.45;
  mask: radial-gradient(closest-side, transparent 78%, black 81%, transparent 85%);
}
.success svg {
  width: 100%;
  mask: conic-gradient(black var(--sweep, 360deg), transparent 0);
  filter: drop-shadow(0 2px 1px color-mix(in srgb, currentColor 26%, transparent));
  animation: reveal var(--dur-fill) var(--ease);
}
@property --sweep {
  syntax: '<angle>';
  inherits: false;
  initial-value: 360deg;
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
.success__center strong {
  font-size: var(--fs-metric);
  font-weight: 500;
  line-height: 1;
}
.success__center small {
  font-size: var(--fs-title);
}
.success__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: 100%;
  text-align: center;
}
.success__stats > * {
  min-height: 44px;
  padding: 6px;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  border-radius: var(--r-control);
}
.success__stats div {
  color: var(--c-total);
}
.success__stats b {
  display: block;
  font-size: var(--fs-title);
}
.success__stats button:enabled {
  cursor: pointer;
}
.success__stats button:is(:enabled:hover, :focus-visible, [aria-pressed='true']) {
  background: color-mix(in srgb, currentColor 9%, transparent);
}
.success__stats [aria-pressed='true'] {
  outline: 1px solid;
}
.success .success__failure {
  color: var(--c-failure);
}
.success__logs {
  color: var(--c-ink-3);
  padding: 4px;
  text-decoration: none;
}
.success__logs:is(:hover, :focus-visible) {
  text-decoration: underline;
  color: var(--c-gauge);
}
</style>
