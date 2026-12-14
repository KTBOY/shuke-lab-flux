<!--
 * @Author: zlc
 * @Description: 通用下拉选择基础组件 —— 单按钮触发器 + Teleport 浮层列表；
 *               统一键盘（方向键 / Home / End / Enter / Esc / 字母定位）与 ARIA combobox 口径，
 *               颜色 / 圆角 / 阴影 / 字号全部取 tokens.css 变量，尺寸与胶囊形态由 size / shape 控制。
-->
<template>
  <button
    ref="trigger"
    type="button"
    class="app-select"
    :class="[`app-select--${size}`, `app-select--${shape}`, { 'is-open': open }]"
    role="combobox"
    aria-haspopup="listbox"
    :aria-expanded="open"
    :aria-controls="listId"
    :aria-activedescendant="open && activeIndex >= 0 ? optionId(activeIndex) : undefined"
    :disabled="disabled"
    :aria-disabled="disabled || undefined"
    @click="onTriggerClick"
    @keydown="onKeydown"
  >
    <span class="app-select__value" :class="{ 'app-select__value--placeholder': isPlaceholder }">
      {{ displayText }}
    </span>
    <AppIcon name="chevron-down" :size="caretSize" class="app-select__caret" />
    <Teleport to="body">
      <ul
        v-if="open"
        :id="listId"
        ref="menu"
        class="app-select__menu"
        role="listbox"
        :style="menuStyle"
        :aria-labelledby="triggerId || undefined"
        :aria-label="triggerId ? undefined : listAriaLabel || undefined"
      >
        <li v-if="options.length === 0 && emptyLabel" class="app-select__empty">
          {{ emptyLabel }}
        </li>
        <li
          v-for="(option, index) in options"
          :id="optionId(index)"
          :key="String(option.value)"
          class="app-select__option"
          :class="{
            'is-active': index === activeIndex,
            'is-selected': option.value === modelValue,
          }"
          role="option"
          :aria-selected="option.value === modelValue"
          :aria-disabled="option.disabled || undefined"
          @mousedown.prevent
          @click="choose(option)"
          @pointermove="onOptionPointerMove(index, option, $event)"
        >
          <span class="app-select__option-label">{{ option.label }}</span>
          <AppIcon
            v-if="option.value === modelValue"
            name="check"
            :size="13"
            class="app-select__check"
          />
        </li>
      </ul>
    </Teleport>
  </button>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, onScopeDispose, ref, useAttrs, useId, watch } from 'vue'
import type { CSSProperties } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { SelectOption } from '@/components/ui/select'

defineOptions({ name: 'Ui-AppSelect' })

interface Props {
  modelValue?: T | null
  options: readonly SelectOption<T>[]
  placeholder?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  shape?: 'control' | 'pill'
  emptyLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: '',
  disabled: false,
  size: 'md',
  shape: 'control',
  emptyLabel: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: T]
  change: [value: T]
}>()

const attrs = useAttrs()
const uid = useId()
const listId = `${uid}-listbox`
const triggerId = computed(() => (typeof attrs.id === 'string' ? attrs.id : ''))
const listAriaLabel = computed(() => {
  const label = attrs['aria-label']
  return typeof label === 'string' ? label : props.placeholder
})
const caretSize = computed(() => (props.size === 'sm' ? 13 : 14))

const trigger = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLUListElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const menuStyle = ref<CSSProperties>({})

const selectedIndex = computed(() =>
  props.options.findIndex((option) => option.value === props.modelValue),
)
const selectedOption = computed(() =>
  selectedIndex.value >= 0 ? props.options[selectedIndex.value] : undefined,
)
const isPlaceholder = computed(() => !selectedOption.value)
const displayText = computed(() => selectedOption.value?.label ?? props.placeholder)

function optionId(index: number): string {
  return `${uid}-option-${index}`
}

function findEnabled(from: number, step: 1 | -1): number {
  const count = props.options.length
  if (count === 0) return -1
  let index = from
  for (let tries = 0; tries < count; tries += 1) {
    index = (index + step + count) % count
    if (!props.options[index]?.disabled) return index
  }
  return -1
}

function resolveInitialActive(): number {
  const current = selectedIndex.value
  if (current >= 0 && !props.options[current]?.disabled) return current
  return findEnabled(current >= 0 ? current : -1, 1)
}

function setActive(index: number): void {
  if (index < 0 || index >= props.options.length) return
  activeIndex.value = index
  void nextTick(scrollActiveIntoView)
}

