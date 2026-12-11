<template>
  <WorkbenchShell>
    <section class="tools">
      <header>
        <h1 class="tools__title">{{ title }}</h1>
        <p>{{ kind === 'code-generator' ? ui.codeDescription : ui.description }}</p>
      </header>

      <template v-if="kind === 'settings'">
        <section class="panel tools__panel">
          <h2>{{ ui.account }}</h2>
          <p>{{ ui.passwordHint }}</p>
          <label class="tools__check">
            <input v-model="draftCaptcha" type="checkbox" />
            {{ ui.captcha }}
          </label>
          <p>{{ ui.captchaHint }}</p>
        </section>
        <fieldset class="panel tools__panel">
          <legend>{{ ui.appearance }}</legend>
          <div class="tools__row">
            <label v-for="mode in APPEARANCES" :key="mode.id" class="tools__check">
              <input v-model="draftColor" type="radio" name="appearance" :value="mode.id" />
              {{ mode.label }}
            </label>
          </div>
        </fieldset>
      </template>

      <template v-else-if="kind === 'dictionary'">
        <div class="tools__row">
          <button
            class="tools__button"
            type="button"
            :aria-pressed="!dictionaryTable"
            @click="dictionaryTable = false"
          >
            {{ ui.collection }}
          </button>
          <button
            class="tools__button"
            type="button"
            :aria-pressed="dictionaryTable"
            @click="dictionaryTable = true"
          >
            {{ ui.table }}
          </button>
        </div>
        <div class="tools__groups" :class="{ 'tools__groups--table': dictionaryTable }">
          <article
            v-for="group in dictionary"
            :key="group.id"
            class="panel tools__panel tools__group"
            :class="{ 'tools__group--open': openGroup === group.id || dictionaryTable }"
          >
            <button
              v-if="!dictionaryTable"
              type="button"
              class="tools__trigger"
              :aria-expanded="openGroup === group.id"
              :aria-controls="'dictionary-' + group.id"
              @click="openGroup = openGroup === group.id ? null : group.id"
            >
              <strong>{{ group.label }}</strong>
              <code>{{ group.id }}</code>
              <span class="tnum"
                >{{ group.items.filter((item) => item.enabled).length }} /
                {{ group.items.length }}</span
              >
            </button>
            <h2 v-else>
              {{ group.label }} · <code>{{ group.id }}</code>
            </h2>
            <div
              :id="'dictionary-' + group.id"
              class="tools__disclosure"
              :inert="openGroup !== group.id && !dictionaryTable"
            >
              <div class="tools__disclosure-content">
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
                          v-model="item.enabled"
                          type="checkbox"
                          :aria-label="ui.on + ' · ' + item.id"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </article>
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

      <p v-if="feedback" role="status">{{ feedback }}</p>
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
import { computed, ref, watch } from 'vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { useColorMode } from '@/composables/useColorMode'
import {
  ADMIN_PAGES,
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
const title = computed(() => ADMIN_PAGES.find((page) => page.routeName === props.kind)?.label ?? '')
const { preference, setColorPreference } = useColorMode()
const savedCaptcha = ref(isDemoCaptchaEnabled())
const draftCaptcha = ref(savedCaptcha.value)
const draftColor = ref(preference.value)
const savedDictionary = ref(loadDictionary())
const dictionary = ref(loadDictionary())
const dictionaryTable = ref(false)
const openGroup = ref<string | null>(null)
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

watch(preference, (value, previous) => {
  if (draftColor.value === previous) draftColor.value = value
})

function discard(): void {
  draftColor.value = preference.value
  draftCaptcha.value = savedCaptcha.value
  dictionary.value = loadDictionary()
  diffOpen.value = false
  feedback.value = ''
}

function save(): void {
  let persisted = true
  if (props.kind === 'settings') {
    setColorPreference(draftColor.value)
    if (draftCaptcha.value !== savedCaptcha.value) persisted = saveDemoCaptcha(draftCaptcha.value)
    savedCaptcha.value = draftCaptcha.value
  } else {
    if (dictionaryInvalid.value) return
    const normalized = dictionary.value.map((group) => ({
      ...group,
      items: group.items.map((row) => ({ ...row, label: row.label.trim() })),
    }))
    persisted = saveDictionary(normalized)
    savedDictionary.value = loadDictionary()
    dictionary.value = loadDictionary()
  }
  diffOpen.value = false
  feedback.value = persisted ? ui.saved : ui.sessionOnly
}

function downloadExample(): void {
  if (generated.value)
    downloadTextFile('FluxDataTable.vue', generated.value, 'text/plain;charset=utf-8')
}
</script>

<style scoped>
.tools {
  --dur-disclose: 0.26s;
  --ease-tools: cubic-bezier(0.2, 0.7, 0.3, 1);
  display: grid;
  gap: 14px;
  min-width: 0;
  font-size: var(--fs-body);
}
.tools__title {
  font-size: var(--fs-kpi);
  font-weight: 550;
}
.tools__panel {
  display: grid;
  gap: 8px;
  padding: 12px;
  min-width: 0;
}
.tools__panel legend {
  padding-inline: 5px;
}
.tools__row,
.tools__check {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.tools__button,
.tools__input {
  padding: 6px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink);
}
.tools__button--primary,
.tools__button[aria-pressed='true'] {
  background: var(--c-dark);
  color: var(--c-on-dark);
}
.tools__button:disabled {
  opacity: 0.55;
}
.tools__groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
  align-items: start;
  gap: 8px;
}
.tools__groups--table {
  grid-template-columns: minmax(0, 1fr);
}
.tools__trigger {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  text-align: start;
}
.tools__disclosure {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--dur-disclose) var(--ease-tools);
}
.tools__group--open .tools__disclosure {
  grid-template-rows: 1fr;
}
.tools__disclosure-content {
  min-height: 0;
  overflow: hidden;
}
.tools__dictionary {
  width: 100%;
  table-layout: fixed;
  overflow-wrap: anywhere;
  text-align: start;
  border-collapse: collapse;
}
.tools__dictionary :is(td, th) {
  padding: 5px;
  text-align: start;
  border-bottom: 1px solid var(--c-line);
}
.tools__dictionary .tools__input {
  width: 100%;
}
.tools__commit {
  position: sticky;
  bottom: 8px;
  padding: 10px;
  z-index: 2;
}
.tools__commit li {
  padding-top: 5px;
}
.tools__code {
  width: 100%;
  overflow: auto;
  padding: 8px;
  border-radius: var(--r-card);
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  color: var(--c-ink);
}
</style>
