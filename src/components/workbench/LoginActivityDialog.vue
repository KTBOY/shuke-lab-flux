<!--
 * @Author: zlc
 * @Description: 登录明细对话框 —— 右侧抽屉，常驻挂载 + 类开关（开合不重建表格）。
 *               打开时取一份稳定快照（当前范围、总条数、记录），翻页与关闭都读这份快照；
 *               焦点进面板、Tab 在面板内循环、Esc 与关闭按钮可关，关闭后焦点回到触发按钮。
-->
<template>
  <Teleport to="body">
    <div class="log" :class="{ 'log--open': open }">
      <div class="log__scrim" @click="closeLog"></div>

      <section
        ref="panelRef"
        class="log__panel"
        role="dialog"
        aria-modal="true"
        :aria-label="ui.title"
        tabindex="-1"
        @keydown="onPanelKeydown"
      >
        <header class="log__head">
          <div>
            <h2 class="panel__title">{{ ui.title }}</h2>
            <p class="label muted">{{ subtitle }}</p>
          </div>
          <button type="button" class="log__close" :aria-label="ui.close" @click="closeLog">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <table v-if="total > 0" class="log__table">
          <thead>
            <tr>
              <th v-for="column in ui.columns" :key="column" scope="col">{{ column }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in pageRecords" :key="record.id">
              <td>{{ userName(record.userId) }}</td>
              <td class="tnum">{{ formatDateTime(record.occurredAt) }}</td>
              <td>{{ ui.resultSuccess }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="log__empty muted">{{ ui.empty }}</p>

        <footer v-if="total > 0" class="log__pager">
          <button type="button" class="log__page" :disabled="page <= 1" @click="page -= 1">
            {{ ui.prev }}
          </button>
          <span class="label tnum">{{ pageText }}</span>
          <button type="button" class="log__page" :disabled="page >= pages" @click="page += 1">
            {{ ui.next }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useWorkbench } from '@/composables/useWorkbench'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import type { LoginEvent } from '@/data/workbench'
import { formatCount, formatDateTime } from '@/data/workbenchStats'
import { USER_BY_ID } from '@/data/permissions'

defineOptions({ name: 'Workbench-LoginActivityDialog' })

const PAGE_SIZE = 15

const ui = WORKBENCH_UI.log
const { logOpen, closeLog, snapshot, range } = useWorkbench()

const open = logOpen
const panelRef = ref<HTMLElement | null>(null)
const records = shallowRef<readonly LoginEvent[]>([])
const rangeLabel = ref('')
const page = ref(1)

let trigger: HTMLElement | null = null

const total = computed(() => records.value.length)
const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const pageRecords = computed(() =>
  records.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)
const subtitle = computed(() =>
  fillWorkbenchText(ui.subtitle, { range: rangeLabel.value, count: formatCount(total.value) }),
)
const pageText = computed(() =>
  fillWorkbenchText(ui.page, { page: page.value, pages: pages.value }),
)

function userName(userId: string): string {
  return USER_BY_ID.get(userId)?.name ?? userId
}

/** 打开时把当前范围的记录整份取下来：翻页期间主卡再刷新也不会让表格跳页 */
watch(open, (isOpen) => {
  if (!isOpen) {
    trigger?.focus()
    trigger = null
    return
  }
  trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  records.value = snapshot.value.logRecords
  rangeLabel.value = range.value.label
  page.value = 1
  void nextTick(() => panelRef.value?.focus())
})

function onGlobalKeydown(event: KeyboardEvent): void {
  if (open.value && event.key === 'Escape') closeLog()
}

/** Tab 只在面板内循环，焦点不会跑到被遮罩盖住的卡片后面 */
function onPanelKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || !panelRef.value) return
  const focusable = [
    ...panelRef.value.querySelectorAll<HTMLElement>('button, [tabindex]:not([tabindex="-1"])'),
  ].filter((element) => !element.hasAttribute('disabled'))
  if (focusable.length === 0) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onGlobalKeydown)
})

onScopeDispose(() => {
  document.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<style scoped>
.log {
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
  --dur-slide: 0.24s;
  position: fixed;
  inset: 0;
  z-index: 60;
  visibility: hidden;
  /* 关闭时等滑出结束再藏，打开时立刻可见（否则面板拿不到焦点） */
  transition: visibility 0s linear var(--dur-slide);
}

.log--open {
  visibility: visible;
  transition-delay: 0s;
}

.log__scrim {
  position: absolute;
  inset: 0;
  background: var(--c-dark);
  opacity: 0;
  transition: opacity var(--dur-slide) ease;
}

.log--open .log__scrim {
  opacity: 0.42;
}

.log__panel {
  position: absolute;
  inset: 0 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(440px, 100%);
  padding: 18px;
  overflow-y: auto;
  border-left: 1px solid var(--c-hairline);
  background: var(--c-surface-card);
  box-shadow: var(--sd-panel);
  overscroll-behavior: contain;
  transform: translateX(100%);
  transition: transform var(--dur-slide) var(--ease-out);
}

.log--open .log__panel {
  transform: none;
}

/* 面板只接受程序化聚焦，不画整块焦点框 */
.log__panel:focus {
  outline: none;
}

.log__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.log__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--c-line);
  border-radius: 50%;
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: var(--fs-title);
  line-height: 1;
}

.log__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-body);
}

.log__table th {
  padding: 6px 8px;
  border-bottom: 1px solid var(--c-line);
  color: var(--c-ink-3);
  font-size: var(--fs-label);
  font-weight: 500;
  text-align: left;
}

.log__table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--c-hairline);
}

.log__empty {
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 120px;
}

.log__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
}

.log__page {
  padding: 4px 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-label);
}

.log__page:disabled {
  color: var(--c-ink-4);
  cursor: default;
}

.log__close:focus-visible,
.log__page:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}
</style>
