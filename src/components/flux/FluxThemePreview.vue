<template>
  <section class="preview panel" aria-labelledby="flux-preview-title">
    <header class="preview__header">
      <div>
        <h2 id="flux-preview-title" class="preview__title">{{ ui.title }}</h2>
        <p class="preview__name" aria-live="polite">
          {{ previewTheme.cn }} · {{ previewTheme.en }}
        </p>
      </div>
      <div class="preview__controls" role="group" :aria-label="ui.appearance">
        <button type="button" class="preview__button" :aria-pressed="!dark" @click="dark = false">
          {{ ui.light }}
        </button>
        <button type="button" class="preview__button" :aria-pressed="dark" @click="dark = true">
          {{ ui.dark }}
        </button>
      </div>
    </header>

    <div class="preview__controls">
      <label class="preview__hex">
        <span>{{ ui.brandColor }}</span>
        <input
          class="preview__input"
          type="text"
          :value="hex"
          :placeholder="tokens['--c-accent']"
          :aria-invalid="invalid"
          :aria-describedby="invalid ? 'flux-preview-hex-error' : undefined"
          maxlength="7"
          spellcheck="false"
          autocomplete="off"
          @input="updateHex(($event.target as HTMLInputElement).value)"
        />
      </label>
      <input
        class="preview__color"
        type="color"
        :value="tokens['--c-accent']"
        :aria-label="ui.brandColor"
        @input="updateHex(($event.target as HTMLInputElement).value)"
      />
      <button v-if="hex" type="button" class="preview__button" @click="resetBrand">
        {{ ui.resetBrand }}
      </button>
    </div>
    <p v-if="invalid" id="flux-preview-hex-error" role="status" class="preview__meta">
      {{ ui.hexError }}
    </p>

    <div
      ref="scene"
      class="preview__scene"
      :data-flux-preview="dark ? 'dark' : 'light'"
      :style="sceneTokens"
    >
      <div class="preview__card">
        <p class="preview__meta">{{ ui.chartCaption }}</p>
        <h3>{{ ui.activity }}</h3>
        <strong class="preview__total tnum">{{ total }}</strong>
        <PulseLineChart
          :buckets="FLUX_PREVIEW_BUCKETS"
          :label="ui.activity"
          :unit="ui.activityUnit"
          :hint="ui.chartHint"
        />
      </div>
      <div class="preview__card">
        <h3>{{ ui.tableTitle }}</h3>
        <table class="preview__table">
          <thead>
            <tr>
              <th v-for="column in ui.columns" :key="column" scope="col">{{ column }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in ui.rows" :key="row.name">
              <td>{{ row.name }}</td>
              <td class="tnum">{{ row.progress }}%</td>
            </tr>
          </tbody>
        </table>
        <RouterLink
          class="preview__button preview__button--brand"
          :to="{ name: ROUTE_NAME.workbench }"
        >
          {{ ui.buttonSample }}
        </RouterLink>
      </div>
    </div>

    <div class="preview__footer">
      <dl class="preview__contrast" :aria-label="ui.contrast">
        <div v-for="pair in contrastPairs" :key="pair.label">
          <dt>{{ pair.label }}</dt>
          <dd v-if="pair.ratio !== null" class="tnum" aria-live="polite">
            {{ pair.ratio.toFixed(2) }}:1 ·
            {{ pair.ratio >= MIN_TEXT_CONTRAST ? ui.contrastPass : ui.contrastFail }}
          </dd>
        </div>
      </dl>
      <button type="button" class="preview__button" @click="copyCss">{{ ui.copyCss }}</button>
    </div>
    <p v-if="feedback" class="preview__meta" role="status">{{ feedback }}</p>
    <details ref="example" class="preview__example">
      <summary>{{ ui.example }}</summary>
      <textarea
        ref="css-field"
        class="preview__code"
        :value="css"
        :aria-label="ui.cssLabel"
        readonly
        rows="7"
      />
      <pre class="preview__code"><code>{{ ui.exampleCode }}</code></pre>
    </details>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, watchPostEffect } from 'vue'
import { RouterLink } from 'vue-router'
import PulseLineChart from '@/components/workbench/PulseLineChart.vue'
import { FLUX_STUDIO_THEME_ID, studioThemeRegistry } from '@/dashboard-studio/theme/themeRegistry'
import {
  brandColorTheme,
  FLUX_PREVIEW_BUCKETS,
  FLUX_PREVIEW_UI,
  MIN_TEXT_CONTRAST,
  previewThemeCss,
  previewThemeTokens,
  textContrast,
} from '@/data/flux-preview'
import type { FluxTheme } from '@/data/fluxThemes'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Flux-Theme-Preview' })

interface Props {
  theme: FluxTheme
}

