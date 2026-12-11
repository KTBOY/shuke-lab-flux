<template>
  <WorkbenchShell>
    <section class="audit" :style="studioTokens">
      <header>
        <h1 class="audit__title">{{ ui[kind].title }}</h1>
        <p>{{ ui[kind].description }}</p>
        <p class="audit__meta">{{ ui.sample }}</p>
      </header>
      <div class="audit__controls" role="group" :aria-label="ui.period">
        <button
          v-for="range in WORKBENCH_RANGES"
          :key="range.id"
          class="audit__button"
          type="button"
          :aria-pressed="range.id === rangeId"
          @click="rangeId = range.id"
        >
          {{ range.label }}
        </button>
      </div>
      <dl class="audit__stats" aria-live="polite">
        <div v-for="item in metrics" :key="item.label" class="panel audit__stat">
          <dt>{{ item.label }}</dt>
          <dd class="tnum">{{ item.value }}</dd>
        </div>
      </dl>
      <section v-if="kind === 'login'" class="panel audit__panel">
        <div class="audit__heading">
          <h2>{{ ui.activity }}</h2>
          <div class="audit__controls" role="group" :aria-label="ui.display">
            <button type="button" class="audit__button" :aria-pressed="heat" @click="heat = true">
              {{ ui.heatmap }}
            </button>
            <button type="button" class="audit__button" :aria-pressed="!heat" @click="heat = false">
              {{ ui.trend }}
            </button>
          </div>
        </div>
        <template v-if="heat">
          <div class="audit__scroll" @keydown="moveCell">
            <table class="audit__heatmap">
              <thead>
                <tr>
                  <th scope="col">{{ ui.dayHour }}</th>
                  <th v-for="hour in 24" :key="hour" scope="col">
                    {{ String(hour - 1).padStart(2, '0') }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(day, row) in cells" :key="day[0].start">
                  <th scope="row">{{ formatDay(day[0].start) }}</th>
                  <td v-for="(cell, column) in day" :key="cell.start">
                    <button
                      type="button"
                      class="audit__cell"
                      :style="{
                        '--heat':
                          (cell.count === 0 ? 0 : 22 + 78 * Math.sqrt(cell.count / peak)) + '%',
                        '--wave': Math.min(row * 2 + column, 30),
                      }"
                      :data-cell="row * 24 + column"
                      :tabindex="cellIndex === row * 24 + column ? 0 : -1"
                      :aria-label="cellLabel(cell)"
                      :aria-pressed="cellIndex === row * 24 + column"
                      :title="cellLabel(cell)"
                      @click="cellIndex = row * 24 + column"
                    ></button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="audit__meta" aria-live="polite">
            {{ activeCell ? cellLabel(activeCell) : ui.heatmapHint }}
          </p>
        </template>
        <PulseLineChart
          v-else
          :buckets="buckets"
          :label="ui.activity"
          :unit="ui.times"
          :hint="ui.heatmapHint"
        />
      </section>

      <section class="panel audit__panel" :aria-label="ui.query">
        <form class="audit__controls" @submit.prevent="applyFilters">
          <label class="audit__field">
            {{ ui.query }}
            <input
              v-model.trim="draftQuery"
              type="search"
              class="audit__input"
              :placeholder="ui.queryHint"
            />
          </label>
          <label class="audit__field">
            {{ ui.result }}
            <select v-model="draftResult" class="audit__input">
              <option value="">{{ ui.all }}</option>
              <option value="success">{{ ui.success }}</option>
              <option value="failed">{{ ui.failed }}</option>
            </select>
          </label>
          <button class="audit__button" type="submit">{{ ui.apply }}</button>
          <button class="audit__button" type="button" @click="resetFilters">{{ ui.reset }}</button>
          <button
            class="audit__button"
            type="button"
            :disabled="!records.length"
            @click="downloadCsv"
          >
            {{ ui.download }}
          </button>
        </form>

        <div v-if="pageRows.length" class="audit__scroll">
          <table class="audit__table">
            <thead>
              <tr>
                <th v-for="column in ui.headers" :key="column" scope="col">{{ column }}</th>
                <th scope="col">{{ ui.details }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pageRows" :key="row.record.id">
                <td v-for="(cell, index) in row.columns" :key="index">{{ cell }}</td>
                <td>
                  <button
                    class="audit__button"
                    type="button"
                    @click="openDetails(row.record, $event)"
                  >
                    {{ ui.detail }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else role="status">{{ ui.empty }}</p>
        <footer v-if="records.length" class="audit__controls">
          <button class="audit__button" type="button" :disabled="page <= 1" @click="page -= 1">
            {{ ui.previous }}
          </button>
          <span class="tnum" aria-live="polite"
            >{{ page }} / {{ pageCount }} · {{ formatCount(records.length) }} {{ ui.times }}</span
          >
          <button
            class="audit__button"
            type="button"
            :disabled="page >= pageCount"
            @click="page += 1"
          >
            {{ ui.next }}
          </button>
        </footer>
      </section>

      <dialog
        ref="details"
        class="audit__dialog"
        aria-labelledby="audit-details-title"
        @close="closeDetails"
      >
        <div class="audit__heading">
          <h2 id="audit-details-title">{{ ui.details }}</h2>
          <button class="audit__button" type="button" autofocus @click="details?.close()">
            {{ ui.close }}
          </button>
        </div>
        <template v-if="selected">
          <dl class="audit__details">
            <div v-for="(cell, index) in auditRecordColumns(selected)" :key="index">
              <dt>{{ ui.headers[index] }}</dt>
              <dd>{{ cell }}</dd>
            </div>
          </dl>
          <template v-if="kind === 'operation'">
            <h3>{{ ui.params }}</h3>
            <pre class="audit__params">{{ JSON.stringify(selected.params, null, 2) }}</pre>
          </template>
        </template>
      </dialog>
    </section>
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import PulseLineChart from '@/components/workbench/PulseLineChart.vue'
import { FLUX_STUDIO_THEME_ID, studioThemeRegistry } from '@/dashboard-studio/theme/themeRegistry'
import {
  auditCsv,
  auditHeatmap,
  auditRecordColumns,
  auditRecords,
  AUDIT_UI,
} from '@/data/audit-logs'
import type { AuditHeatCell, AuditKind, AuditRecord } from '@/data/audit-logs'
import { downloadTextFile } from '@/data/download-text'
import { WORKBENCH_RANGES } from '@/data/workbench'
import type { OperationResult, WorkbenchRangeId } from '@/data/workbench'
import {
  buildBuckets,
  formatCount,
  formatDay,
  rangeWindow,
  recordsInWindow,
} from '@/data/workbenchStats'

defineOptions({ name: 'Audit-Logs-View' })

interface Props {
  kind: AuditKind
}

const props = defineProps<Props>()
const ui = AUDIT_UI
const studioTokens = studioThemeRegistry.resolve(FLUX_STUDIO_THEME_ID).theme.tokens
const PAGE_SIZE = 15
const rangeId = ref<WorkbenchRangeId>(props.kind === 'login' ? '7d' : '24h')
const heat = ref(true)
const page = ref(1)
const query = ref('')
const draftQuery = ref('')
const result = ref<OperationResult | ''>('')
const draftResult = ref<OperationResult | ''>('')
const cellIndex = ref(0)
const selected = shallowRef<AuditRecord | null>(null)
const details = useTemplateRef('details')
let trigger: HTMLElement | null = null
const source = computed(() => auditRecords(props.kind))
const range = computed(
  () => WORKBENCH_RANGES.find((option) => option.id === rangeId.value) ?? WORKBENCH_RANGES[0],
)
const window = computed(() => rangeWindow(range.value))
const records = computed(() =>
  recordsInWindow(source.value, window.value.from, window.value.to)
    .filter((record) => {
      const haystack = [record.actor, record.source, record.action].join(' ').toLowerCase()
      return (!result.value || record.result === result.value) && haystack.includes(query.value)
    })
    .sort((a, b) => b.occurredAt - a.occurredAt || b.id.localeCompare(a.id)),
)
const pageCount = computed(() => Math.max(1, Math.ceil(records.value.length / PAGE_SIZE)))
const pageRows = computed(() =>
  records.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE).map((record) => ({
    record,
    columns: auditRecordColumns(record),
  })),
)
const metrics = computed(() => {
  const total = records.value.length
  const failures = records.value.filter((record) => record.result === 'failed').length
  return [
    { label: ui.count, value: formatCount(total) },
    { label: ui.rate, value: total ? ((100 * (total - failures)) / total).toFixed(1) + '%' : '—' },
    { label: ui.failures, value: formatCount(failures) },
    {
      label: ui.actors,
      value: formatCount(new Set(records.value.map((record) => record.actor)).size),
    },
    {
      label: ui.sources,
      value: formatCount(new Set(records.value.map((record) => record.source)).size),
    },
  ]
})
const cells = computed(() => auditHeatmap(records.value, window.value))
const peak = computed(() => Math.max(1, ...cells.value.flat().map((cell) => cell.count)))
const activeCell = computed(
  () => cells.value[Math.floor(cellIndex.value / 24)]?.[cellIndex.value % 24],
)
const buckets = computed(() => buildBuckets(records.value, range.value))

watch(records, () => {
  page.value = 1
  cellIndex.value = 0
})

function applyFilters(): void {
  query.value = draftQuery.value.toLowerCase()
  result.value = draftResult.value
  page.value = 1
}

function resetFilters(): void {
  draftQuery.value = ''
  draftResult.value = ''
  applyFilters()
}

function cellLabel(cell: AuditHeatCell): string {
  return cell.label + ' · ' + formatCount(cell.count) + ' ' + ui.times
}

async function moveCell(event: KeyboardEvent): Promise<void> {
  const offsets: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -24,
    ArrowDown: 24,
  }
  const step = offsets[event.key]
  if (
    !step ||
    !(event.target instanceof HTMLButtonElement) ||
    event.target.dataset.cell === undefined
  )
    return
  const container = event.currentTarget
  if (!(container instanceof HTMLElement)) return
  event.preventDefault()
  const next = cellIndex.value + step
  if (next < 0 || next >= cells.value.flat().length) return
  cellIndex.value = next
  await nextTick()
  container.querySelector<HTMLButtonElement>('[data-cell="' + next + '"]')?.focus()
}

