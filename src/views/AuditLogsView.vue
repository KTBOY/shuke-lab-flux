<template>
  <WorkbenchShell :subtitle="ui[kind].description + ' · ' + ui.sample">
    <template #modes>
      <div class="audit__controls" role="group" :aria-label="ui.period">
        <button
          v-for="range in WORKBENCH_RANGES"
          :key="range.id"
          class="audit__button"
          type="button"
          :aria-pressed="range.id === rangeId"
          @click="changeRange(range.id)"
        >
          {{ range.label }}
        </button>
      </div>
    </template>
    <section class="audit" :style="studioTokens">
      <section v-if="kind === 'operation'" class="receipt panel tnum" aria-live="polite">
        <img :src="printer" alt="" />
        <div class="receipt__main">
          {{ ticket.rate }}
          <strong>{{ rate }}<small v-if="records.length">%</small></strong>
          <p>
            <b>✓ {{ formatCount(records.length - failed.length) }} {{ ticket.ok }}</b> /
            {{ ticket.total }} {{ formatCount(records.length) }} {{ ui.times }}
          </p>
          {{ formatCount(actorCount) }} {{ ticket.accounts }}　·　{{ formatCount(sourceCount) }}
          {{ ticket.sources }}
        </div>
        <div class="receipt__stub">
          <template v-if="latest">
            <span
              >{{ failed.length > 1 ? ticket.latest + ' · ' : ''
              }}{{ formatDateTime(latest.occurredAt) }}</span
            >
            <strong>{{ formatCount(failed.length) }} {{ ticket.failed }}</strong>
            <code>{{ latest.action }}</code>
          </template>
          <b v-else>{{ records.length ? ticket.clear : ui.empty }}</b>
          <button v-if="result || latest" type="button" @click="toggleFailures">
            {{ result ? ticket.all : ticket.inspect }}
          </button>
        </div>
      </section>
      <dl v-else class="audit__stats panel" aria-live="polite">
        <div v-for="item in metrics" :key="item.label" class="audit__stat">
          <dt>{{ item.label }}</dt>
          <dd class="tnum">{{ item.value }}</dd>
        </div>
      </dl>
      <section v-if="kind === 'login'" class="panel audit__panel">
        <div class="audit__heading">
          <h2>{{ ui.activity }}</h2>
          <button
            v-if="heat && peak.count"
            class="audit__peak"
            type="button"
            @click="focusCell(peakIndex)"
          >
            {{ ui.peak }} · {{ peak.label }} · {{ peak.count }} {{ ui.times }}
          </button>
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
          <div
            ref="matrix"
            class="audit__scroll audit__matrix"
            @keydown="moveCell"
            :title="ui.heatmapHint"
          >
            <table class="audit__heatmap">
              <thead>
                <tr>
                  <th scope="col">{{ ui.dayHour }}</th>
                  <th v-for="hour in 24" :key="hour" scope="col">
                    {{ hour % 3 === 1 ? String(hour - 1).padStart(2, '0') : '' }}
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
                      :style="{ '--wave': row * (cells.length > 7 ? 0.5 : 2) + column }"
                      :data-count="cell.count"
                      :data-failures="cell.failures"
                      :data-level="cell.level"
                      :class="{ 'audit__cell--failed': cell.failures }"
                      :data-cell="row * 24 + column"
                      :tabindex="cellIndex === row * 24 + column ? 0 : -1"
                      :aria-label="cellLabel(cell)"
                      :aria-pressed="cellIndex === row * 24 + column"
                      :title="cellLabel(cell)"
                      @focus="cellIndex = row * 24 + column"
                      @click="cellIndex = row * 24 + column"
                      @pointerenter="preview = cell"
                      @pointerleave="preview = null"
                    ></button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="audit__heading audit__meta">
            <output class="tnum" aria-live="polite">{{ cellLabel(preview ?? activeCell) }}</output>
            <span class="audit__legend">
              <span v-for="(level, index) in ui.levels" :key="level"
                ><i :data-level="index"></i>{{ level }}</span
              >
              <span><i class="audit__cell--failed"></i>{{ ui.withFailures }}</span>
            </span>
          </div>
        </template>
        <PulseLineChart
          v-else
          class="audit__trend"
          :buckets="buckets"
          :label="ui.activity"
          :unit="ui.times"
          :hint="WORKBENCH_UI.pulse.chartHint"
        />
      </section>

      <section class="panel audit__panel" :aria-label="ui.query">
        <form class="audit__controls audit__filters" @submit.prevent="applyFilters">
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
            <AppSelect v-model="draftResult" class="audit__select" :options="resultOptions" />
          </label>
          <button class="audit__button audit__button--primary" type="submit">{{ ui.apply }}</button>
          <button class="audit__button" type="button" @click="resetFilters">{{ ui.reset }}</button>
          <button
            class="audit__button audit__export"
            type="button"
            :disabled="!records.length"
            @click="downloadCsv"
          >
            {{ ui.download }}
          </button>
        </form>

        <div class="audit__heading audit__meta">
          <span aria-live="polite">{{ formatCount(records.length) }} {{ ui.records }}</span>
          <footer v-if="records.length" class="audit__controls">
            <button class="audit__button" type="button" :disabled="page <= 1" @click="page -= 1">
              {{ ui.previous }}
            </button>
            <span class="tnum" aria-live="polite">{{ page }} / {{ pageCount }}</span>
            <button
              class="audit__button"
              type="button"
              :disabled="page >= pageCount"
              @click="page += 1"
            >
              {{ ui.next }}
            </button>
          </footer>
        </div>
        <div v-if="pageRows.length" class="audit__scroll">
          <table class="audit__table">
            <thead>
              <tr>
                <th v-for="column in ui.headers" :key="column" scope="col">{{ column }}</th>
                <th scope="col">{{ ui.details }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in pageRows"
                :key="row.record.id"
                :data-id="row.record.id"
                :class="{ 'is-selected': selected === row.record }"
              >
                <td class="tnum">{{ row.columns[0] }}</td>
                <td>{{ row.record.actor }}</td>
                <td>
                  <span v-if="row.method" class="audit__badge">{{ row.method }}</span>
                  {{ row.path }}
                </td>
                <td class="tnum">{{ row.record.source }}</td>
                <td>
                  <span class="audit__badge" :data-result="row.record.result">{{
                    row.columns[4]
                  }}</span>
                </td>
                <td class="tnum audit__meta">{{ row.columns[5] }}</td>
                <td>
                  <button
                    class="audit__button"
                    type="button"
                    :aria-label="ui.detail + ' ' + row.record.id"
                    aria-haspopup="dialog"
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
      </section>

      <dialog
        ref="details"
        class="audit__dialog"
        :class="{ 'audit__dialog--closing': closing }"
        :data-id="selected?.id"
        @cancel.prevent="dismiss"
        @keydown.ctrl.k.stop.prevent
        @keydown.meta.k.stop.prevent
        @animationend.self="finishDismiss"
        aria-labelledby="audit-details-title"
        @close="closeDetails"
      >
        <div class="audit__heading">
          <h2 id="audit-details-title">{{ ui.details }}</h2>
          <button class="audit__button" type="button" autofocus @click="dismiss">
            {{ ui.close }}
          </button>
        </div>
        <template v-if="selected">
          <p class="audit__meta">{{ ui.record }} · {{ selected.id }}</p>
          <dl class="audit__details">
            <div v-for="(cell, index) in auditRecordColumns(selected).slice(0, 5)" :key="index">
              <dt>
                {{ ui.headers[index]
                }}<template v-if="index === 4 && selected.elapsed !== null">
                  / {{ ui.headers[5] }}</template
                >
              </dt>
              <dd>
                <template v-if="index === 4"
                  ><span class="audit__badge" :data-result="selected.result">{{ cell }}</span>
                  <span v-if="selected.elapsed !== null" class="tnum audit__meta">
                    {{ selected.elapsed }} ms</span
                  >
                </template>
                <template v-else>{{ cell }}</template>
              </dd>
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
import { useRoute, useRouter } from 'vue-router'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import type { SelectOption } from '@/components/ui/select'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import PulseLineChart from '@/components/workbench/PulseLineChart.vue'
import { FLUX_STUDIO_THEME_ID, studioThemeRegistry } from '@/dashboard-studio/theme/themeRegistry'
import {
  auditCsv,
  auditHeatmap,
  filterAuditRecords,
  auditRecordColumns,
  auditRecords,
  AUDIT_UI,
} from '@/data/audit-logs'
import type { AuditHeatCell, AuditKind, AuditRecord } from '@/data/audit-logs'
import { downloadTextFile } from '@/data/download-text'
import { WORKBENCH_RANGES, WORKBENCH_UI } from '@/data/workbench'
import type { OperationResult, WorkbenchRangeId } from '@/data/workbench'
import {
  buildBuckets,
  formatCount,
  formatDay,
  rangeWindow,
  formatDateTime,
} from '@/data/workbenchStats'
import printer from '@/assets/img/audit-printer.svg?no-inline'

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
const resultOptions: readonly SelectOption<OperationResult | ''>[] = [
  { value: '', label: ui.all },
  { value: 'success', label: ui.success },
  { value: 'failed', label: ui.failed },
]
const cellIndex = ref(0)
const preview = shallowRef<AuditHeatCell | null>(null)
const matrix = useTemplateRef<HTMLDivElement>('matrix')
const closing = ref(false)
const selected = shallowRef<AuditRecord | null>(null)
const details = useTemplateRef('details')
let trigger: HTMLElement | null = null
const source = computed(() => auditRecords(props.kind))
const range = computed(
  () => WORKBENCH_RANGES.find((option) => option.id === rangeId.value) ?? WORKBENCH_RANGES[0],
)
const window = computed(() => rangeWindow(range.value))
const records = computed(() =>
  filterAuditRecords(source.value, window.value, query.value, result.value),
)
const pageCount = computed(() => Math.max(1, Math.ceil(records.value.length / PAGE_SIZE)))
const pageRows = computed(() =>
  records.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE).map((record) => ({
    record,
    columns: auditRecordColumns(record),
    method: props.kind === 'operation' ? record.action.split(' ')[0] : '',
    path:
      props.kind === 'operation'
        ? record.action.slice(record.action.indexOf(' ') + 1)
        : record.action,
  })),
)
const ticket = ui.receipt
const failed = computed(() => records.value.filter((r) => r.result === 'failed'))
const latest = computed(() => failed.value[0])
const actorCount = computed(() => new Set(records.value.map((r) => r.actor)).size)
const sourceCount = computed(() => new Set(records.value.map((r) => r.source)).size)
const rate = computed(() => {
  const total = records.value.length
  return total ? ((100 * (total - failed.value.length)) / total).toFixed(1) : '—'
})
const metrics = computed(() => {
  return [
    { label: ui.count, value: formatCount(records.value.length) },
    { label: ui.rate, value: records.value.length ? rate.value + '%' : '—' },
    { label: ui.failures, value: formatCount(failed.value.length) },
    {
      label: ui.actors,
      value: formatCount(actorCount.value),
    },
    {
      label: ui.sources,
      value: formatCount(sourceCount.value),
    },
  ]
})
const cells = computed(() => auditHeatmap(records.value, window.value))
const hours = computed(() => cells.value.flat())
const peakIndex = computed(() =>
  hours.value.reduce((index, cell, i) => (cell.count > hours.value[index].count ? i : index), 0),
)
const peak = computed(() => hours.value[peakIndex.value])
const activeCell = computed(() => hours.value[cellIndex.value])
const buckets = computed(() => buildBuckets(records.value, range.value))

