<template>
  <div class="studio">
    <header class="head__actions">
      <button
        type="button"
        class="pill"
        :disabled="selectedTheme === null"
        :title="selectedTheme === null ? FLUX_STUDIO_UI.applyNeedSelect : undefined"
        @click="applySelectedTheme"
      >
        <AppIcon :name="justAppliedEn ? 'check' : 'zap'" :size="13" class="pill__icon" />
        <span>{{ applyLabel }}</span>
      </button>

      <button
        v-if="currentThemeId !== null"
        type="button"
        class="pill"
        @click="restoreDefaultTheme"
      >
        <AppIcon name="history" :size="13" class="pill__icon" />
        <span>{{ FLUX_STUDIO_UI.restoreDefault }}</span>
      </button>

      <button
        type="button"
        class="pill"
        :disabled="selectedTheme === null"
        :title="selectedTheme === null ? FLUX_STUDIO_UI.exportNeedSelect : undefined"
        @click="exportSelectedTheme('css')"
      >
        <AppIcon
          :name="justExported?.kind === 'css' ? 'check' : 'download'"
          :size="13"
          class="pill__icon"
        />
        <span>{{ exportCssLabel }}</span>
      </button>

      <button
        type="button"
        class="pill"
        :disabled="selectedTheme === null"
        :title="selectedTheme === null ? FLUX_STUDIO_UI.exportNeedSelect : undefined"
        @click="exportSelectedTheme('json')"
      >
        <AppIcon
          :name="justExported?.kind === 'json' ? 'check' : 'download'"
          :size="13"
          class="pill__icon"
        />
        <span>{{ exportJsonLabel }}</span>
      </button>

      <button type="button" class="pill" @click="flowRunning = !flowRunning">
        <AppIcon :name="flowRunning ? 'pause' : 'play'" :size="13" class="pill__icon" />
        <!-- 文案本身就说明动作，无需再加 aria-pressed 让屏幕阅读器重复播报状态 -->
        <span>{{ flowRunning ? FLUX_STUDIO_UI.flowPause : FLUX_STUDIO_UI.flowResume }}</span>
      </button>
    </header>

    <div class="body">
      <aside class="rail panel">
        <h2 class="rail__title">{{ FLUX_STUDIO_UI.filtersTitle }}</h2>

        <ul class="filters">
          <li v-for="(option, index) in FILTER_OPTIONS" :key="option.id" :style="{ '--i': index }">
            <button
              type="button"
              class="filter"
              :class="{ 'is-active': option.id === activeFilter }"
              :aria-pressed="option.id === activeFilter"
              :style="{ '--sw': option.swatch }"
              @click="activeFilter = option.id"
            >
              <span class="filter__dot" aria-hidden="true"></span>
              <span class="filter__en">{{ option.en }}</span>
              <span class="filter__cn">{{ option.cn }}</span>
            </button>
          </li>
        </ul>

        <p class="counter" aria-live="polite">
          <span class="tnum">{{ counterText }}</span>
          <span class="counter__unit">{{ FLUX_STUDIO_UI.counterUnit }}</span>
        </p>
      </aside>

      <div ref="preview" class="studio__preview" tabindex="-1">
        <FluxThemePreview :theme="selectedTheme ?? currentTheme ?? FLUX_THEMES[0]" />
      </div>

      <!-- 六张卡常驻，筛选只切 visible：v-if 会把 WebGL 上下文和已经流动到的进度一起丢掉 -->
      <div class="grid">
        <!-- 初相位沿用旧版的 i * 13.7 + 1，两版同一套主题才流出同一段花纹，便于对照 -->
        <FluxCapsule
          v-for="(theme, index) in FLUX_THEMES"
          :key="theme.id"
          :theme="theme"
          :seed="index * 13.7 + 1"
          :visible="visibleIds.has(theme.id)"
          :running="active && flowRunning"
          :selectable="true"
          :selected="selectedTheme?.id === theme.id"
          :style="{ '--i': index }"
          @select="selectCapsule(theme.id)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, useTemplateRef } from 'vue'
import FluxCapsule from '@/components/flux/FluxCapsule.vue'
import FluxThemePreview from '@/components/flux/FluxThemePreview.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useDashboardTheme } from '@/composables/useDashboardTheme'
import { FLUX_STUDIO_UI } from '@/data/dashboard'
import { downloadTextFile } from '@/data/download-text'
import { FLUX_FILTER_ALL, FLUX_THEMES } from '@/data/fluxThemes'
import { fluxThemeToCssText, fluxThemeToJson, fluxThemeToTokens } from '@/data/themeBridge'
import type { FluxTheme } from '@/data/fluxThemes'

defineOptions({ name: 'Flux-Studio' })

interface Props {
  active: boolean
}

defineProps<Props>()

interface FilterOption {
  id: string
  /** 主标签取主题英文名，与胶囊上方的字样保持一致 */
  en: string
  /** 次要标签：中文说明，靠右弱显示 */
  cn: string
  /** 色点的 CSS background 值，故既可以是色值也可以是渐变 */
  swatch: string
}

