<!--
 * @Author: zlc
 * @Description: 数字口径触发器 —— 展开看「这个数怎么来的」：口径说明、输入项、计算式、数据状态。
 *               面板 Teleport 到 body，不占卡片高度，也不会被卡片的 overflow 裁掉。
-->
<template>
  <button
    ref="triggerEl"
    type="button"
    class="prov__trigger"
    :class="{ 'prov__trigger--dark': tone === 'dark' }"
    :aria-label="item.ariaLabel"
    :aria-expanded="open ? 'true' : 'false'"
    :aria-controls="panelId"
    @click="toggle"
  >
    {{ shared.trigger }}
  </button>

  <Teleport to="body">
    <div
      v-show="open"
      :id="panelId"
      ref="panelEl"
      class="prov__panel"
      role="dialog"
      :aria-label="item.title"
      tabindex="-1"
    >
      <div class="prov__head">
        <p class="prov__title">{{ item.title }}</p>
        <button type="button" class="prov__close" @click="close">{{ shared.close }}</button>
      </div>

      <p class="prov__value tnum">
        {{ value }}<i>{{ item.unit }}</i>
      </p>
      <p class="prov__note">{{ note }}</p>

      <p class="prov__sub">{{ shared.inputsTitle }}</p>
      <ul class="prov__inputs">
        <li v-for="input in inputs" :key="input.label" class="prov__input">
          <span>{{ input.label }}</span>
          <span class="tnum">{{ input.value }}</span>
        </li>
      </ul>

      <p class="prov__sub">{{ shared.formulaTitle }}</p>
      <p class="prov__formula tnum">{{ formula }}</p>

      <p class="prov__sub">{{ shared.statusTitle }}</p>
      <p class="prov__status">{{ shared.status }}</p>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, useId, watch } from 'vue'
import type { ProvenanceInput, ProvenanceItem, ProvenanceShared } from '@/data/dashboard'

defineOptions({ name: 'Dashboard-MetricProvenance' })

interface Props {
  item: ProvenanceItem
  shared: ProvenanceShared
  /** 深色卡上的触发器换浅色字：--c-ink-3 在深底上读不出来 */
  tone?: 'light' | 'dark'
  /** 实时读数的填充表：数据层只留 {占位符}，由调用方按当前状态给出 */
  vars?: Record<string, string | number>
  /** 输入项按行取值的填充表（任务清单每行的完成状态各不相同，不能共用一张表） */
  inputVars?: (input: ProvenanceInput, index: number) => Record<string, string | number>
}

const props = defineProps<Props>()

/** 缺值留空而不是回退成 0：一个没给的口径数字不能凭空变成 0 */
function fill(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(vars[key] ?? ''))
}

const value = computed(() => fill(props.item.value, props.vars))
const note = computed(() => fill(props.item.note, props.vars))
const formula = computed(() => fill(props.item.formula, props.vars))
const inputs = computed(() =>
  props.item.inputs.map((input, index) => ({
    label: input.label,
    value: fill(input.value, props.inputVars?.(input, index) ?? props.vars),
  })),
)

const panelId = `prov-panel-${useId()}`
const open = ref(false)
const triggerEl = ref<HTMLButtonElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)

function close(): void {
  if (!open.value) return
  open.value = false
  triggerEl.value?.focus()
}

function toggle(): void {
  if (open.value) {
    close()
    return
  }
  open.value = true
  void nextTick(() => panelEl.value?.focus())
}

function onPointerDown(event: PointerEvent): void {
  const target = event.target
  if (!(target instanceof Node)) return
  if (panelEl.value?.contains(target) || triggerEl.value?.contains(target)) return
  close()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close()
}

/* 监听只在展开期间挂着：多张卡同时在场也只留当前这一份全局监听 */
watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeydown)
  } else {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKeydown)
  }
})

onScopeDispose(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.prov__trigger {
  --dur-prov: 0.18s;

  font-size: var(--fs-mini);
  color: var(--c-ink-3);
  text-decoration: underline dotted;
  text-underline-offset: 2px;
  transition: color var(--dur-prov) ease;
}

.prov__trigger:hover {
  color: var(--c-ink);
}

.prov__trigger--dark {
  color: var(--c-on-dark-soft);
}

.prov__trigger--dark:hover {
  color: var(--c-on-dark);
}

.prov__trigger:focus-visible,
.prov__close:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
  border-radius: var(--r-pill);
}

.prov__panel {
  position: fixed;
  inset: 0;
  z-index: 40;
  width: min(300px, calc(100vw - 32px));
  max-height: calc(100vh - 48px);
  height: fit-content;
  margin: auto;
  padding: 14px 16px;
  overflow: auto;
  border: 1px solid var(--c-hairline);
  border-radius: var(--r-card);
  background: var(--c-surface);
  box-shadow: var(--sd-float);
}

/* 面板整体靠 focus() 接管焦点（tabindex=-1 不进 Tab 序），焦点框只留给里面的按钮 */
.prov__panel:focus,
.prov__panel:focus-visible {
  outline: none;
}

.prov__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.prov__title {
  font-size: var(--fs-label);
  font-weight: 500;
  color: var(--c-ink-2);
}

.prov__close {
  font-size: var(--fs-mini);
  color: var(--c-ink-3);
  transition: color 0.18s ease;
}

.prov__close:hover {
  color: var(--c-ink);
}

.prov__value {
  margin-top: 6px;
  font-size: var(--fs-metric);
  font-weight: 300;
  letter-spacing: -0.02em;
  line-height: 1;
}

.prov__value i {
  margin-left: 2px;
  font-size: var(--fs-body);
  font-style: normal;
  color: var(--c-ink-2);
}

.prov__note {
  margin-top: 8px;
  font-size: var(--fs-body);
  color: var(--c-ink-2);
}

.prov__sub {
  margin-top: 10px;
  font-size: var(--fs-label);
  color: var(--c-ink-3);
}

.prov__inputs {
  margin-top: 4px;
}

.prov__input {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: var(--fs-label);
  color: var(--c-ink-2);
}

.prov__formula {
  margin-top: 4px;
  font-size: var(--fs-label);
  color: var(--c-ink);
}

.prov__status {
  margin-top: 4px;
  font-size: var(--fs-mini);
  color: var(--c-ink-3);
}
</style>