function scrollActiveIntoView(): void {
  const index = activeIndex.value
  if (index < 0) return
  const node = document.getElementById(optionId(index))
  if (node && typeof node.scrollIntoView === 'function') {
    node.scrollIntoView({ block: 'nearest' })
  }
}

/* —— 浮层定位：优先向下展开，下方不够且上方更宽裕时翻到上方 —— */
let scrollFrame = 0
function positionMenu(): void {
  const el = trigger.value
  if (!el || !open.value) return
  const rect = el.getBoundingClientRect()
  const gap = 4
  const edge = 8
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const menuHeight = menu.value?.offsetHeight ?? 0
  const below = viewportHeight - rect.bottom - gap - edge
  const above = rect.top - gap - edge
  const flip = menuHeight > 0 && menuHeight > below && above > below
  let top = flip ? rect.top - gap - menuHeight : rect.bottom + gap
  if (menuHeight > 0) top = Math.max(edge, Math.min(top, viewportHeight - edge - menuHeight))
  const left = Math.max(edge, rect.left)
  const maxWidth = Math.max(rect.width, Math.min(360, viewportWidth - left - edge))
  menuStyle.value = {
    left: `${left}px`,
    top: `${top}px`,
    minWidth: `${rect.width}px`,
    maxWidth: `${maxWidth}px`,
  }
}

function schedulePosition(): void {
  if (!open.value || scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    positionMenu()
  })
}

function onDocumentPointerDown(event: PointerEvent): void {
  const target = event.target
  if (!(target instanceof Node)) return
  if (trigger.value?.contains(target) || menu.value?.contains(target)) return
  /* 包着触发器的 label 点击会再触发一次按钮点击，按触发器自身处理，避免关了又开 */
  if (trigger.value?.closest('label')?.contains(target)) return
  closeMenu()
}

function onViewportChange(event?: Event): void {
  if (
    event?.type === 'scroll' &&
    event.target instanceof Node &&
    menu.value?.contains(event.target)
  ) {
    return
  }
  schedulePosition()
}

function bindGlobal(): void {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
}

function unbindGlobal(): void {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
  if (scrollFrame) {
    cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
  }
}

function openMenu(): void {
  if (props.disabled || open.value) return
  open.value = true
  activeIndex.value = resolveInitialActive()
  const rect = trigger.value?.getBoundingClientRect()
  if (rect) {
    menuStyle.value = {
      left: `${Math.max(8, rect.left)}px`,
      top: `${rect.bottom + 4}px`,
      minWidth: `${rect.width}px`,
    }
  }
  bindGlobal()
  void nextTick(() => {
    positionMenu()
    scrollActiveIntoView()
  })
}

function closeMenu(refocus = false): void {
  if (!open.value) return
  open.value = false
  unbindGlobal()
  if (refocus) trigger.value?.focus()
}

function onTriggerClick(): void {
  if (props.disabled) return
  if (open.value) closeMenu()
  else openMenu()
}

function choose(option: SelectOption<T>): void {
  if (option.disabled) return
  if (option.value !== props.modelValue) {
    emit('update:modelValue', option.value)
    emit('change', option.value)
  }
  closeMenu()
  trigger.value?.focus()
}

function onOptionPointerMove(index: number, option: SelectOption<T>, event: PointerEvent): void {
  if (option.disabled || event.pointerType === 'touch' || index === activeIndex.value) return
  activeIndex.value = index
}

