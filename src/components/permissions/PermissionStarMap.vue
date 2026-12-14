<template>
  <section
    class="star-map"
    :aria-label="topology ? directory.topology : ui.mapAriaLabel"
    @keydown.esc.stop.prevent="back"
  >
    <header class="star-map__toolbar">
      <button type="button" class="star-map__control" :disabled="!group && !invalid" @click="back">
        <span v-if="group" aria-hidden="true">←</span>
        {{ selected ? group?.title : group ? ui.resetOverview : rootTitle }}
      </button>
      <strong v-if="group">{{ selected?.name ?? group.title }}</strong>
      <span v-if="invalid" role="alert">{{ ui.invalid }}</span>
      <span v-else-if="!selected" class="star-map__hint muted">{{
        group ? ui.branchHint : topology ? ui.groupHint : ui.overviewHint
      }}</span>
      <div class="star-map__controls">
        <template v-if="user && tracedRole">
          <button type="button" class="star-map__control" @click="startTrace">
            {{ directory.replay }}
          </button>
          <button type="button" class="star-map__control" :disabled="finished" @click="togglePause">
            {{ paused ? directory.resume : directory.pause }}
          </button>
        </template>
        <AppSelect
          v-if="!topology"
          class="star-map__select"
          :model-value="user?.id ?? ''"
          :options="traceOptions"
          :placeholder="ui.trace"
          size="sm"
          shape="pill"
          :aria-label="ui.trace"
          @change="pickUser"
        />
      </div>
    </header>

    <div class="star-map__workspace" :class="{ 'star-map__workspace--open': selected }">
      <div class="star-map__stage" ref="stage" :style="{ minHeight: minHeight + 'px' }">
        <svg
          ref="canvas"
          class="star-map__svg"
          :viewBox="`0 0 ${width} ${height}`"
          role="group"
          :aria-label="topology ? directory.topology : ui.mapAriaLabel"
        >
          <defs>
            <radialGradient id="map-core" cx="30%" cy="22%" r="92%">
              <stop offset="0" stop-color="var(--c-surface)" />
              <stop offset="0.67" stop-color="var(--c-accent-soft)" />
              <stop offset="1" stop-color="var(--c-accent)" />
            </radialGradient>
          </defs>
          <g v-if="!selected">
            <g class="star-map__orbit" :style="place(root)" aria-hidden="true">
              <circle v-for="n in 3" :key="n" :r="n * radius * 1.7" />
            </g>
            <g
              v-for="hub in hubs"
              :key="hub.id"
              :class="{ 'is-muted': group && group.id !== hub.id }"
              :style="{ '--tint': hub.color }"
            >
              <path class="star-map__edge" :d="curve(root, hub)" pathLength="1" />
              <g
                class="star-map__move"
                :style="{
                  transform: place(hub).transform + ` scale(${hub.scale})`,
                  '--from-x': root.x - hub.x + 'px',
                  '--from-y': root.y - hub.y + 'px',
                }"
              >
                <g
                  class="star-map__hub"
                  :class="{ 'is-active': group?.id === hub.id }"
                  :style="{ '--delay': hub.delay + 'ms' }"
                  role="button"
                  tabindex="0"
                  :data-hub="hub.id"
                  :aria-label="hub.title + ' ' + ui.hub + ' ' + hub.items.length"
                  :aria-expanded="group?.id === hub.id"
                  @click="openBranch(hub.id)"
                  @keydown.enter.prevent="openBranch(hub.id)"
                  @keydown.space.prevent="openBranch(hub.id)"
                >
                  <g v-if="!group" aria-hidden="true">
                    <g v-for="(angle, i) in hub.rays" :key="i" :transform="`rotate(${angle})`">
                      <path class="star-map__ray" :d="`M0 -${radius}v-${radius * 0.55}`" />
                      <circle :cy="-radius * 1.55" r="2.4" fill="var(--tint)" />
                    </g>
                  </g>
                  <circle class="star-map__face" :r="radius" />
                  <circle class="star-map__ticks" :r="radius - 7" pathLength="60" />
                  <AppIcon v-if="radius >= 42" x="-7" y="-24" :name="hub.icon" :size="14" />
                  <text class="star-map__count" :y="radius >= 42 ? 16 : 7">
                    {{ hub.items.length }}
                  </text>
                  <text :y="radius + 21">{{ hub.title }}</text>
                </g>
              </g>
            </g>
            <g class="star-map__move" :style="place(root)">
              <g
                class="star-map__core"
                role="button"
                tabindex="0"
                :aria-label="group ? ui.resetOverview : ui.rootHint + branches[1].title"
                @click="openRoot"
                @keydown.enter.prevent="openRoot"
                @keydown.space.prevent="openRoot"
              >
                <circle :r="radius * 0.78" fill="url(#map-core)" />
                <circle class="star-map__ticks" :r="radius - 2" pathLength="60" />
                <text :y="radius + 20">{{ rootTitle }}</text>
              </g>
            </g>
          </g>

          <g v-else :style="{ ...place(origin), '--tint': activeColor }">
            <g class="star-map__origin">
              <rect
                :x="-halfOrigin"
                y="-24"
                :width="halfOrigin * 2"
                height="48"
                rx="24"
                class="star-map__face"
              />
              <circle :cx="16 - halfOrigin" r="6" fill="var(--tint)" />
              <text x="8" y="-2">{{ shortName(selected.name) }}</text>
              <text x="8" y="14" class="star-map__note">{{ group?.title }}</text>
              <text v-if="!related.length" y="51">{{ ui.noGrants }}</text>
            </g>
          </g>
          <g v-if="tracedRole">
            <path
              class="star-map__edge star-map__trail"
              :d="curve({ x: origin.x + halfOrigin, y: origin.y }, source)"
              pathLength="1"
            />
            <g :style="place(source)" class="star-map__via">
              <circle r="10" />
              <text y="30">{{ shortName(tracedRole.name) }}</text>
            </g>
          </g>
          <g v-if="group" :key="group.id + '/' + selected?.id" :style="{ '--tint': activeColor }">
            <g
              v-for="(node, index) in nodes"
              :key="node.id"
              class="star-map__item"
              :class="{ 'is-traced': index < traced }"
              :style="{ '--delay': Math.min(index, 10) * 24 + 'ms' }"
            >
              <path
                class="star-map__edge"
                :class="{ 'star-map__trail': user }"
                :d="curve(lineStart, node)"
                pathLength="1"
              />
              <g :transform="`translate(${node.x} ${node.y})`">
                <g
                  class="star-map__leaf"
                  role="button"
                  tabindex="0"
                  :data-node="node.id"
                  :aria-label="labels[node.kind] + ' ' + node.name + ' ' + node.note"
                  @click="openEntity(node.kind, node.id)"
                  @keydown.enter.prevent="openEntity(node.kind, node.id)"
                  @keydown.space.prevent="openEntity(node.kind, node.id)"
                >
                  <title>{{ node.name }}</title>
                  <rect
                    x="-14"
                    :y="-nodeHalf"
                    :width="labelWidth"
                    :height="2 * nodeHalf"
                    :rx="nodeHalf"
                  />
                  <circle r="5" />
                  <text x="14" :y="node.note ? -2 : 5">{{ shortName(node.name) }}</text>
                  <text v-if="node.note" class="star-map__note" x="14" y="14">{{ node.note }}</text>
                </g>
              </g>
            </g>
          </g>
          <circle ref="dot" class="star-map__dot" r="5" visibility="hidden" />
        </svg>
      </div>
      <aside
        v-if="selected && detail"
        :key="selected.id"
        class="star-map__detail"
        :aria-label="selected.name"
      >
        <button type="button" class="star-map__close" :aria-label="ui.closeDetail" @click="back">
          ×
        </button>
        <span class="label muted">{{ rootTitle }} / {{ group?.title }}</span>
        <h2 class="star-map__detail-title" tabindex="-1" ref="detailTitle">{{ selected.name }}</h2>
        <p>{{ detail.desc }}</p>
        <dl class="star-map__rows" aria-live="polite">
          <div v-for="entry in detail.groups" :key="entry.label">
            <dt>{{ entry.label }}</dt>
            <dd class="tnum">{{ entry.items.length }}</dd>
          </div>
        </dl>
        <p v-if="user && tracedRole" class="label muted" aria-live="polite">
          {{ tracedRole.name }} · {{ ui.traceDone }} {{ traced }} / {{ related.length }}
          {{ ui.roleMenuCount }}
        </p>
        <section v-for="entry in detail.groups" :key="entry.kind" class="star-map__group">
          <h3>{{ entry.label }}</h3>
          <p v-if="!entry.items.length" class="muted">{{ ui.empty }}</p>
          <button
            v-for="item in entry.items"
            :key="item.id"
            class="star-map__control"
            type="button"
            @click="openEntity(entry.kind, item.id)"
          >
            {{ item.name }}
          </button>
        </section>
        <div v-if="topology" class="star-map__links">
          <RouterLink v-if="pages[selected.id]" :to="pages[selected.id]">{{
            directory.openPage
          }}</RouterLink>
          <span v-else class="muted">{{ ui.noPage }}</span>
          <RouterLink :to="{ name: 'permissions', query: { kind: 'menu', id: selected.id } }">{{
            directory.star
          }}</RouterLink>
        </div>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import {
  PERMISSION_DIRECTORY_UI as directory,
  PERMISSION_MAP_UI as ui,
  PERMISSION_KIND_LABEL as labels,
  MENU_BY_ID,
  permissionUsers,
  getPermissionUser,
  getPermissionRole,
  menusOfRole,
  menusOfUser,
  rolesOfUser,
  rolesWithMenu,
  usersOfRole,
} from '@/data/permissions'
import type { PermissionNodeKind } from '@/data/permissions'
import { mapBranches, resolveMapState, MENU_PAGES as pages } from '@/data/permission-map'
import type { MapItem } from '@/data/permission-map'