const props = defineProps<Props>()
const ui = FLUX_PREVIEW_UI
const total = FLUX_PREVIEW_BUCKETS.reduce((sum, bucket) => sum + bucket.count, 0)
const dark = ref(false)
const hex = ref('')
const brand = shallowRef<FluxTheme | null>(null)
const feedback = ref('')
const scene = useTemplateRef('scene')
const example = useTemplateRef('example')
const cssField = useTemplateRef('css-field')
const bodyContrast = ref<number | null>(null)
const invalid = computed(() => hex.value.trim() !== '' && !brandColorTheme(hex.value))
const previewTheme = computed(() => brand.value ?? props.theme)
const tokens = computed(() => previewThemeTokens(previewTheme.value, dark.value))
const css = computed(() => previewThemeCss(previewTheme.value))
const studioTokens = studioThemeRegistry.resolve(FLUX_STUDIO_THEME_ID).theme.tokens
const sceneTokens = computed(() => ({ ...studioTokens, ...tokens.value }))

const contrastPairs = computed(() => [
  { label: ui.bodyPair, ratio: bodyContrast.value },
  {
    label: ui.buttonPair,
    ratio: textContrast(tokens.value['--c-accent-on'], tokens.value['--c-accent']),
  },
])

watchPostEffect(() => {
  const element = scene.value
  if (!element || element.dataset.fluxPreview !== (dark.value ? 'dark' : 'light')) return
  const style = getComputedStyle(element)
  const ink = style.getPropertyValue('--c-ink').trim()
  const surface = style.getPropertyValue('--c-surface-card').trim()
  bodyContrast.value = ink && surface ? textContrast(ink, surface) : null
})

watch(() => props.theme, resetBrand)
watch(css, () => {
  feedback.value = ''
})

function updateHex(value: string): void {
  hex.value = value
  const next = brandColorTheme(value)
  if (next || !value.trim()) brand.value = next
}

function resetBrand(): void {
  hex.value = ''
  brand.value = null
}

async function copyCss(): Promise<void> {
  const content = css.value
  try {
    await navigator.clipboard.writeText(content)
    if (content === css.value) feedback.value = ui.copied
  } catch {
    if (example.value) example.value.open = true
    await nextTick()
    cssField.value?.focus()
    cssField.value?.select()
    feedback.value = ui.copyFallback
  }
}
</script>

<style scoped>
.preview {
  --dur-preview: 0.2s;
  --ease-preview: ease;
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: clamp(12px, 2cqi, 22px);
}

.preview__header,
.preview__controls,
.preview__footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.preview__header,
.preview__footer {
  justify-content: space-between;
}

.preview__title {
  font-size: var(--fs-title);
  font-weight: 650;
}

.preview__name,
.preview__meta,
.preview__contrast {
  color: var(--c-ink-3);
  font-size: var(--fs-label);
}

.preview__button,
.preview__input {
  padding: 7px 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  color: var(--c-ink);
  background: var(--c-surface);
  font-size: var(--fs-body);
}

.preview__button[aria-pressed='true'] {
  color: var(--c-on-dark);
  background: var(--c-dark);
}

.preview__button--brand {
  align-self: start;
  color: var(--c-accent-on);
  background: var(--c-accent);
  font-weight: 600;
  text-decoration: none;
}

.preview__button:focus-visible,
.preview__input:focus-visible {
  outline: 2px solid var(--c-ink);
  outline-offset: 2px;
}

.preview__hex {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-body);
}

.preview__input {
  width: 11ch;
}

.preview__color {
  width: 34px;
  height: 34px;
}

.preview__scene {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 8px;
  padding: 8px;
  border-radius: var(--r-card);
  background: var(--c-canvas);
  color: var(--c-ink);
  transition: background-color var(--dur-preview) var(--ease-preview);
}

.preview__card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-card);
  background: var(--c-surface-card);
}

.preview__card h3 {
  font-size: var(--fs-body);
}

.preview__total {
  font-size: var(--fs-metric);
  line-height: 1;
}

.preview__table {
  width: 100%;
  margin-block: 4px auto;
  border-collapse: collapse;
  font-size: var(--fs-body);
}

.preview__table :is(td, th) {
  border-bottom: 1px solid var(--c-line);
  padding: 6px 0;
  text-align: start;
}

.preview__table :is(td, th):last-child {
  text-align: end;
}

.preview__contrast {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin: 0;
}

.preview__contrast dd {
  margin: 0;
  color: var(--c-ink);
}

.preview__example {
  font-size: var(--fs-body);
}

.preview__code {
  box-sizing: border-box;
  width: 100%;
  margin-block: 8px 0;
  padding: 8px;
  overflow: auto;
  border-radius: var(--r-card);
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  color: var(--c-ink);
}
</style>