/* 「全部」没有对应主题色，用六套主色拼一圈色相环，语义正好是「都不筛」 */
const ALL_SWATCH = `conic-gradient(${FLUX_THEMES.map((theme) => fluxThemeToTokens(theme)['--c-accent']).join(', ')})`

/* 纯静态列表，模块作用域算一次即可，没必要进响应式容器 */
const FILTER_OPTIONS: readonly FilterOption[] = [
  { id: FLUX_FILTER_ALL, en: 'ALL', cn: FLUX_STUDIO_UI.filterAll, swatch: ALL_SWATCH },
  ...FLUX_THEMES.map((theme) => ({
    id: theme.id,
    en: theme.en,
    cn: theme.cn,
    swatch: fluxThemeToTokens(theme)['--c-accent'],
  })),
]

/* FLUX_FILTER_ALL 带字面量类型，不显式标注 ref 就只允许等于 'all'，切主题会报类型错 */
const activeFilter = ref<string>(FLUX_FILTER_ALL)
const flowRunning = ref(true)

/** @description 当前可见的主题集合；用集合而非过滤后的数组，卡片才不会因增删重建上下文 */
const visibleIds = computed(() =>
  activeFilter.value === FLUX_FILTER_ALL
    ? new Set(FLUX_THEMES.map((theme) => theme.id))
    : new Set([activeFilter.value]),
)

/** @description 补零到两位，对齐旧版「06 / 06」的等宽排布 */
function pad(value: number): string {
  return String(value).padStart(2, '0')
}

const counterText = computed(() => `${pad(visibleIds.value.size)} / ${pad(FLUX_THEMES.length)}`)

/* —— 将选中的预设应用到工作台 —— */
const { currentThemeId, currentTheme, applyTheme, clearTheme } = useDashboardTheme()
const preview = useTemplateRef('preview')

/** 当前筛选选中的主题；「全部」没有单一选中项，应用按钮因此禁用并在 title 里给原因 */
const selectedTheme = computed<FluxTheme | null>(() =>
  activeFilter.value === FLUX_FILTER_ALL
    ? null
    : (FLUX_THEMES.find((theme) => theme.id === activeFilter.value) ?? null),
)

function selectCapsule(id: string): void {
  activeFilter.value = id
  preview.value?.focus()
}

/** 应用成功后短暂显示的主题英文名，驱动按钮的「已应用 · AURORA」反馈 */
const justAppliedEn = ref<string | null>(null)
let feedbackTimer: ReturnType<typeof setTimeout> | null = null

const applyLabel = computed(() =>
  justAppliedEn.value
    ? `${FLUX_STUDIO_UI.applyDone} · ${justAppliedEn.value}`
    : FLUX_STUDIO_UI.applyToDashboard,
)

function applySelectedTheme(): void {
  const theme = selectedTheme.value
  if (!theme || !applyTheme(theme.id)) return

  justAppliedEn.value = theme.en
  if (feedbackTimer) clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => {
    justAppliedEn.value = null
  }, 1600)
}

function restoreDefaultTheme(): void {
  clearTheme()
  justAppliedEn.value = null
  if (feedbackTimer) clearTimeout(feedbackTimer)
  feedbackTimer = null
}

/* —— 导出配色：把选中主题的桥接结果存成文件带走，内容口径与「应用到工作台」同一份 —— */

/** 刚导出完的那种格式与主题英文名，驱动两个导出按钮各自的「已导出 · AURORA」反馈 */
const justExported = ref<{ kind: 'css' | 'json'; en: string } | null>(null)
let exportFeedbackTimer: ReturnType<typeof setTimeout> | null = null

const exportCssLabel = computed(() =>
  justExported.value?.kind === 'css'
    ? `${FLUX_STUDIO_UI.exportDone} · ${justExported.value.en}`
    : FLUX_STUDIO_UI.exportCss,
)

const exportJsonLabel = computed(() =>
  justExported.value?.kind === 'json'
    ? `${FLUX_STUDIO_UI.exportDone} · ${justExported.value.en}`
    : FLUX_STUDIO_UI.exportJson,
)

function exportSelectedTheme(kind: 'css' | 'json'): void {
  const theme = selectedTheme.value
  if (!theme) return

  if (kind === 'css') {
    downloadTextFile(
      `flux-${theme.id}-theme.css`,
      fluxThemeToCssText(theme),
      'text/css;charset=utf-8',
    )
  } else {
    downloadTextFile(
      `flux-${theme.id}-theme.json`,
      fluxThemeToJson(theme),
      'application/json;charset=utf-8',
    )
  }

  justExported.value = { kind, en: theme.en }
  if (exportFeedbackTimer) clearTimeout(exportFeedbackTimer)
  exportFeedbackTimer = setTimeout(() => {
    justExported.value = null
  }, 1600)
}

onScopeDispose(() => {
  if (feedbackTimer) clearTimeout(feedbackTimer)
  if (exportFeedbackTimer) clearTimeout(exportFeedbackTimer)
})
</script>