defineOptions({ name: 'Permissions-PermissionStarMap' })
interface Props {
  topology?: boolean
}
const props = defineProps<Props>()
const route = useRoute()
const router = useRouter()
const branches = computed(() => mapBranches(props.topology))
const state = computed(() => resolveMapState(route.query, branches.value))
const group = computed(() => state.value.group)
const selected = computed(() => state.value.selected)
const invalid = computed(() => state.value.invalid)
const rootTitle = computed(() => (props.topology ? ui.navigation : ui.root))
const stage = useTemplateRef<HTMLDivElement>('stage')
const canvas = useTemplateRef<SVGSVGElement>('canvas')
const detailTitle = useTemplateRef<HTMLHeadingElement>('detailTitle')
const dot = useTemplateRef<SVGCircleElement>('dot')

// URL 是唯一的选择状态。所有显式退回动作都同时移除已消费的对象参数。
function openBranch(id: string) {
  const branch = group.value?.id === id ? undefined : id
  void router.push({ query: { ...route.query, kind: undefined, id: undefined, branch } })
}
function openRoot() {
  if (group.value) back()
  else openBranch(branches.value[1].id)
}
function back() {
  if (!group.value && !invalid.value) return
  void router.replace({
    query: {
      ...route.query,
      kind: undefined,
      id: undefined,
      branch: selected.value ? group.value?.id : undefined,
    },
  })
}
function openEntity(kind: PermissionNodeKind, id: string) {
  if (props.topology && kind !== 'menu') {
    void router.push({ name: 'permissions', query: { kind, id } })
  } else {
    void router.push({ query: { ...route.query, branch: undefined, kind, id } })
  }
}
function pickUser(id: string) {
  openEntity('user', id)
}
const traceOptions = computed(() =>
  permissionUsers.value.map((entry) => ({ value: entry.id, label: entry.name })),
)
const user = computed(() =>
  group.value?.kind === 'user' && selected.value ? getPermissionUser(selected.value.id) : undefined,
)
const tracedRole = computed(() => (user.value ? rolesOfUser(user.value)[0] : undefined))
interface Relation {
  kind: PermissionNodeKind
  label: string
  items: readonly MapItem[]
}
function relation(kind: PermissionNodeKind, label: string, items: readonly MapItem[]): Relation {
  return { kind, label, items }
}
const detail = computed(() => {
  const id = selected.value?.id
  if (!id) return
  if (user.value) {
    return {
      desc: user.value.title,
      groups: [
        relation('role', ui.grantedBy, rolesOfUser(user.value)),
        relation('menu', ui.effectiveMenus, menusOfUser(user.value)),
      ],
    }
  }
  if (group.value?.kind === 'role') {
    const role = getPermissionRole(id)
    if (role)
      return {
        desc: role.desc,
        groups: [
          relation('menu', labels.menu, menusOfRole(role)),
          relation('user', ui.heldByUsers, usersOfRole(id)),
        ],
      }
  }
  const menu = MENU_BY_ID.get(id)
  if (!menu) return
  const holders = permissionUsers.value.filter((account) =>
    menusOfUser(account).some((item) => item.id === id),
  )
  return {
    desc: menu.desc,
    groups: [
      relation('role', directory.menuRoles, rolesWithMenu(id)),
      relation('user', ui.heldByUsers, holders),
    ],
  }
})
const related = computed(() =>
  tracedRole.value ? menusOfRole(tracedRole.value) : (detail.value?.groups[0].items ?? []),
)

