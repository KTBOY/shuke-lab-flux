<template>
  <WorkbenchShell
    :subtitle="
      kind === 'dictionary'
        ? ui.dictionaryHint
        : kind === 'settings'
          ? ui.description
          : ui.codeDescription
    "
  >
    <template v-if="kind === 'dictionary'" #modes>
      <button
        v-for="(label, i) in [ui.collection, ui.table]"
        :key="label"
        class="tools__button"
        type="button"
        :aria-pressed="dictionaryTable === !!i"
        @click="changeView(!!i)"
      >
        {{ label }}
      </button>
    </template>
    <section class="tools" @input="rememberEdit">
      <template v-if="kind === 'settings'">
        <div class="panel tools__panel tools__setting">
          <div>
            <h2>{{ ui.appearance }}</h2>
            <p class="muted">
              {{ ui.current }} · {{ appearanceText(preference) }}
              <template v-if="preference === 'system'">({{ appearanceText(colorMode) }})</template>
            </p>
          </div>
          <div class="tools__row" role="group" :aria-label="ui.appearance">
            <label v-for="mode in APPEARANCES" :key="mode.id" class="tools__button">
              <input
                v-model="draftColor"
                class="sr-only"
                type="radio"
                name="appearance"
                :value="mode.id"
              />{{ mode.label }}
            </label>
          </div>
        </div>
        <div class="panel tools__panel">
          <div class="tools__setting">
            <div>
              <h2>{{ ui.theme }}</h2>
              <p class="muted">{{ ui.current }} · {{ currentTheme?.cn ?? ui.defaultTheme }}</p>
            </div>
            <button
              type="button"
              class="tools__button tools__lab-toggle"
              aria-controls="settings-lab"
              :aria-expanded="labOpen"
              @click="labOpen = !labOpen"
            >
              <span class="tools__palette" aria-hidden="true">
                <i
                  v-for="theme in FLUX_THEMES"
                  :key="theme.id"
                  :style="{ backgroundColor: fluxThemeToTokens(theme)['--c-accent'] }"
                />
              </span>
              {{ labOpen ? ui.closeLab : ui.openLab }}
              <AppIcon :name="labOpen ? 'chevron-up' : 'chevron-down'" :size="14" />
            </button>
          </div>
          <div id="settings-lab" v-show="labOpen" class="tools__lab">
            <FluxStudio :active="labOpen" />
          </div>
        </div>
        <div class="panel tools__panel tools__setting">
          <div>
            <h2>{{ ui.captcha }}</h2>
            <p class="muted">{{ ui.captchaHint }}</p>
            <small>{{ ui.current }} · {{ stateText(savedCaptcha) }}</small>
          </div>
          <label class="tools__row"
            ><input
              v-model="draftCaptcha"
              class="tools__switch"
              type="checkbox"
              :aria-label="ui.captcha"
            />{{ stateText(draftCaptcha) }}</label
          >
        </div>
        <div class="panel tools__panel tools__setting">
          <div>
            <h2>{{ ui.account }}</h2>
            <p class="muted">{{ ui.passwordHint }}</p>
          </div>
        </div>
      </template>
      <template v-else-if="kind === 'dictionary'">
        <div ref="grid" class="tools__groups">
          <div
            v-for="group in dictionary"
            :key="group.id"
            class="tools__slot"
            :class="{ 'tools__slot--open': openGroup === group.id || dictionaryTable }"
          >
            <article class="panel tools__panel tools__group" :data-group="group.id">
              <button
                v-show="!dictionaryTable"
                type="button"
                class="tools__trigger"
                :aria-expanded="openGroup === group.id"
                :aria-controls="'dictionary-' + group.id"
                @click="toggleGroup(group.id)"
              >
                <strong>{{ group.label }}</strong
                ><span class="tnum"
                  >{{ group.items.length }} {{ ui.entries }}
                  {{ openGroup === group.id ? '−' : '+' }}</span
                >
                <code class="muted">{{ group.id }}</code>
                <span v-show="openGroup !== group.id" class="tools__row">
                  <span
                    v-for="item in group.items"
                    :key="item.id"
                    class="tools__chip"
                    :class="{ 'tools__chip--off': !item.enabled }"
                    >{{ item.label }}</span
                  >
                </span>
                <span class="tools__strip"
                  ><i
                    v-for="item in group.items"
                    :key="item.id"
                    :class="{ 'tools__chip--off': !item.enabled }"
                  ></i
                ></span>
                <small v-show="openGroup !== group.id" class="muted"
                  >{{ ui.on }} {{ group.items.filter((item) => item.enabled).length }} /
                  {{ group.items.length }}</small
                >
              </button>
              <h2 v-if="dictionaryTable">
                {{ group.label }} · <code>{{ group.id }}</code>
              </h2>
              <div
                :id="'dictionary-' + group.id"
                v-show="openGroup === group.id || dictionaryTable"
                class="tools__disclosure"
              >
                <table class="tools__dictionary">
                  <thead>
                    <tr>
                      <th scope="col">{{ ui.identifier }}</th>
                      <th scope="col">{{ ui.value }}</th>
                      <th scope="col">{{ ui.on }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in group.items" :key="item.id">
                      <th scope="row">
                        <code>{{ item.id }}</code>
                      </th>
                      <td>
                        <input
                          v-model="item.label"
                          class="tools__input"
                          :aria-label="ui.value + ' · ' + item.id"
                          maxlength="30"
                        />
                      </td>
                      <td>
                        <input
                          class="tools__switch"
                          v-model="item.enabled"
                          type="checkbox"
                          :aria-label="ui.on + ' · ' + item.id"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </div>
        <p v-if="dictionaryInvalid" role="alert">{{ ui.duplicate }}</p>
      </template>

      <template v-else>
        <label class="panel tools__panel">
          {{ ui.fields }}
          <input
            v-model="fields"
            class="tools__input"
            spellcheck="false"
            maxlength="160"
            :aria-invalid="!generated"
          />
        </label>
        <p v-if="!generated" role="status">{{ ui.invalidFields }}</p>
        <template v-else>
          <label class="tools__panel panel"
            >{{ ui.codeSample }}
            <textarea class="tools__code" readonly rows="17" :value="generated" />
          </label>
          <div>
            <button class="tools__button" type="button" @click="downloadExample">
              {{ ui.download }}
            </button>
          </div>
        </template>
      </template>

      <p v-if="feedback" class="tools__feedback" role="status">{{ feedback }}</p>
      <footer v-if="changes.length" class="tools__commit panel">
        <div class="tools__row">
          <span aria-live="polite">{{ changes.length }} {{ ui.changes }}</span>
          <button
            class="tools__button"
            type="button"
            :aria-expanded="diffOpen"
            @click="diffOpen = !diffOpen"
          >
            {{ ui.diff }}
          </button>
          <button class="tools__button" type="button" @click="discard">{{ ui.discard }}</button>
          <button
            class="tools__button tools__button--primary"
            type="button"
            :disabled="kind === 'dictionary' && dictionaryInvalid"
            @click="save"
          >
            {{ ui.save }}
          </button>
        </div>
        <ul v-if="diffOpen">
          <li v-for="change in changes" :key="change.label">
            {{ change.label }} · {{ change.before }} → {{ change.after }}
          </li>
        </ul>
      </footer>
    </section>
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed, ref, watch, nextTick, onScopeDispose, useTemplateRef } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { FLUX_THEMES } from '@/data/fluxThemes'
import { fluxThemeToTokens } from '@/data/themeBridge'
import { useDashboardTheme } from '@/composables/useDashboardTheme'
import FluxStudio from '@/components/flux/FluxStudio.vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { useColorMode } from '@/composables/useColorMode'
import {
  APPEARANCES,
  createVueExample,
  isDemoCaptchaEnabled,
  loadDictionary,
  saveDemoCaptcha,
  saveDictionary,
  SETTINGS_UI,
  validDictionary,
} from '@/data/console-settings'
import { downloadTextFile } from '@/data/download-text'

