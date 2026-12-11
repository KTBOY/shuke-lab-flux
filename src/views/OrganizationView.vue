<template>
  <WorkbenchShell>
    <section class="org">
      <header>
        <h1 class="org__title">{{ title }}</h1>
        <p>{{ kind === 'departments' ? ui.description : ui.positionsDescription }}</p>
      </header>
      <template v-if="kind === 'departments'">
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
        <div class="org__layout">
          <div class="org__canvas panel">
            <div
              class="org__graph"
              :style="{ width: zoom * 100 + '%' }"
              role="group"
              :aria-label="ui.graph"
            >
              <svg
                class="org__edges"
                viewBox="0 0 800 300"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path v-for="edge in edges" :key="edge.id" :d="edge.d" class="org__edge" />
                <path v-if="tracePath" :d="tracePath" class="org__edge org__edge--active" />
                <path
                  v-if="tracePath"
                  :key="department.id"
                  :d="tracePath"
                  pathLength="100"
                  class="org__pulse"
                />
              </svg>
              <button
                v-for="item in ORGANIZATION"
                :key="item.id"
                class="org__node"
                type="button"
                :style="{ left: item.x / 8 + '%', top: item.y / 3 + '%' }"
                :aria-pressed="item.id === department.id"
                @click="choose(item.id)"
              >
                {{ item.name }}
              </button>
            </div>
          </div>
          <section class="panel org__card" aria-live="polite">
            <h2>{{ department.name }}</h2>
            <p>{{ path.map((item) => item.name).join(' › ') }}</p>
            <p>{{ ui.lead }} · {{ departmentLead(department) }}</p>
            <h3>{{ ui.members }}</h3>
            <ul v-if="members.length">
              <li v-for="user in members" :key="user.id">{{ user.name }} · {{ user.title }}</li>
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
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { ADMIN_PAGES } from '@/data/console-settings'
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

const props = defineProps<Props>()
const ui = ORG_UI
const route = useRoute()
const router = useRouter()
const zoom = ref(1)
const draft = ref<PermissionPosition | null>(null)
const pendingRemove = ref<PermissionPosition | null>(null)
const feedback = ref('')
const title = computed(() => ADMIN_PAGES.find((page) => page.routeName === props.kind)?.label ?? '')
const department = computed(
  () => ORGANIZATION.find((item) => item.id === route.query.department) ?? ORGANIZATION[0],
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
  return ['V', middle, 'H', to.x, 'V', to.y].join(' ')
}

function edgePath(from: OrgDepartment, to: OrgDepartment): string {
  return ['M', from.x, from.y, edgeTurn(from, to)].join(' ')
}

function choose(id: string): void {
  void router.replace({ name: 'departments', query: { department: id } })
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
  --dur-path: 0.72s;
  --ease-org: cubic-bezier(0.2, 0.7, 0.3, 1);
  display: grid;
  gap: 12px;
  min-width: 0;
  font-size: var(--fs-body);
}
.org__title {
  font-size: var(--fs-kpi);
  font-weight: 550;
}
.org__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.org__layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(170px, 1fr);
  gap: 10px;
  align-items: start;
}
.org__canvas {
  overflow: auto;
  padding: 4px;
}
.org__graph {
  position: relative;
  min-width: 540px;
  height: 300px;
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
  vector-effect: non-scaling-stroke;
}
.org__edge--active {
  stroke: var(--c-accent-deep);
  stroke-width: 3;
}
.org__pulse {
  stroke: var(--c-ink);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 1 110;
  animation: org-trace var(--dur-path) var(--ease-org) forwards;
}
.org__button,
.org__node {
  padding: 6px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink);
}
.org__node {
  position: absolute;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  box-shadow: var(--sd-float);
}
.org__node[aria-pressed='true'] {
  background: var(--c-dark);
  color: var(--c-on-dark);
}
.org__button:disabled {
  opacity: 0.55;
}
.org__card {
  padding: 12px;
  display: grid;
  gap: 8px;
}
.org__card li {
  padding-bottom: 4px;
}
.org__card a {
  color: var(--c-ink);
  text-decoration: underline;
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

@container wb (max-width: 770px) {
  .org__layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@keyframes org-trace {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: -101;
  }
}
</style>