// 直接按画布的 CSS 像素布局。给每个条目预留独立行，授权密集时画布随之增高。
interface Point {
  x: number
  y: number
}
const width = ref(900)
const height = ref(500)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.max(1, entry.contentRect.width)
    height.value = Math.max(1, entry.contentRect.height)
  })
  if (stage.value) observer.observe(stage.value)
})
const compact = computed(() => width.value < 560)
const rows = computed(() => (selected.value ? related.value : (group.value?.items ?? [])))
const showNote = computed(() => !selected.value && group.value?.kind === 'role')
const spacing = computed(() =>
  showNote.value ? 54 : rows.value.length > 11 ? (compact.value ? 36 : 28) : 43,
)
const minHeight = computed(() => Math.max(420, rows.value.length * spacing.value + 48))
const radius = computed(() =>
  compact.value ? 31 : Math.min(51, width.value * 0.057, height.value * 0.1),
)
const nodeHalf = computed(() => spacing.value / 2 - 3)
const labelWidth = computed(() => (compact.value ? 126 : showNote.value ? 190 : 155))
const root = computed(() => ({
  x: width.value * (group.value ? (compact.value ? 0.17 : 0.1) : 0.5),
  y: height.value * (group.value ? (compact.value ? 0.16 : 0.5) : 0.55),
}))
const halfOrigin = computed(() => (compact.value ? 62 : 84))
const origin = computed(() => ({
  x: Math.max(halfOrigin.value + 9, width.value * (tracedRole.value ? 0.14 : 0.27)),
  y: height.value * 0.5,
}))
function place(p: Point) {
  return { transform: `translate(${p.x}px,${p.y}px)` }
}
function shortName(name: string) {
  const n = compact.value ? 5 : 9
  return name.length > n ? name.slice(0, n) + '…' : name
}
function curve(a: Point, b: Point) {
  const mid = (a.x + b.x) / 2
  return `M${a.x} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`
}