watch(records, () => {
  page.value = 1
  cellIndex.value = 0
  preview.value = null
  matrix.value?.scrollTo(0, 0)
})
watch(heat, () => {
  preview.value = null
})

const route = useRoute()
const router = useRouter()
let clearing = false
watch(
  [() => props.kind, () => route.query.result],
  ([kind, value]) => {
    if (clearing && value === undefined && kind === 'operation') {
      clearing = false
      return
    }
    clearing = false
    rangeId.value = kind === 'operation' ? '24h' : '7d'
    draftQuery.value = query.value = ''
    draftResult.value = result.value =
      kind === 'operation' && (value === 'failed' || value === 'success') ? value : ''
  },
  { immediate: true },
)

function changeRange(id: WorkbenchRangeId) {
  rangeId.value = id
  clearEntry()
}
function clearEntry() {
  if (props.kind !== 'operation' || route.query.result === undefined) return
  clearing = true
  void router.replace({ query: { ...route.query, result: undefined }, hash: route.hash })
}

function applyFilters(): void {
  clearEntry()
  query.value = draftQuery.value
  result.value = draftResult.value
  page.value = 1
}
function toggleFailures() {
  clearEntry()
  draftResult.value = result.value = result.value ? '' : 'failed'
  page.value = 1
}

function resetFilters(): void {
  draftQuery.value = ''
  draftResult.value = ''
  applyFilters()
}