defineOptions({ name: 'Console-Tools-View' })

interface Props {
  kind: 'settings' | 'dictionary' | 'code-generator'
}

const props = defineProps<Props>()
const ui = SETTINGS_UI
const labOpen = ref(false)
const { currentTheme } = useDashboardTheme()

const { preference, colorMode, setColorPreference } = useColorMode()
const savedCaptcha = ref(isDemoCaptchaEnabled())
const draftCaptcha = ref(savedCaptcha.value)
const draftColor = ref(preference.value)
const savedDictionary = ref(loadDictionary())
const dictionary = ref(loadDictionary())
const dictionaryTable = ref(false)
const openGroup = ref<string | null>(null)
const grid = useTemplateRef<HTMLDivElement>('grid')
const moves: Animation[] = []
function stopMoves() {
  moves.splice(0).forEach((animation) => animation.cancel())
}
onScopeDispose(stopMoves)
function changeView(table: boolean) {
  stopMoves()
  dictionaryTable.value = table
}
async function toggleGroup(id: string) {
  const container = grid.value
  if (!container) return
  const cards = Array.from(container.querySelectorAll<HTMLElement>('article'))
  const before = cards.map((card) => card.getBoundingClientRect())
  stopMoves()
  openGroup.value = openGroup.value === id ? null : id
  await nextTick()
  if (!grid.value) return
  const style = getComputedStyle(container)
  if (
    !style.gridTemplateColumns.includes(' ') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const options = {
    duration: Number(style.getPropertyValue('--dur-move-ms')),
    easing: style.getPropertyValue('--ease-tools').trim(),
  }
  // 先一次读完新布局，再锁定外层行高。只动画卡片本身，避免文字拉伸和邻卡重复位移。
  const after = cards.map((card) => card.getBoundingClientRect())
  cards.forEach((card, i) => {
    const start = before[i],
      end = after[i]
    const dx = start.left - end.left,
      dy = start.top - end.top
    if (!dx && !dy && start.width === end.width && start.height === end.height) return
    const height = end.height + 'px'
    moves.push(
      card.parentElement!.animate([{ height }, { height }], options),
      card.animate(
        [
          {
            translate: dx + 'px ' + dy + 'px',
            width: start.width + 'px',
            height: start.height + 'px',
          },
          // 展开前先纵向让位，收起时反向经过同一拐点，避免穿过邻卡。
          {
            translate: Math.max(dx, 0) + 'px ' + Math.max(dy, 0) + 'px',
            width: Math.min(start.width, end.width) + 'px',
            height: Math.min(start.height, end.height) + 'px',
          },
          { translate: '0px 0px', width: end.width + 'px', height },
        ],
        options,
      ),
    )
  })
}
const diffOpen = ref(false)
const feedback = ref('')
const fields = ref('name:text, amount:number, active:boolean')
const generated = computed(() => createVueExample(fields.value))
const dictionaryInvalid = computed(() =>
  dictionary.value.some((group) => !validDictionary(group.items)),
)
const appearanceText = (mode: string): string =>
  APPEARANCES.find((entry) => entry.id === mode)?.label ?? mode
const stateText = (enabled: boolean): string => (enabled ? ui.on : ui.off)

const changes = computed(() => {
  if (props.kind === 'settings') {
    return [
      ...(draftColor.value !== preference.value
        ? [
            {
              label: ui.appearance,
              before: appearanceText(preference.value),
              after: appearanceText(draftColor.value),
            },
          ]
        : []),
      ...(draftCaptcha.value !== savedCaptcha.value
        ? [
            {
              label: ui.captcha,
              before: stateText(savedCaptcha.value),
              after: stateText(draftCaptcha.value),
            },
          ]
        : []),
    ]
  }
  if (props.kind !== 'dictionary') return []
  return dictionary.value.flatMap((group, groupIndex) =>
    group.items.flatMap((row, rowIndex) => {
      const saved = savedDictionary.value[groupIndex].items[rowIndex]
      if (row.label.trim() === saved.label && row.enabled === saved.enabled) return []
      return [
        {
          label: group.label + ' / ' + row.id,
          before: saved.label + ' · ' + stateText(saved.enabled),
          after: row.label.trim() + ' · ' + stateText(row.enabled),
        },
      ]
    }),
  )
})

watch(
  () => changes.value.length,
  (n) => {
    if (!n) diffOpen.value = false
  },
)
watch(preference, (value, previous) => {
  if (draftColor.value === previous) draftColor.value = value
})

let lastEdit: HTMLInputElement | undefined

function rememberEdit(event: Event) {
  feedback.value = ''
  if (event.target instanceof HTMLInputElement) lastEdit = event.target
}

function finishEdit(message: string) {
  diffOpen.value = false
  feedback.value = message
  // 操作栏会从页面移除，换组后原输入框可能已隐藏。
  void nextTick(() => {
    const target =
      lastEdit?.type === 'radio'
        ? lastEdit
            .closest('.tools__row')
            ?.querySelector<HTMLInputElement>('input[type="radio"]:checked')
        : lastEdit?.getClientRects().length
          ? lastEdit
          : (grid.value?.querySelector<HTMLButtonElement>('[aria-expanded="true"]') ??
            grid.value?.querySelector<HTMLButtonElement>('.tools__trigger'))
    target?.focus({ preventScroll: true })
  })
}

function discard(): void {
  draftColor.value = preference.value
  draftCaptcha.value = savedCaptcha.value
  dictionary.value = loadDictionary()
  finishEdit(ui.reset)
}

function save(): void {
  let persisted = true
  if (props.kind === 'settings') {
    persisted = setColorPreference(draftColor.value)
    if (draftCaptcha.value !== savedCaptcha.value)
      persisted = saveDemoCaptcha(draftCaptcha.value) && persisted
    savedCaptcha.value = draftCaptcha.value
  } else {
    if (dictionaryInvalid.value) return
    persisted = saveDictionary(dictionary.value)
    savedDictionary.value = loadDictionary()
    dictionary.value = loadDictionary()
  }
  finishEdit(persisted ? ui.saved : ui.sessionOnly)
}

function downloadExample(): void {
  if (generated.value)
    downloadTextFile('FluxDataTable.vue', generated.value, 'text/plain;charset=utf-8')
}
</script>

<style scoped>
.tools {
  --dur-move-ms: 360;
  --dur-bar: 0.22s;
  --ease-tools: cubic-bezier(0.33, 0, 0.25, 1);
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: calc(100dvh - 155px);
  font-size: var(--fs-body);
}
.tools__panel {
  padding: 18px;
  background: var(--c-surface);
  min-width: 0;
  overflow: hidden;
}
.tools h2,
.tools__trigger strong {
  font-size: var(--fs-title);
}
.tools__row,
.tools__setting {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tools__setting {
  justify-content: space-between;
  line-height: 2;
}
.tools__button,
.tools__input,
.tools__code {
  padding: 7px 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  color: var(--c-ink);
  background: var(--c-surface);
  font-size: var(--fs-caption);
}
.tools__button {
  cursor: pointer;
}
.tools__lab-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  min-height: 32px;
}
.tools__palette {
  display: flex;
  padding-left: 3px;
}
.tools__palette i {
  width: 11px;
  height: 11px;
  margin-left: -3px;
  border: 1px solid var(--c-surface);
  border-radius: var(--r-pill);
}
.tools__lab {
  margin-top: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--c-line);
}
.tools__button[aria-pressed='false'] {
  background: none;
}
.tools__button:is(:hover, :focus-within) {
  border-color: var(--c-series-blue);
}
.tools__button:has(:checked) {
  background: var(--c-ink);
  color: var(--c-surface);
}