const hubs = computed(() => {
  const focus = branches.value.findIndex((b) => b.id === group.value?.id)
  const w = width.value,
    h = height.value
  const icons = props.topology
    ? (['briefcase', 'gear', 'network'] as const)
    : (['people', 'code-branch', 'network'] as const)
  const colors = ['var(--c-series-blue)', 'var(--c-series-violet)', 'var(--c-series-green)']
  return branches.value.map((item, i) => {
    const active = focus === i
    const overview = focus < 0
    const x = overview
      ? w * (i === 1 ? 0.5 : i === 0 ? 0.21 : 0.79)
      : active
        ? w * (compact.value ? 0.21 : 0.31)
        : w * 0.19
    const y = overview
      ? h * (i === 1 ? 0.24 : 0.7)
      : active
        ? h * 0.5
        : h * ((i - focus + 3) % 3 === 1 ? 0.19 : 0.79)
    const spread = compact.value ? 66 : 94
    const rays = item.items.map(
      (_, j) => (i - 1) * 105 + spread * ((j + 0.5) / item.items.length - 0.5),
    )
    const scale = overview ? 1 : active ? 1.16 : 0.78
    return { ...item, x, y, icon: icons[i], scale, color: colors[i], rays, delay: i * 70 }
  })
})
const activeHub = computed(() => hubs.value.find((item) => item.id === group.value?.id))
const activeColor = computed(() => activeHub.value?.color)
const source = computed(() => {
  if (!selected.value) return activeHub.value ?? root.value
  if (tracedRole.value)
    return {
      x: width.value * (compact.value ? 0.41 : 0.42),
      y: height.value * (compact.value ? 0.27 : 0.5),
    }
  return origin.value
})
const lineStart = computed(() => ({
  x:
    source.value.x +
    (tracedRole.value
      ? 10
      : selected.value
        ? halfOrigin.value
        : radius.value * (activeHub.value?.scale ?? 1)),
  y: source.value.y,
}))
const nodes = computed(() => {
  const list = rows.value
  const gap = Math.min(spacing.value + 10, (height.value - 36) / Math.max(list.length, 1))
  const kind = selected.value
    ? tracedRole.value
      ? 'menu'
      : detail.value?.groups[0].kind
    : group.value?.kind
  if (!kind) return []
  return list.map((item, index) => {
    const dy = (index - (list.length - 1) / 2) * gap
    const x = Math.min(
      width.value - labelWidth.value + 10,
      width.value * (selected.value ? 0.7 : 0.61) - Math.abs(dy) * 0.16,
    )
    const role = showNote.value ? getPermissionRole(item.id) : undefined
    const note = role
      ? `${usersOfRole(role.id).length} ${directory.members} · ${role.menuIds.length} ${ui.roleMenuCount}`
      : ''
    return { ...item, kind, x, y: height.value / 2 + dy, note }
  })
})