function cellLabel(cell: AuditHeatCell): string {
  return (
    cell.label +
    ' · ' +
    formatCount(cell.count) +
    ' ' +
    ui.times +
    (cell.failures ? ' · ' + ui.failed + ' ' + cell.failures + ' ' + ui.times : '')
  )
}

function moveCell(event: KeyboardEvent): void {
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
  event.preventDefault()
  const index = Number(event.target.dataset.cell)
  if ((step === 1 && index % 24 === 23) || (step === -1 && index % 24 === 0)) return
  void focusCell(index + step)
}

async function focusCell(index: number): Promise<void> {
  if (index < 0 || index >= hours.value.length) return
  preview.value = null
  cellIndex.value = index
  await nextTick()
  matrix.value?.querySelector<HTMLButtonElement>('[data-cell="' + index + '"]')?.focus()
}

async function dismiss() {
  closing.value = true
  await nextTick()
  if (!details.value?.getAnimations().length) finishDismiss()
}
function finishDismiss() {
  if (closing.value) details.value?.close()
}

async function openDetails(record: AuditRecord, event: MouseEvent): Promise<void> {
  trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  selected.value = record
  await nextTick()
  details.value?.showModal()
  details.value?.scrollTo(0, 0)
}

function closeDetails(): void {
  selected.value = null
  closing.value = false
  trigger?.focus({ preventScroll: true })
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
.receipt {
  display: grid;
  grid-template-columns: 31% 39% 30%;
  align-items: center;
  background: linear-gradient(107deg, var(--c-accent-soft), var(--c-surface) 60%);
  overflow: hidden;
  color: var(--c-ink-3);
  font-size: var(--fs-caption);
}
.receipt img {
  width: 90%;
  max-width: 202px;
  justify-self: center;
}
.receipt__main {
  padding: 20px 8px;
}
.receipt__main strong {
  display: block;
  color: var(--c-ink);
  font-size: var(--fs-pulse);
  letter-spacing: -0.05em;
  line-height: 1.2;
}
.receipt small {
  font-size: var(--fs-metric);
}
.receipt p {
  margin: 6px 0 10px;
  font-size: var(--fs-body);
}
.receipt b {
  color: var(--c-gauge);
}
.receipt__stub {
  position: relative;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 5px;
  padding: 18px;
  border-left: 1px dashed var(--c-line-dash);
  background: var(--c-surface);
  overflow-wrap: anywhere;
  min-width: 0;
}
.receipt__stub::before,
.receipt__stub::after {
  content: '';
  position: absolute;
  left: -10px;
  top: -10px;
  width: 19px;
  height: 19px;
  border-radius: var(--r-pill);
  background: var(--c-canvas);
  border: 1px solid var(--c-line);
}
.receipt__stub::after {
  top: auto;
  bottom: -10px;
}
.receipt__stub strong {
  font-size: var(--fs-metric);
  color: var(--c-failure);
}
.receipt__stub code {
  max-width: 100%;
}
.receipt__stub button {
  margin-top: 6px;
  padding: 9px 12px;
  border-radius: var(--r-pill);
  color: var(--c-failure);
  background: color-mix(in srgb, currentColor 9%, transparent);
}
.receipt__stub button:hover {
  text-decoration: underline;
}
@container wb (max-width:600px) {
  .receipt {
    grid-template-columns: 40% 60%;
  }
  .receipt__main strong {
    font-size: var(--fs-display);
  }
  .receipt__stub {
    grid-column: 1/-1;
    border: 0;
    border-top: 1px dashed var(--c-line-dash);
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 12px 16px;
  }
  .receipt__stub::after {
    inset: -10px -10px auto auto;
  }
  .receipt__stub strong {
    font-size: var(--fs-title);
  }
  .receipt__stub button {
    grid-column: 2;
    grid-row: 1/4;
    margin: 0;
  }
}
.audit {
  --dur-drawer: 0.28s;
  --dur-heat: 0.29s;
  --dur-wave: 13ms;
  --ease-audit: cubic-bezier(0.2, 0.7, 0.3, 1);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  font-size: var(--fs-body);
}
.audit__meta,
.audit__stat dt,
.audit__details dt,
.audit__table th {
  color: var(--c-ink-3);
  font-size: var(--fs-caption);
}
.audit__panel,
.audit__stats {
  display: grid;
  gap: 10px;
  padding: 14px 18px;
  min-width: 0;
  background: var(--c-surface);
}
.audit__panel {
  grid-template-columns: minmax(0, 1fr);
}
.audit__heading h2,
.audit__dialog h3 {
  font-size: var(--fs-title);
}
.audit__stats {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 112px), 1fr));
  margin: 0;
}
.audit__stat dd {
  margin: 4px 0 0;
  font-size: var(--fs-metric);
  line-height: 1.1;
}
.audit__stat:nth-child(3) dd {
  color: var(--c-failure);
}
.audit__controls,
.audit__heading,
.audit__field,
.audit__legend,
.audit__legend span {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.audit__heading {
  justify-content: space-between;
}
.audit__field {
  font-size: var(--fs-caption);
}
.audit__button,
.audit__input {
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  background: var(--c-surface);
  color: var(--c-ink);
  padding: 7px 12px;
  font-size: var(--fs-caption);
}
.audit__input {
  min-width: 0;
  max-width: 100%;
}
.audit__input[type='search'] {
  width: min(30cqi, 320px);
}
.audit__field .audit__select {
  font-size: var(--fs-caption);
}
.audit__button[aria-pressed] {
  border-color: transparent;
  background: transparent;
}
.audit__button[aria-pressed='true'],
.audit__button:enabled:hover {
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
  border-color: var(--c-line);
}
.audit__button--primary {
  background: var(--c-ink);
  color: var(--c-surface);
}
.audit__button:enabled:hover {
  color: var(--c-ink);
  border-color: var(--c-tick-mid);
}
.audit__button:disabled {
  opacity: 0.55;
}
.audit__controls:has([aria-pressed]) {
  background: var(--c-line);
  gap: 1px;
  border-radius: var(--r-control);
}
.audit__peak {
  margin-right: auto;
  font-size: var(--fs-caption);
  color: var(--c-ink-2);
}
.audit__peak:hover {
  text-decoration: underline;
}
.audit__scroll {
  overflow: auto;
  overscroll-behavior: contain;
}
.audit__matrix {
  max-height: 322px;
  scroll-padding: 26px 0 0 57px;
  scroll-snap-type: x proximity;
}
.audit__heatmap,
.audit__table {
  width: 100%;
  text-align: start;
}
.audit__heatmap {
  table-layout: fixed;
  min-width: 716px;
  border-spacing: 3px;
  font-size: var(--fs-label);
}
.audit__heatmap th {
  font-weight: 500;
  color: var(--c-ink-3);
  position: sticky;
  z-index: 1;
  background: var(--c-surface);
  text-align: center;
}
.audit__heatmap th:first-child {
  width: 54px;
  left: 0;
}
.audit__heatmap thead th {
  scroll-snap-align: start;
  top: 0;
  height: 18px;
}
.audit__heatmap thead th:first-child {
  z-index: 2;
  font-size: var(--fs-mini);
}
.audit__heatmap td {
  padding: 0;
}
.audit__cell,
.audit__legend i {
  --tone: var(--c-line);
  display: block;
  background-color: var(--tone);
  border-radius: var(--r-cell);
}
.audit__cell {
  width: 100%;
  height: clamp(24px, 2.6cqi, 32px);
  padding: 0;
  animation: audit-heat var(--dur-heat) var(--ease-audit) both;
  animation-delay: calc(var(--wave) * var(--dur-wave));
}
.audit__legend i {
  width: 14px;
  height: 14px;
}
.audit__legend span {
  gap: 4px;
}
.audit__panel [data-level='1'] {
  --tone: color-mix(in srgb, var(--c-heat) 25%, var(--c-surface));
}
.audit__panel [data-level='2'] {
  --tone: color-mix(in srgb, var(--c-heat) 58%, var(--c-surface));
}
.audit__panel [data-level='3'] {
  --tone: var(--c-heat);
}
.audit__cell--failed {
  background-image: repeating-linear-gradient(
    -45deg,
    transparent 0 4px,
    color-mix(in srgb, var(--c-failure) 55%, transparent) 4px 5.5px
  );
}
.audit__cell:is([aria-pressed='true'], :hover, :focus-visible) {
  box-shadow: inset 0 0 0 2px var(--c-ink);
}
.audit__trend {
  height: clamp(220px, 24cqi, 295px);
}
.audit__filters {
  border-bottom: 1px solid var(--c-line);
  padding-bottom: 12px;
}
.audit__export {
  margin-left: auto;
}
.audit__table {
  border-collapse: collapse;
  font-size: var(--fs-caption);
}
.audit__table :is(th, td) {
  padding: 7px 8px;
  border-bottom: 1px solid var(--c-line);
  text-align: start;
  white-space: nowrap;
}
.audit__table th {
  font-weight: 500;
  background: var(--c-canvas);
}
.audit__table tr:is(:hover, .is-selected) {
  background: color-mix(in srgb, var(--c-accent) 14%, var(--c-surface));
}
.audit__badge {
  --badge: var(--c-series-blue);
  padding: 3px 7px;
  border-radius: var(--r-cell);
  font-size: var(--fs-label);
  font-weight: 600;
  color: color-mix(in srgb, var(--badge) 42%, var(--c-ink));
  background: color-mix(in srgb, var(--badge) 20%, var(--c-surface));
}
.audit__badge[data-result] {
  --badge: var(--c-heat);
  border-radius: var(--r-pill);
}
.audit__badge[data-result='failed'] {
  --badge: var(--c-failure);
}
.audit__badge[data-result]::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 4px;
  border-radius: 50%;
  background: var(--badge);
}
.audit__table .audit__button {
  padding: 4px 8px;
  border-color: transparent;
  background: transparent;
}
/* 原生模态阻止焦点离开，但鼠标滚轮仍能穿过遮罩滚动文档。 */
:global(html:has(.audit__dialog[open])) {
  overflow: hidden;
  scrollbar-gutter: stable;
}
.audit__details .audit__meta {
  margin-left: 8px;
}
.audit__dialog {
  position: fixed;
  inset: 0 0 0 auto;
  width: min(100%, 480px);
  max-width: 100%;
  max-height: 100%;
  height: 100%;
  margin: 0;
  padding: 22px;
  border: 0;
  border-left: 1px solid var(--c-line);
  color: var(--c-ink);
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
  overscroll-behavior: contain;
}
.audit__dialog[open] {
  animation: audit-drawer var(--dur-drawer) var(--ease-audit) both;
}
.audit__dialog[open].audit__dialog--closing {
  animation-name: audit-close;
}
.audit__dialog::backdrop {
  background: color-mix(in srgb, var(--c-dark) 28%, transparent);
  backdrop-filter: blur(4px);
}
.audit__details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 8px;
  border: 1px solid var(--c-line);
  padding: 16px;
  border-radius: var(--r-card);
  margin: 20px 0;
}
.audit__details div:nth-child(3) {
  grid-column: 1/-1;
}
.audit__details dd {
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}
.audit__params {
  overflow: auto;
  padding: 18px;
  border-radius: var(--r-card);
  line-height: 1.9;
  color: var(--c-on-dark);
  background: var(--c-dark);
}
@container wb (max-width:650px) {
  .audit__panel,
  .audit__stats {
    padding: 12px;
  }
  .audit__stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .audit__stat dd {
    font-size: var(--fs-title);
  }
  .audit__field,
  .audit__input[type='search'] {
    width: 100%;
  }
  .audit__input {
    flex: 1;
  }
  .audit__peak {
    order: 1;
    width: 100%;
    text-align: left;
  }
}
@keyframes audit-drawer {
  from {
    transform: translateX(100%);
  }
}
@keyframes audit-close {
  to {
    transform: translateX(100%);
  }
}
@keyframes audit-heat {
  from {
    opacity: 0.12;
    transform: scale(0.76);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
