<template>
  <WorkbenchShell :subtitle="kind === 'departments' ? ui.description : ui.positionsDescription">
    <template v-if="kind === 'departments'" #modes>
      <div class="org__controls">
        <label>
          {{ ui.department }}
          <select
            class="org__button"
            :value="department.id"
            @change="choose(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="item in ORGANIZATION" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </label>
        <button
          type="button"
          class="org__button"
          :aria-label="ui.zoomOut"
          :disabled="zoom <= 0.8"
          @click="zoom -= 0.2"
        >
          −
        </button>
        <button type="button" class="org__button" :aria-label="ui.zoomReset" @click="zoom = 1">
          <span class="tnum">{{ Math.round(zoom * 100) }}%</span>
        </button>
        <button
          type="button"
          class="org__button"
          :aria-label="ui.zoomIn"
          :disabled="zoom >= 1.4"
          @click="zoom += 0.2"
        >
          +
        </button>
      </div>
    </template>
    <section class="org">
      <template v-if="kind === 'departments'">
        <div class="org__layout panel">
          <div class="org__canvas" ref="canvas">
            <div class="org__graph" :style="{ '--zoom': zoom }" role="group" :aria-label="ui.graph">
              <svg
                class="org__edges"
                viewBox="0 0 800 300"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path v-for="edge in edges" :key="edge.id" :d="edge.d" class="org__edge" />
                <g v-if="tracePath" :key="department.id">
                  <path :d="tracePath" pathLength="100" class="org__edge org__edge--active" />
                  <path :d="tracePath" pathLength="100" class="org__pulse" />
                </g>
              </svg>
              <button
                v-for="item in nodes"
                :key="item.id"
                :class="{ 'is-parent': path.includes(item.department) }"
                :data-branch="item.branch"
                :data-department="item.id"
                class="org__node"
                type="button"
                :style="{ left: item.x / 8 + '%', top: item.y / 3 + '%' }"
                :aria-pressed="item.id === department.id"
                @click="choose(item.id)"
              >
                <strong>{{ item.name }}</strong
                ><small>{{ item.leadName }}</small
                ><span>{{ item.total }} {{ ui.people }}</span>
              </button>
            </div>
          </div>
          <section class="org__card org__summary" aria-live="polite">
            <h2>{{ department.name }}</h2>
            <p v-if="path.length > 1" class="label muted">
              {{ path.map((item) => item.name).join(' › ') }}
            </p>
            <p>{{ ui.lead }} · {{ departmentLead(department) }}</p>
            <h3>{{ ui.members }} · {{ members.length }} {{ ui.people }}</h3>
            <ul v-if="members.length">
              <li v-for="user in members" :key="user.id">
                <span aria-hidden="true">{{ user.name.slice(0, 1) }}</span
                ><span
                  >{{ user.name }}<small>{{ user.title }}</small></span
                >
              </li>
            </ul>
            <p v-else>{{ ui.empty }}</p>
            <RouterLink :to="{ name: ROUTE_NAME.users, query: { department: department.id } }">{{
              ui.usersLink
            }}</RouterLink>
          </section>
        </div>
      </template>
      <div v-else class="panel org__card org__table-wrap">
        <div class="org__controls">
          <button type="button" class="org__button" @click="editPosition()">
            {{ ui.addPosition }}
          </button>
          <RouterLink :to="{ name: ROUTE_NAME.users }">{{ ui.assignMembers }}</RouterLink>
        </div>
        <form v-if="draft" class="org__controls" @submit.prevent="savePosition">
          <label
            >{{ ui.positionName }}
            <input v-model.trim="draft.name" class="org__button" required maxlength="40"
          /></label>
          <label>
            {{ ui.department }}
            <select v-model="draft.departmentId" class="org__button">
              <option v-for="item in ORGANIZATION" :key="item.id" :value="item.id">
                {{ item.name }}
              </option>
            </select>
          </label>
          <button type="submit" class="org__button">{{ ui.save }}</button>
          <button type="button" class="org__button" @click="cancelEdit">{{ ui.cancel }}</button>
        </form>
        <div v-if="pendingRemove" class="org__controls">
          <span>{{ ui.removeConfirm }} {{ pendingRemove.name }}</span>
          <button type="button" class="org__button" @click="deletePosition">
            {{ ui.removePosition }}
          </button>
          <button type="button" class="org__button" @click="pendingRemove = null">
            {{ ui.cancel }}
          </button>
        </div>
        <p v-if="feedback" role="status">{{ feedback }}</p>
        <table class="org__table">
          <thead>
            <tr>
              <th scope="col">{{ ui.position }}</th>
              <th scope="col">{{ ui.person }}</th>
              <th scope="col">{{ ui.department }}</th>
              <th scope="col">{{ ui.editPosition }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in positions" :key="row.position.id">
              <td>{{ row.position.name }}</td>
              <td>{{ row.members.map((user) => user.name).join('、') || '—' }}</td>
              <td>
                <RouterLink
                  :to="{ name: 'departments', query: { department: row.department.id } }"
                  >{{ row.department.name }}</RouterLink
                >
              </td>
              <td class="org__controls">
                <button type="button" class="org__button" @click="editPosition(row.position)">
                  {{ ui.editPosition }}
                </button>
                <button type="button" class="org__button" @click="askRemove(row.position)">
                  {{ ui.removePosition }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import {
  ORGANIZATION,
  ORG_UI,
  departmentLead,
  departmentMembers,
  departmentPath,
} from '@/data/organization'
import type { OrgDepartment } from '@/data/organization'
import {
  permissionPositions,
  permissionUsers,
  removePermissionPosition,
  updatePermissionPosition,
} from '@/data/permissions'
import type { PermissionPosition } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Organization-View' })

interface Props {
  kind: 'departments' | 'positions'
}

defineProps<Props>()
const ui = ORG_UI
const route = useRoute()
const router = useRouter()
const zoom = ref(1)
const draft = ref<PermissionPosition | null>(null)
const pendingRemove = ref<PermissionPosition | null>(null)
const feedback = ref('')
const canvas = useTemplateRef<HTMLDivElement>('canvas')
const nodes = computed(() =>
  ORGANIZATION.map((item) => ({
    ...item,
    department: item,
    branch: departmentPath(item)[1]?.id ?? item.id,
    total: departmentMembers(item.id).length,
    leadName: departmentLead(item),
  })),
)
const department = computed(
  () => ORGANIZATION.find((item) => item.id === route.query.department) ?? ORGANIZATION[0],
)
watch(
  [department, zoom, canvas],
  () => {
    const surface = canvas.value
    if (!surface) return
    surface.scrollTop = (surface.scrollHeight * department.value.y) / 300 - surface.clientHeight / 2
    surface.scrollLeft = (surface.scrollWidth * department.value.x) / 800 - surface.clientWidth / 2
  },
  { flush: 'post' },
)
const path = computed(() => departmentPath(department.value))
const tracePath = computed(() =>
  path.value.length > 1
    ? [
        'M',
        path.value[0].x,
        path.value[0].y,
        ...path.value.slice(1).map((item, index) => edgeTurn(path.value[index], item)),
      ].join(' ')
    : '',
)
const members = computed(() => departmentMembers(department.value.id))
const positions = computed(() =>
  permissionPositions.value.map((position) => ({
    position,
    department: ORGANIZATION.find((item) => item.id === position.departmentId) ?? ORGANIZATION[0],
    members: permissionUsers.value.filter((user) => user.positionId === position.id),
  })),
)
const edges = ORGANIZATION.flatMap((item) => {
  const parent = ORGANIZATION.find((entry) => entry.id === item.parent)
  return parent ? [{ id: item.id, d: edgePath(parent, item) }] : []
})

function edgeTurn(from: OrgDepartment, to: OrgDepartment): string {
  const middle = (from.y + to.y) / 2
  const bend = Math.sign(to.x - from.x) * 7
  if (!bend) return 'V' + to.y
  return `V${middle - 7} q0 7 ${bend} 7 H${to.x - bend} q${bend} 0 ${bend} 7 V${to.y}`
}

function edgePath(from: OrgDepartment, to: OrgDepartment): string {
  return ['M', from.x, from.y, edgeTurn(from, to)].join(' ')
}

function choose(id: string): void {
  void router.replace({ name: 'departments', query: { ...route.query, department: id } })
}

function editPosition(position?: PermissionPosition): void {
  feedback.value = ''
  pendingRemove.value = null
  draft.value = position
    ? { ...position }
    : {
        id: 'position-' + crypto.randomUUID(),
        name: '',
        departmentId: ORGANIZATION[0].id,
      }
}

function cancelEdit(): void {
  draft.value = null
  feedback.value = ''
}

function savePosition(): void {
  if (draft.value && updatePermissionPosition(draft.value)) {
    draft.value = null
    feedback.value = ui.saved
  } else feedback.value = ui.saveFailed
}

function askRemove(position: PermissionPosition): void {
  draft.value = null
  const assigned = permissionUsers.value.some((user) => user.positionId === position.id)
  pendingRemove.value = assigned ? null : position
  feedback.value = assigned ? ui.assigned : ''
}

function deletePosition(): void {
  const position = pendingRemove.value
  if (!position) return
  feedback.value = removePermissionPosition(position.id) ? ui.saved : ui.saveFailed
  pendingRemove.value = null
}
</script>

<style scoped>
.org {
  --dur-state: 0.2s;
  --dur-path: 0.86s;
  --ease-org: cubic-bezier(0.2, 0.7, 0.3, 1);
  display: grid;
  gap: 12px;
  min-width: 0;
  font-size: var(--fs-body);
}

.org__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.org__layout {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(205px, 23%) minmax(0, 1fr);
  background: var(--c-surface);
  overflow: hidden;
}
.org__canvas {
  grid-area: 1/2;
  overflow: auto;
  max-height: clamp(400px, 100dvh - 168px, 670px);
  background: radial-gradient(var(--c-line) 0.8px, transparent 1px) center/18px 18px;
}
.org__graph {
  position: relative;
  width: calc(100% * var(--zoom));
  min-width: calc(636px * var(--zoom));
  height: calc(clamp(400px, 100dvh - 168px, 670px) * var(--zoom));
  margin: auto;
}
.org__edges {
  position: absolute;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.org__edge,
.org__pulse {
  fill: none;
  stroke: var(--c-tick-soft);
  stroke-width: 1;
}
.org__edge--active {
  stroke: var(--c-accent-deep);
  /* pathLength 与虚线同在图形坐标内，宽高缩放后仍能走完最后一段。 */
  stroke-width: 2;
  stroke-dasharray: 100;
  animation: org-path var(--dur-path) var(--ease-org) both;
}
.org__pulse {
  stroke: var(--c-ink);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 0.6 110;
  animation: org-trace var(--dur-path) var(--ease-org) both;
}
.org__button,
.org__node {
  padding: 7px 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  background: var(--c-surface);
  color: var(--c-ink);
}
.org__node {
  --branch: var(--c-series-blue);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px;
  align-items: center;
  width: clamp(124px, 13cqi, 160px);
  padding: 11px 9px;
  position: absolute;
  transform: translate(-50%, -50%) scale(var(--zoom));
  text-align: left;
  box-shadow: var(--sd-panel);
  transition:
    box-shadow var(--dur-state) ease,
    border-color var(--dur-state) ease;
}
.org__node[data-branch='platform'] {
  --branch: var(--c-accent-deep);
}
.org__node[data-branch='finance'] {
  --branch: var(--c-series-violet);
}
.org__node::before {
  content: '';
  position: absolute;
  inset: 10px auto 10px 4px;
  width: 3px;
  background: var(--branch);
  border-radius: var(--r-pill);
}
.org__node strong {
  grid-column: 1/-1;
  padding-left: 4px;
}
.org__node small {
  padding-left: 4px;
  font-size: var(--fs-label);
  opacity: 0.8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.org__node span {
  font-size: var(--fs-mini);
  border-radius: var(--r-pill);
  padding: 2px 6px;
  background: color-mix(in srgb, var(--branch) 25%, var(--c-surface));
  color: var(--c-ink);
}
.org__node[data-branch='studio'] {
  --branch: var(--c-heat);
  background: var(--c-dark);
  color: var(--c-on-dark);
}
.org__node:hover,
.org__node.is-parent {
  border-color: var(--c-accent-deep);
}
.org__node[aria-pressed='true'] {
  border-color: var(--c-series-blue);
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--c-series-blue) 26%, transparent),
    var(--sd-float);
}
.org__button:disabled {
  opacity: 0.55;
}
.org__card {
  padding: 16px;
  display: grid;
  gap: 12px;
  align-content: start;
}
.org__summary {
  border-right: 1px solid var(--c-line);
  min-width: 0;
  overflow-wrap: anywhere;
}
.org__summary h2 {
  font-size: var(--fs-title);
}
.org__summary h3 {
  padding-top: 16px;
  border-top: 1px solid var(--c-line);
  font-size: var(--fs-caption);
}
.org__summary li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.org__summary li span:first-child {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--c-series-violet) 20%, var(--c-surface));
}
.org__summary ul {
  padding: 0;
  margin: 0;
}
.org__summary small {
  display: block;
  color: var(--c-ink-3);
  font-size: var(--fs-label);
}
.org__card a {
  color: var(--c-ink);
  text-decoration: underline;
}
.org__summary a {
  font-size: var(--fs-caption);
}
.org__table-wrap {
  overflow: auto;
}
.org__table {
  width: 100%;
  border-collapse: collapse;
}
.org__table :is(th, td) {
  text-align: start;
  border-bottom: 1px solid var(--c-line);
  padding: 6px;
}

@container wb (max-width: 870px) {
  .org__layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .org__canvas {
    grid-area: auto;
  }
  .org__graph {
    height: calc(320px * var(--zoom));
  }
  .org__summary {
    border-right: 0;
    border-top: 1px solid var(--c-line);
  }
}
@keyframes org-path {
  from {
    stroke-dashoffset: 100;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes org-trace {
  from {
    stroke-dashoffset: 1;
  }
  85% {
    opacity: 1;
  }
  to {
    stroke-dashoffset: -101;
    opacity: 0;
  }
}
</style>