/* —— 字母定位：连续输入按前缀在选项间跳转，600ms 后重置缓冲 —— */
let typeBuffer = ''
let typeTimer: number | null = null
function jumpByTypeahead(char: string): void {
  typeBuffer += char.toLowerCase()
  if (typeTimer !== null) window.clearTimeout(typeTimer)
  typeTimer = window.setTimeout(() => {
    typeBuffer = ''
    typeTimer = null
  }, 600)
  if (!open.value) openMenu()
  const count = props.options.length
  if (count === 0) return
  const start = activeIndex.value >= 0 ? activeIndex.value : selectedIndex.value
  for (let step = 1; step <= count; step += 1) {
    const index = (start + step + count * 2) % count
    const option = props.options[index]
    if (option && !option.disabled && option.label.toLowerCase().startsWith(typeBuffer)) {
      setActive(index)
      return
    }
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (props.disabled) return
  const key = event.key
  if (key === 'Escape') {
    if (!open.value) return
    /* 菜单开着时 Esc 只关浮层，不冒泡给外层对话框 / 星图的 Esc 处理器 */
    event.preventDefault()
    event.stopPropagation()
    closeMenu(true)
    return
  }
  if (key === 'Tab') {
    if (open.value) closeMenu()
    return
  }
  const printable = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey

  if (!open.value) {
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      openMenu()
      return
    }
    if (key === 'Home' || key === 'End') {
      event.preventDefault()
      event.stopPropagation()
      openMenu()
      setActive(findEnabled(key === 'Home' ? -1 : props.options.length, key === 'Home' ? 1 : -1))
      return
    }
    if (printable && key !== ' ') {
      event.preventDefault()
      event.stopPropagation()
      jumpByTypeahead(key)
    }
    return
  }

  switch (key) {
    case 'ArrowDown':
      event.preventDefault()
      event.stopPropagation()
      setActive(findEnabled(activeIndex.value, 1))
      break
    case 'ArrowUp':
      event.preventDefault()
      event.stopPropagation()
      setActive(findEnabled(activeIndex.value, -1))
      break
    case 'Home':
      event.preventDefault()
      event.stopPropagation()
      setActive(findEnabled(-1, 1))
      break
    case 'End':
      event.preventDefault()
      event.stopPropagation()
      setActive(findEnabled(props.options.length, -1))
      break
    case 'Enter':
    case ' ': {
      event.preventDefault()
      event.stopPropagation()
      const option = activeIndex.value >= 0 ? props.options[activeIndex.value] : undefined
      if (option) choose(option)
      break
    }
    default:
      if (printable) {
        event.preventDefault()
        event.stopPropagation()
        jumpByTypeahead(key)
      }
  }
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) closeMenu()
  },
)
watch(
  () => props.options.length,
  () => {
    if (open.value && activeIndex.value >= props.options.length) {
      activeIndex.value = resolveInitialActive()
    }
  },
)

onScopeDispose(() => {
  unbindGlobal()
  if (typeTimer !== null) window.clearTimeout(typeTimer)
})

defineExpose({
  focus: () => trigger.value?.focus(),
})
</script>

<style scoped>
.app-select {
  --select-height: 34px;
  --select-pad-x: 12px;
  --select-font: var(--fs-body);
  --select-radius: var(--r-control);
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  box-sizing: border-box;
  max-width: 100%;
  height: var(--select-height);
  padding: 0 10px 0 var(--select-pad-x);
  border: 1px solid var(--c-line);
  border-radius: var(--select-radius);
  background: var(--c-surface);
  color: var(--c-ink);
  font: inherit;
  font-size: var(--select-font);
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color var(--dur-theme) ease,
    box-shadow 0.16s ease,
    color var(--dur-theme) ease;
}

.app-select:hover:not(:disabled) {
  border-color: var(--c-line-dash);
}

.app-select:focus-visible,
.app-select.is-open {
  outline: none;
  border-color: var(--c-accent-deep);
  box-shadow: 0 0 0 3px var(--c-accent-soft);
}

.app-select[aria-invalid='true'] {
  border-color: var(--c-failure);
}

.app-select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.app-select--sm {
  --select-height: 30px;
  --select-pad-x: 10px;
  --select-font: var(--fs-caption);
  gap: 6px;
  padding-right: 8px;
}

.app-select--lg {
  --select-height: 40px;
  --select-pad-x: 14px;
}

.app-select--pill {
  --select-radius: var(--r-pill);
}

.app-select__value {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-select__value--placeholder {
  color: var(--c-ink-3);
}

.app-select__caret {
  flex: none;
  color: var(--c-ink-3);
  transition: transform 0.16s ease;
}

.app-select.is-open .app-select__caret {
  transform: rotate(180deg);
}

.app-select__menu {
  position: fixed;
  z-index: 90;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: max-content;
  max-height: min(320px, 60vh);
  margin: 0;
  padding: 4px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--c-line);
  border-radius: var(--r-card);
  background: var(--c-surface);
  box-shadow: var(--sd-pop);
  color: var(--c-ink);
  font-size: var(--fs-body);
  text-align: left;
  animation: app-select-menu-in 140ms ease both;
}

.app-select__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 34px;
  padding: 6px 10px;
  border-radius: var(--r-control);
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;
}

.app-select__option.is-active:not([aria-disabled='true']) {
  background: color-mix(in srgb, var(--c-accent) 26%, var(--c-surface));
}

.app-select__option.is-selected {
  font-weight: 600;
}

.app-select__option[aria-disabled='true'] {
  opacity: 0.5;
  cursor: not-allowed;
}

.app-select__option-label {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-select__check {
  flex: none;
  color: var(--c-ink);
}

.app-select__empty {
  padding: 8px 10px;
  color: var(--c-ink-3);
  font-size: var(--fs-caption);
}

@keyframes app-select-menu-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
</style>
