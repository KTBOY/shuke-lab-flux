<!--
 * @Author: zlc
 * @Description: 登录工作台路由页 —— 持有选中范围、快照、刷新与明细开关（带类型 provide 给七张卡片），
 *               校验并载入 Studio Schema，按 Registry 主题令牌渲染，栅格按容器宽度降级。
 *               入场只播一次：卡片错峰归位；入场途中切周期时卡片直接落终态，再开周期动效。
-->
<template>
  <div class="wb-view" :style="themeTokens">
    <WorkbenchShell>
      <section
        class="wb-page"
        :class="{ 'is-sketch-playing': sketchPlaying }"
        @animationend="finishSketch"
      >
        <header class="wb-page__head">
          <div>
            <p class="label muted">{{ dateText }}</p>
            <h1 class="wb-page__title">{{ greetingText }}</h1>
            <p class="label muted">{{ greetingHint }}</p>
          </div>
          <WorkbenchSketch />
          <p class="wb-page__sample label muted">{{ sampleNote }}</p>
        </header>

        <p v-if="!ready" class="panel wb-page__error" role="alert">{{ ui.schemaError }}</p>

        <div v-else class="wb-page__grid" :class="{ 'is-entered': !entering }">
          <div
            v-for="(widget, index) in widgets"
            :key="widget.id"
            class="wb-page__cell"
            :class="{
              'wb-page__cell--tall': widget.id === 'operation-volume' || widget.id === 'data-scope',
            }"
            :style="cellStyle(widget, index)"
          >
            <StudioWidgetHost class="wb-page__host" :type="widget.type" :config="widget.config" />
          </div>
        </div>
      </section>

      <LoginActivityDialog />
    </WorkbenchShell>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue'
import type { CSSProperties } from 'vue'
import LoginActivityDialog from '@/components/workbench/LoginActivityDialog.vue'
import WorkbenchSketch from '@/components/workbench/WorkbenchSketch.vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { useAuth } from '@/composables/useAuth'
import { createWorkbench, provideWorkbench } from '@/composables/useWorkbench'
import {
  WORKBENCH_PAGE_ID,
  WORKBENCH_TABLET_SPANS,
  createWorkbenchSchema,
  validateWorkbenchSchema,
} from '@/dashboard-studio/workbench/workbench-schema'
import { registerWorkbenchWidgets } from '@/dashboard-studio/workbench/workbench-widgets'
import type { WidgetInstanceSchema } from '@/dashboard-studio/schema/dashboardSchema'
import { useDashboardStudioStore } from '@/dashboard-studio/stores/dashboardStudio'
import StudioWidgetHost from '@/dashboard-studio/widgets/StudioWidgetHost.vue'
import { WORKBENCH_UI, fillWorkbenchText } from '@/data/workbench'
import { formatAnchorTime, formatDeviceFullDate } from '@/data/workbenchStats'
import { rolesOfUser } from '@/data/permissions'

defineOptions({ name: 'Workbench-View' })

const CARD_ENTRANCE_MS = 610
const CARD_STAGGER_MS = 57

const ui = WORKBENCH_UI
const store = useDashboardStudioStore()
const { currentUser } = useAuth()

/* 样本数据与交互状态留在工作台作用域：离开页面即失效，卡片经 inject 取用 */
const workbench = createWorkbench()
provideWorkbench(workbench)

registerWorkbenchWidgets()
const validation = validateWorkbenchSchema(createWorkbenchSchema())
const ready = validation.ok && store.loadSchema(validation.value)
if (ready) store.selectPage(WORKBENCH_PAGE_ID)

const widgets = computed(() => store.activePage?.widgets ?? [])
const themeTokens = computed<CSSProperties>(() => ({ ...store.theme.tokens }))

/* 问候读设备当前时间；样本截止时刻按东八区展示 */
const dateText = formatDeviceFullDate(Date.now())
const greetingText = computed(() =>
  fillWorkbenchText(ui.greeting, { name: currentUser.value?.name ?? '' }),
)
const greetingHint = computed(() =>
  fillWorkbenchText(ui.greetingHint, {
    title: currentUser.value?.title ?? '',
    roles: currentUser.value
      ? rolesOfUser(currentUser.value)
          .map((role) => role.name)
          .join(' / ')
      : '',
  }),
)
const sampleNote = computed(() =>
  fillWorkbenchText(ui.sampleNote, { time: formatAnchorTime(workbench.snapshot.value.asOf) }),
)