async function openDetails(record: AuditRecord, event: MouseEvent): Promise<void> {
  trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  selected.value = record
  await nextTick()
  details.value?.showModal()
}

function closeDetails(): void {
  selected.value = null
  trigger?.focus()
  trigger = null
}

function downloadCsv(): void {
  downloadTextFile(
    props.kind + '-logs.csv',
    '\uFEFF' + auditCsv(records.value),
    'text/csv;charset=utf-8',
  )
}
</script>

<style scoped>
.audit {
  --dur-drawer: 0.24s;
  --dur-heat: 0.24s;
  --ease-audit: cubic-bezier(0.2, 0.7, 0.3, 1);
  display: grid;
  gap: 14px;
  min-width: 0;
  font-size: var(--fs-body);
}

.audit__title {
  font-size: var(--fs-kpi);
  font-weight: 550;
}

.audit__meta {
  color: var(--c-ink-3);
  font-size: var(--fs-label);
}

.audit__panel,
.audit__stat {
  display: grid;
  gap: 10px;
  padding: 12px;
  min-width: 0;
}

.audit__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 116px), 1fr));
  gap: 8px;
  margin: 0;
}

.audit__stat dd {
  margin: 0;
  font-size: var(--fs-metric);
}

.audit__controls,
.audit__heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.audit__heading {
  justify-content: space-between;
}