// 用户经持有的第一个角色追溯。暂停保留当前路径和经过时间，改选、退出或卸载取消整条轨迹。
const paused = ref(false)
const finished = ref(false)
const traced = ref(0)
let frame = 0
function stopTrace() {
  resumeTrace = undefined
  cancelAnimationFrame(frame)
  if (dot.value) dot.value.setAttribute('visibility', 'hidden')
  paused.value = false
  finished.value = false
  traced.value = 0
}
function startTrace() {
  stopTrace()
  if (!tracedRole.value || !canvas.value || !dot.value) return
  const paths = Array.from(canvas.value.querySelectorAll<SVGPathElement>('.star-map__trail'))
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !paths.length) {
    traced.value = related.value.length
    finished.value = true
    return
  }
  let segment = 0,
    elapsed = 0,
    last = 0
  const point = dot.value
  function step(time: number) {
    const path = paths[segment]
    if (!path) {
      finished.value = true
      point.setAttribute('visibility', 'hidden')
      return
    }
    if (last) elapsed += time - last
    last = time
    const length = path.getTotalLength()
    const progress = Math.min(1, elapsed / Math.max(235, length * 1.25))
    const p = path.getPointAtLength(length * progress)
    point.setAttribute('transform', `translate(${p.x} ${p.y})`)
    point.setAttribute('visibility', 'visible')
    if (progress === 1) {
      traced.value = segment++
      elapsed = 0
    }
    if (!paused.value) frame = requestAnimationFrame(step)
  }
  function resume() {
    last = 0
    frame = requestAnimationFrame(step)
  }
  resumeTrace = resume
  resume()
}
let resumeTrace: (() => void) | undefined
function togglePause() {
  const value = !paused.value
  paused.value = value
  if (value) cancelAnimationFrame(frame)
  else if (resumeTrace) resumeTrace()
}
watch(
  () => [group.value?.id, selected.value?.id] as const,
  async ([branch, id], prev) => {
    stopTrace()
    await nextTick()
    if (id !== selected.value?.id || branch !== group.value?.id) return
    if (id) {
      detailTitle.value?.focus()
      startTrace()
    } else if (prev) {
      const attr = branch ? 'node' : 'hub'
      const target = branch && branch === prev[0] ? prev[1] : branch ? nodes.value[0]?.id : prev[0]
      const list = canvas.value?.querySelectorAll<SVGGElement>('[data-' + attr + ']')
      const el = Array.from(list ?? []).find((node) => node.dataset[attr] === target)
      el?.focus()
    }
  },
  { immediate: true, flush: 'post' },
)
onScopeDispose(() => {
  observer?.disconnect()
  stopTrace()
})
</script>