/* 入场只播一次：动画结束或入场途中切了周期，就把卡片直接落到终态（不再重播） */
const entering = ref(true)
const sketchPlaying = ref(false)
function finishSketch(event: AnimationEvent) {
  if (event.animationName.startsWith('fly-')) sketchPlaying.value = false
}
let entranceTimer: number | null = null

watch(workbench.rangeId, () => {
  sketchPlaying.value = false
  entering.value = false
})

onMounted(() => {
  entranceTimer = window.setTimeout(
    () => {
      sketchPlaying.value = entering.value && ready
      entering.value = false
      entranceTimer = null
    },
    CARD_ENTRANCE_MS + Math.max(0, widgets.value.length - 1) * CARD_STAGGER_MS,
  )
})

onScopeDispose(() => {
  if (entranceTimer !== null) window.clearTimeout(entranceTimer)
})

function cellStyle(widget: WidgetInstanceSchema, index: number): CSSProperties {
  return {
    '--i': String(index),
    '--dur-in': CARD_ENTRANCE_MS + 'ms',
    '--stagger': CARD_STAGGER_MS + 'ms',
    '--entry-x': (widget.layout.x >= 8 ? 44 : widget.layout.x === 0 ? -28 : 10) + 'px',
    '--entry-y': (widget.layout.y >= 2 ? 50 : 34) + 'px',
    '--x': String(widget.layout.x + 1),
    '--y': String(widget.layout.y + 1),
    '--w': String(widget.layout.w),
    '--h': String(widget.layout.h),
    '--tw': String(WORKBENCH_TABLET_SPANS[widget.id] ?? 6),
  }
}
</script>

<style scoped>
.wb-view {
  --ease-entry: cubic-bezier(0.25, 0.74, 0.32, 1);
  overflow-x: clip;
}

.wb-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.wb-page__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.wb-page__title {
  font-size: var(--fs-metric);
  font-weight: 600;
  letter-spacing: -0.02em;
}

.wb-page__error {
  padding: 18px;
}

.wb-page__grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: minmax(clamp(150px, 15.5cqi, min(22vh, 190px)), auto);
  gap: 14px;
}

.wb-page__host {
  height: 100%;
}

.wb-page__host :deep(.panel) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 18px 20px;
  border-color: var(--studio-line);
  background-color: var(--studio-surface);
}

.wb-page__host :deep(.panel__title) {
  font-weight: 600;
}

.wb-page__cell {
  grid-column: var(--x) / span var(--w);
  grid-row: var(--y) / span var(--h);
  min-width: 0;
  animation: wb-spring-in var(--dur-in) var(--ease-entry) both;
  animation-delay: calc(var(--i) * var(--stagger));
}

.wb-page__cell--tall {
  min-height: clamp(280px, 28cqi, 340px);
}

/* 入场结束或被周期切换打断：直接落终态，不再重播 */
.wb-page__grid.is-entered .wb-page__cell {
  animation: none;
}

@keyframes wb-spring-in {
  0% {
    opacity: 0;
    transform: translate3d(var(--entry-x), var(--entry-y), 0) scale(0.88);
  }
  50% {
    opacity: 1;
    transform: translate3d(0, -7px, 0) scale(1.025);
  }
  76% {
    transform: translate3d(0, 3px, 0) scale(0.993);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}

/* 窄桌面 / 平板：主卡独占一行，其余按 6 列重排 */
@container wb (max-width: 940px) {
  .wb-page__grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    grid-auto-rows: minmax(140px, auto);
  }

  .wb-page__cell {
    grid-column: span var(--tw);
    grid-row: auto;
  }
}

@container wb (max-width: 400px) {
  .wb-page__host :deep(.panel) {
    padding: 16px;
  }
}

/* 手机：单列，按表中顺序堆叠 */
@container wb (max-width: 620px) {
  .wb-page__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .wb-page__cell {
    grid-column: 1 / -1;
  }
}
</style>