.audit__field {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.audit__button,
.audit__input {
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink);
  padding: 6px 10px;
  font-size: var(--fs-body);
}

.audit__input {
  min-width: 0;
  max-width: 100%;
}

.audit__button[aria-pressed='true'] {
  background: var(--c-dark);
  color: var(--c-on-dark);
}

.audit__button:disabled {
  opacity: 0.6;
}

.audit__scroll {
  overflow-x: auto;
}

.audit__heatmap,
.audit__table {
  width: 100%;
  text-align: start;
}

.audit__heatmap {
  min-width: 620px;
  border-spacing: 3px;
  font-size: var(--fs-label);
}

.audit__cell {
  display: block;
  width: 100%;
  min-height: 24px;
  padding: 0;
  border-radius: var(--r-card);
  background: color-mix(in srgb, var(--c-accent) var(--heat), var(--c-surface));
  animation: audit-heat var(--dur-heat) var(--ease-audit) both;
  animation-delay: calc(var(--wave) * 12ms);
}

.audit__cell[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--c-ink);
}

.audit__table {
  border-collapse: collapse;
}

.audit__table :is(th, td) {
  padding: 6px 8px;
  border-bottom: 1px solid var(--c-line);
  text-align: start;
  white-space: nowrap;
}

.audit__dialog {
  position: fixed;
  inset: 0 0 0 auto;
  width: min(100%, 420px);
  max-width: 100%;
  max-height: 100%;
  height: 100%;
  margin: 0;
  padding: 18px;
  border: 0;
  border-left: 1px solid var(--c-line);
  color: var(--c-ink);
  background: var(--c-surface-card);
  box-shadow: var(--sd-panel);
}

.audit__dialog[open] {
  animation: audit-drawer var(--dur-drawer) var(--ease-audit) both;
}

.audit__dialog::backdrop {
  background: var(--c-dark);
  opacity: 0.48;
}

.audit__details {
  display: grid;
  gap: 6px;
}

.audit__details div {
  display: grid;
  grid-template-columns: 95px minmax(0, 1fr);
  gap: 8px;
}

.audit__details dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.audit__params {
  overflow: auto;
  padding: 12px;
  border-radius: var(--r-card);
  color: var(--c-on-dark);
  background: var(--c-dark);
}

@keyframes audit-drawer {
  from {
    transform: translateX(100%);
  }
}

@keyframes audit-heat {
  from {
    background: var(--c-surface);
  }
}
</style>