<style scoped>
.star-map {
  --dur-focus: 0.38s;
  --dur-open: 0.52s;
  --ease: cubic-bezier(0.18, 0.76, 0.22, 1);
  --tint: var(--c-series-violet);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--c-line);
  border-radius: var(--r-panel);
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
  min-width: 0;
}
.star-map__toolbar,
.star-map__controls,
.star-map__links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.star-map__toolbar {
  padding: 12px 16px;
  font-size: var(--fs-caption);
  border-bottom: 1px solid var(--c-line);
}
.star-map__controls {
  margin-inline-start: auto;
}
.star-map__control,
.star-map__close {
  border-radius: var(--r-pill);
  padding: 6px 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: var(--fs-caption);
}
.star-map__control:disabled {
  cursor: default;
}
.star-map__control:enabled:hover,
.star-map__close:hover,
.star-map__controls .star-map__select:hover:not(:disabled) {
  background: color-mix(in srgb, var(--c-accent) 18%, var(--c-surface));
}
.star-map__workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 0;
  transition: grid-template-columns var(--dur-focus) var(--ease);
}
.star-map__workspace--open {
  grid-template-columns: minmax(0, 1fr) min(32%, 315px);
}
.star-map__stage {
  position: relative;
  overflow: hidden;
  min-width: 0;
  height: clamp(460px, calc(100dvh - 222px), 780px);
  background:
    radial-gradient(var(--c-line) 0.8px, transparent 1px) center/18px 18px,
    radial-gradient(
      ellipse at center,
      color-mix(in srgb, var(--tint) 10%, transparent),
      transparent 70%
    );
}
.star-map__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.star-map__svg text {
  fill: var(--c-ink);
  font-size: var(--fs-body);
  font-weight: 550;
  text-anchor: middle;
  user-select: none;
}
.star-map__svg [role='button'] {
  cursor: pointer;
  outline: none;
}
.star-map__orbit {
  fill: none;
  stroke: var(--c-line);
  stroke-dasharray: 2 6;
}
.star-map__move {
  color: var(--tint);
  transition: transform var(--dur-focus) var(--ease);
}
.star-map__core,
.star-map__hub,
.star-map__origin,
.star-map__leaf {
  animation: star-pop var(--dur-open) var(--ease) var(--delay, 0ms) both;
}
.star-map__face,
.star-map__leaf circle,
.star-map__via circle {
  fill: var(--c-surface);
  stroke: var(--tint);
}
.star-map__hub {
  animation-name: hub-arrive;
}
.star-map__hub .star-map__face {
  fill: color-mix(in srgb, var(--tint) 5%, var(--c-surface));
}
.star-map__face {
  filter: drop-shadow(0 3px 8px color-mix(in srgb, var(--tint) 25%, transparent));
}
.star-map__ticks {
  fill: none;
  stroke: var(--tint);
  stroke-width: 7;
  opacity: 0.65;
  stroke-dasharray: 0.32 0.68;
}
.star-map__svg .star-map__count {
  font-size: var(--fs-metric);
  font-weight: 600;
}
.star-map__hub.is-active .star-map__face,
.star-map__origin .star-map__face {
  stroke-width: 2;
}
.star-map__svg [role='button']:is(:hover, :focus-visible) > circle:first-of-type {
  stroke: var(--c-ink);
  stroke-width: 2;
}
.star-map__edge,
.star-map__ray {
  fill: none;
  stroke: var(--tint);
  opacity: 0.44;
  pointer-events: none;
}
.star-map__edge {
  transition: d var(--dur-focus) var(--ease);
  stroke-dasharray: 1;
  animation: grow-link var(--dur-open) var(--ease) var(--delay, 0ms) both;
}
.star-map__item .star-map__edge {
  transition: none;
}
.star-map__item:is(:hover, :focus-within, .is-traced) .star-map__edge {
  stroke-width: 2;
  opacity: 1;
}
.star-map__leaf rect {
  fill: var(--c-surface);
  fill-opacity: 0.65;
  stroke: transparent;
}
.star-map__leaf:is(:hover, :focus-visible) rect {
  fill-opacity: 1;
  stroke: var(--tint);
}
.star-map__leaf text {
  text-anchor: start;
}
.star-map__svg .star-map__note {
  font-size: var(--fs-label);
  fill: var(--c-ink-3);
}
.is-muted {
  opacity: 0.38;
}
.star-map__dot,
.is-traced .star-map__leaf circle {
  fill: var(--c-accent-deep);
  stroke: var(--c-ink);
  pointer-events: none;
}
.star-map__detail {
  min-width: 0;
  overflow: auto;
  max-height: clamp(460px, calc(100dvh - 222px), 780px);
  padding: 18px;
  border-left: 1px solid var(--c-line);
  overflow-wrap: anywhere;
  animation: rise-in var(--dur-focus) var(--ease) 0.12s backwards;
}
.star-map__detail-title {
  font-size: var(--fs-metric);
  margin: 12px 0 6px;
  outline: none;
}
.star-map__close {
  float: right;
}
.star-map__rows {
  display: flex;
  gap: 8px;
}
.star-map__rows div {
  flex: 1;
  padding: 12px;
  background: var(--c-canvas);
  border-radius: var(--r-card);
}
.star-map__rows div:first-child {
  background: color-mix(in srgb, var(--c-accent) 18%, var(--c-surface));
}
.star-map__rows dd {
  font-size: var(--fs-metric);
  margin: 0;
}
.star-map__group,
.star-map__links {
  margin-top: 18px;
}
.star-map__group h3 {
  font-size: var(--fs-body);
  margin-bottom: 6px;
}
.star-map__group button {
  margin: 3px 4px 3px 0;
}
.star-map__links a {
  color: var(--c-ink);
}
@keyframes hub-arrive {
  from {
    opacity: 0;
    transform: translate(var(--from-x), var(--from-y)) scale(0.4);
  }
  75% {
    transform: scale(1.04);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes star-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  65% {
    opacity: 1;
    transform: scale(1.045);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes grow-link {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@container wb (max-width: 800px) {
  .star-map__workspace,
  .star-map__workspace--open {
    grid-template-columns: minmax(0, 1fr);
  }
  .star-map__detail {
    grid-row: 1;
    border: 0;
    border-bottom: 1px solid var(--c-line);
    max-height: 360px;
  }
  .star-map__stage {
    height: 460px;
  }
}
@container wb (max-width: 560px) {
  .is-muted,
  .star-map__hint {
    display: none;
  }
  .star-map__svg .star-map__count {
    font-size: var(--fs-title);
  }
}
</style>