.tools__groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
  gap: 12px;
  align-items: start;
}

.tools__trigger {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  text-align: start;
  width: 100%;
}

.tools__slot--open,
.tools__trigger > :nth-child(n + 3) {
  grid-column: 1/-1;
}
.tools__strip {
  display: flex;
  gap: 2px;
}

.tools__strip i:nth-child(2),
.tools__chip:nth-child(2) {
  --tone: var(--c-series-red);
}
.tools__strip i:nth-child(3),
.tools__chip:nth-child(3) {
  --tone: var(--c-series-blue);
}
.tools__strip i {
  flex: 1;
  height: 4px;
  background: var(--tone, var(--c-heat));
}
.tools__chip {
  border-radius: var(--r-pill);
  padding: 3px 9px;
  background: color-mix(in srgb, var(--tone, var(--c-heat)) 18%, var(--c-surface));
  overflow-wrap: anywhere;
}
.tools__button:disabled,
.tools__chip--off {
  opacity: 0.6;
  text-decoration: line-through;
}
.tools__dictionary {
  width: 100%;
  table-layout: fixed;
  overflow-wrap: anywhere;
  border-collapse: collapse;
}
.tools__dictionary :is(td, th) {
  text-align: start;
  padding: 6px 2px;
  border-bottom: 1px solid var(--c-line);
}

.tools__input,
.tools__code {
  width: 100%;
}
.tools__switch {
  appearance: none;
  width: 34px;
  height: 20px;
  border-radius: var(--r-pill);
  background: var(--c-ink-4) radial-gradient(circle, var(--c-on-dark) 6px, transparent 7px) left
    center/20px 20px no-repeat;
  transition: background-position var(--dur-bar);
  cursor: pointer;
}
.tools__switch:checked {
  background-color: var(--c-heat);
  background-position: right center;
}
.tools__commit,
.tools__feedback {
  position: sticky;
  bottom: 12px;
  margin: auto auto 0;
  z-index: 1;
  padding: 10px 14px;
  max-width: 100%;
  background: var(--c-dark);
  color: var(--c-on-dark);
  border-radius: var(--r-card);
  animation: rise-in var(--dur-bar) var(--ease-tools);
}
.tools__commit .tools__button {
  background: none;
  color: inherit;
}
.tools__commit .tools__button--primary {
  background: var(--c-accent);
  color: var(--c-dark);
}
.tools__commit ul {
  margin-top: 8px;
  overflow: auto;
  max-height: 25vh;
  overflow-wrap: anywhere;
}
</style>