<style scoped>
.studio {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.head__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.pill {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  min-height: 30px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  letter-spacing: 0.01em;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    transform 0.18s ease;
}

.pill:hover {
  color: var(--c-ink);
  border-color: var(--c-line-dash);
  transform: translateY(-1px);
}

.pill:active {
  transform: translateY(0);
}

/* 禁用态（如未选主题时的应用按钮）：压掉 hover 的上浮与变色，只留可读的灰阶 */
.pill:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.pill:disabled:hover {
  border-color: var(--c-line);
  color: var(--c-ink-2);
  transform: none;
}

.pill__icon {
  color: var(--c-ink-3);
}

.pill:hover .pill__icon {
  color: var(--c-ink);
}

.pill:focus-visible,
.filter:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}

/* —— 主体：左栏 + 胶囊栅格 —— */
.body {
  display: grid;
  grid-template-columns: clamp(186px, 19cqi, 224px) minmax(0, 1fr);
  align-items: start;
  gap: 16px;
}

.rail {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.6cqi, 16px);
  min-width: 0;
  padding: clamp(12px, 1.5cqi, 16px);
}

.rail__title {
  font-size: var(--fs-label);
  font-weight: 600;
  color: var(--c-ink-3);
}

.filters {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

/* flex: none 同时服务三档：竖排时被 .filter 的 width 拉满，横排与滚动时按内容宽排列 */
.filters > li {
  flex: none;
  min-width: 0;
}

.filter {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-width: 0;
  padding: 6px 9px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  box-shadow: var(--sd-float);
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: left;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
}

.filter:hover {
  color: var(--c-ink);
  transform: translateY(-1px);
}

.filter:active {
  transform: translateY(0);
}

/* 色点与主题预览、胶囊上的主色一致 */
.filter__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--sw);
  transition: transform 0.25s ease;
}

.filter__en {
  white-space: nowrap;
}

.filter__cn {
  min-width: 0;
  margin-left: auto;
  overflow: hidden;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--c-ink-4);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 选中态压在 hover 之后声明：两者特异性相同，靠书写顺序让深色底不被 hover 抢回去 */
.filter.is-active {
  background: var(--c-dark);
  color: var(--c-surface);
}

.filter.is-active .filter__cn {
  color: var(--c-ink-4);
}

.filter.is-active .filter__dot {
  transform: scale(1.25);
}

.counter {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-mini);
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--c-ink);
}

/* 旧版用一条尾线收住计数器，这里延续同样的收尾感 */
.counter::after {
  width: 28px;
  height: 1px;
  background: var(--c-line-dash);
  content: '';
}

.counter__unit {
  font-weight: 500;
  letter-spacing: 0;
  color: var(--c-ink-3);
}

/* 地板宽约 270px：FLUX 字样 + 44px 左内边距 + 价格行，再窄就要压到材质上 */
.grid {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-content: start;
  min-width: 0;
}

.studio__preview {
  min-width: 0;
}

/*
 * 900px：两列胶囊（约 590px）+ 间隙 + 左栏 224px 已经顶到外壳内边距，
 * 但单靠缩间隙还能救，所以这一档只把左栏横置，胶囊保持两列。
 */
@container stage (max-width: 900px) {
  .body {
    grid-template-columns: minmax(0, 1fr);
  }

  .rail {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 16px;
  }

  .rail__title {
    width: 100%;
  }

  /* 胶囊按内容宽自然换行：等宽轨道会把「原始版本」这栏中文压成省略号 */
  .filters {
    flex: 1 1 340px;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 8px;
  }

  .filter {
    width: auto;
  }

  .counter {
    margin-left: auto;
  }

  .grid {
    gap: clamp(22px, 3.4cqi, 34px) clamp(20px, 3cqi, 32px);
  }
}

/*
 * 640px：两列会掉到 260px 以下，宁可让页面变长也不压扁胶囊；
 * 七个筛选项在这里换行会把栏高顶到两倍以上，改成一条横向滚动的胶囊带。
 */
@container stage (max-width: 640px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
    gap: clamp(18px, 4.5cqi, 26px);
  }

  /* 上一档改的是 wrap，这里得连方向一起显式覆盖，否则继承到基档的 column 就变回竖排 */
  .filters {
    flex: 1 1 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .filters::-webkit-scrollbar {
    display: none;
  }

  .counter {
    margin-left: 0;
  }
}

/* 首屏错峰上浮：区块按 nth-child，十余个重复项按 --i 换算延时，省掉十几条同构规则 */
.studio > *,
.filters > li,
.grid > * {
  animation: rise-in 0.5s cubic-bezier(0.2, 0.7, 0.3, 1) backwards;
  animation-delay: calc(var(--i, 0) * 55ms + 0.12s);
}

.studio > :nth-child(1) {
  animation-delay: 0.06s;
}

.studio > :nth-child(2) {
  animation-delay: 0.16s;
}
</style>
