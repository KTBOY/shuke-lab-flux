<!--
 * @Author: zlc
 * @Description: 权限星图 —— 用户/角色/菜单三个带刻度环的主节点，角色环绕角色主节点、菜单作外层叶子；
 * 点角色展开分支（连线生长 + 叶子弹簧入场），点用户触发光点沿「用户→角色→菜单」逐段追溯，右侧详情面板同步滑出
-->
<template>
  <div
    class="star-map"
    :class="{ 'star-map--focused': selected, 'star-map--branched': activeRoleId }"
  >
    <header class="star-map__toolbar">
      <div class="star-map__actions">
        <details
          ref="userPicker"
          class="star-map__picker"
          @keydown.esc.stop.prevent="closeUserPicker(true)"
          @focusout="onPickerFocusOut"
        >
          <summary ref="userSummary" class="star-map__control">
            <AppIcon name="user" :size="15" />
            <span>{{ selectedUser?.name ?? PERMISSION_MAP_UI.usersTitle }}</span>
            <span v-if="!selectedUser" class="star-map__count tnum">{{
              PERMISSION_STATS.userCount
            }}</span>
            <AppIcon name="chevron-down" :size="12" />
          </summary>
          <div class="star-map__picker-menu">
            <p class="star-map__picker-hint">{{ PERMISSION_MAP_UI.usersHint }}</p>
            <ul class="star-map__users">
              <li v-for="user in permissionUsers" :key="user.id">
                <button
                  type="button"
                  class="star-map__user"
                  :aria-pressed="selectedUser?.id === user.id"
                  @click="pickUser(user)"
                >
                  <span class="star-map__avatar" aria-hidden="true">{{
                    user.name.slice(0, 1)
                  }}</span>
                  <span class="star-map__user-meta">
                    <strong>{{ user.name }}</strong>
                    <span>{{
                      rolesOfUser(user)
                        .map((role) => role.name)
                        .join(' · ')
                    }}</span>
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </details>
        <template v-if="selectedUser">
          <button type="button" class="star-map__control" @click="replayTrace">
            {{ PERMISSION_DIRECTORY_UI.replay }}
          </button>
          <button type="button" class="star-map__control" @click="toggleTrace">
            {{ tracePaused ? PERMISSION_DIRECTORY_UI.resume : PERMISSION_DIRECTORY_UI.pause }}
          </button>
        </template>
      </div>
      <button
        v-if="selected"
        type="button"
        class="star-map__control star-map__reset"
        @click="resetOverview(true)"
      >
        {{ PERMISSION_MAP_UI.resetOverview }}
      </button>
      <p v-else class="star-map__hint">{{ PERMISSION_MAP_UI.overviewHint }}</p>
    </header>

    <div class="star-map__workspace">
      <div class="star-map__stage">
        <svg
          class="star-map__svg"
          ref="mapCanvas"
          viewBox="0 0 980 700"
          role="group"
          :aria-label="PERMISSION_MAP_UI.mapAriaLabel"
        >
          <defs>
            <radialGradient id="flux-star-halo">
              <stop class="star-map__glow-stop" offset="0%" />
              <stop class="star-map__glow-stop" offset="100%" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="flux-star-center" cx="35%" cy="24%" r="78%">
              <stop class="star-map__core-light" offset="0%" />
              <stop class="star-map__core-shade" offset="100%" />
            </radialGradient>
          </defs>
          <g class="star-map__orbits" aria-hidden="true">
            <ellipse cx="470" cy="350" rx="95" ry="101" />
            <ellipse cx="470" cy="350" rx="172" ry="198" />
            <ellipse cx="470" cy="350" rx="250" ry="251" />
            <ellipse cx="470" cy="350" rx="302" ry="294" />
          </g>
          <path
            ref="userTrail"
            class="star-map__edge"
            :class="{ 'is-hot': tracedRoleId }"
            d="M104 350 Q290 326 470 350"
          />
          <path class="star-map__edge" d="M470 350 Q675 374 876 350" />
          <!-- 主节点 → 角色连线（追溯时点亮） -->
          <path
            v-for="node in roleNodes"
            :key="`edge-${node.role.id}`"
            :ref="registerPath(`role-edge-${node.role.id}`)"
            class="star-map__edge star-map__edge--role"
            :class="{ 'is-hot': activeRoleId === node.role.id }"
            :d="node.edgeD"
          />

          <!-- 角色 → 菜单叶子连线：dash 生长，展开时从角色处长出 -->
          <path
            v-for="leaf in leafNodes"
            :key="`leaf-edge-${leaf.role.id}-${leaf.menu.id}`"
            :ref="registerPath(`leaf-edge-${leaf.role.id}-${leaf.menu.id}`)"
            class="star-map__leaf-edge"
            :class="{
              'is-open': activeRoleId === leaf.role.id,
              'is-hot': tracedLeafIds.has(`${leaf.role.id}-${leaf.menu.id}`),
            }"
            :d="leaf.edgeD"
            :style="{ '--leaf-delay': leaf.index * 18 + 'ms' }"
            pathLength="1"
          />

          <!-- 三个主节点：刻度环 + 计数 -->
          <g
            v-for="(hub, hubIndex) in hubs"
            :key="hub.key"
            :transform="`translate(${hub.pos.x} ${hub.pos.y})`"
          >
            <g
              class="star-map__pop"
              :style="{ animationDelay: `${0.05 + hubIndex * 0.09}s` }"
              role="button"
              tabindex="0"
              :aria-label="`${hub.name}主节点，共 ${hub.count} 项`"
              :aria-pressed="selected?.kind === 'hub' && selected.id === hub.key"
              @click="selectHub(hub.key, $event)"
              @keydown.enter.prevent="selectHub(hub.key, $event)"
              @keydown.space.prevent="selectHub(hub.key, $event)"
            >
              <circle
                class="star-map__hub-glow"
                r="82"
                fill="url(#flux-star-halo)"
                aria-hidden="true"
              />
              <line
                v-for="(tick, tickIndex) in ticks"
                :key="tickIndex"
                class="star-map__tick"
                :class="{ 'is-major': tick.major }"
                :x1="tick.x1"
                :y1="tick.y1"
                :x2="tick.x2"
                :y2="tick.y2"
              />
              <circle
                class="star-map__hub-face"
                :class="{
                  'star-map__hub-face--primary': hub.primary,
                  'is-selected': selected?.kind === 'hub' && selected.id === hub.key,
                }"
                :r="hub.primary ? 50 : 44"
              />
              <text class="star-map__hub-count" y="-3">
                {{ hub.count }}
              </text>
              <text class="star-map__hub-name" y="19">
                {{ hub.name }}
              </text>
            </g>
          </g>

          <!-- 角色节点：环绕角色主节点排布 -->
          <g
            v-for="(node, nodeIndex) in roleNodes"
            :key="node.role.id"
            :transform="`translate(${node.pos.x} ${node.pos.y})`"
          >
            <g
              class="star-map__pop"
              :style="{ animationDelay: `${0.3 + nodeIndex * 0.07}s` }"
              role="button"
              tabindex="0"
              :aria-label="`角色 ${node.role.name}，${node.role.menuIds.length} 个菜单，点击展开或收起`"
              :aria-expanded="activeRoleId === node.role.id"
              @click="selectRole(node.role, $event)"
              @keydown.enter.prevent="selectRole(node.role, $event)"
              @keydown.space.prevent="selectRole(node.role, $event)"
            >
              <circle
                class="star-map__role-halo"
                :class="{ 'is-on': activeRoleId === node.role.id }"
                r="37"
              />
              <circle
                class="star-map__role-face"
                :class="{
                  'is-open': activeRoleId === node.role.id,
                  'is-selected': activeRoleId === node.role.id,
                }"
                r="30"
              />
              <text class="star-map__role-count">{{ node.role.menuIds.length }}</text>
              <text class="star-map__role-unit" y="14">{{ PERMISSION_MAP_UI.roleMenuCount }}</text>
              <text class="star-map__role-name" y="50">{{ node.role.name }}</text>
            </g>
          </g>

          <!-- 菜单叶子：常驻挂载，靠类开关弹簧显隐，避免挂撤造成跳变 -->
          <g
            v-for="leaf in leafNodes"
            :key="`leaf-${leaf.role.id}-${leaf.menu.id}`"
            :transform="`translate(${leaf.pos.x} ${leaf.pos.y})`"
          >
            <g
              class="star-map__leaf"
              :class="{
                'is-open': activeRoleId === leaf.role.id,
                'is-traced': tracedLeafIds.has(`${leaf.role.id}-${leaf.menu.id}`),
                'is-selected': selected?.kind === 'menu' && selected.id === leaf.menu.id,
              }"
              :style="{
                '--leaf-delay': 45 + leaf.index * 18 + 'ms',
                '--leaf-x': leaf.offsetX + 'px',
                '--leaf-y': leaf.offsetY + 'px',
              }"
              role="button"
              :tabindex="activeRoleId === leaf.role.id ? 0 : -1"
              :aria-hidden="activeRoleId !== leaf.role.id"
              :aria-label="`菜单 ${leaf.menu.name}，经角色 ${leaf.roleName} 授权`"
              :aria-pressed="selected?.kind === 'menu' && selected.id === leaf.menu.id"
              @click="selectMenu(leaf.menu, leaf.role.id)"
              @keydown.enter.prevent="selectMenu(leaf.menu, leaf.role.id)"
              @keydown.space.prevent="selectMenu(leaf.menu, leaf.role.id)"
            >
              <title>{{ leaf.menu.name }}</title>
              <circle class="star-map__leaf-face" r="11" />
              <circle class="star-map__leaf-core" r="2.5" />
              <text class="star-map__leaf-name" y="28">{{ leaf.menu.name }}</text>
            </g>
          </g>

          <!-- 追溯光点：位置由 rAF 沿真实 path 逐段写入 -->
          <g
            v-if="dotPos"
            class="star-map__dot"
            :class="{ 'is-on': dotVisible }"
            :transform="`translate(${dotPos.x} ${dotPos.y})`"
            aria-hidden="true"
          >
            <circle class="star-map__dot-halo" r="11" />
            <circle class="star-map__dot-core" r="5.5" />
          </g>
        </svg>
      </div>

      <aside
        class="star-map__detail"
        :aria-label="selected ? detail?.title : undefined"
        :aria-hidden="!selected"
        :inert="!selected"
      >
        <div v-if="detail" class="star-map__detail-inner">
          <button
            type="button"
            class="star-map__close"
            :aria-label="PERMISSION_MAP_UI.closeDetail"
            @click="resetOverview(true)"
          >
            <span aria-hidden="true">×</span>
          </button>
          <p class="star-map__crumbs">
            <template v-for="(crumb, crumbIndex) in detail.breadcrumb" :key="crumbIndex">
              <span v-if="crumbIndex > 0" class="star-map__crumb-sep" aria-hidden="true">›</span>
              <span :class="{ 'is-current': crumbIndex === detail.breadcrumb.length - 1 }">{{
                crumb
              }}</span>
            </template>
          </p>

          <div class="star-map__detail-head">
            <span class="star-map__kind">{{ detail.kindLabel }}</span>
            <h2 ref="detailTitle" class="star-map__detail-title" tabindex="-1" aria-live="polite">
              {{ detail.title }}
            </h2>
          </div>
          <p class="star-map__detail-desc">{{ detail.desc }}</p>

          <dl class="star-map__rows">
            <div v-for="row in detail.rows" :key="row.label" class="star-map__row">
              <dt>{{ row.label }}</dt>
              <dd class="tnum">{{ row.value }}</dd>
            </div>
          </dl>

          <div v-for="group in detail.groups" :key="group.label" class="star-map__group">
            <h3 class="star-map__group-label">{{ group.label }}</h3>
            <div class="star-map__chips">
              <button
                v-for="chip in group.chips"
                :key="chip.key"
                type="button"
                class="star-map__chip"
                @click="onChipClick(chip)"
              >
                {{ chip.label }}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <ul class="star-map__legend">
      <li>
        <span class="star-map__swatch star-map__swatch--hub"></span
        >{{ PERMISSION_MAP_UI.legendHub }}
      </li>
      <li>
        <span class="star-map__swatch star-map__swatch--role"></span
        >{{ PERMISSION_MAP_UI.legendRole }}
      </li>
      <li>
        <span class="star-map__swatch star-map__swatch--menu"></span
        >{{ PERMISSION_MAP_UI.legendMenu }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import {
  MENU_BY_ID,
  PERMISSION_KIND_LABEL,
  PERMISSION_DIRECTORY_UI,
  PERMISSION_MAP_UI,
  PERMISSION_MENUS,
  permissionRoles,
  PERMISSION_STATS,
  permissionUsers,
  getPermissionRole,
  getPermissionUser,
  menusOfRole,
  menusOfUser,
  rolesOfUser,
  rolesWithMenu,
  usersOfRole,
} from '@/data/permissions'
import type {
  PermissionMenu,
  PermissionNodeKind,
  PermissionRole,
  PermissionUser,
} from '@/data/permissions'

defineOptions({ name: 'Permissions-PermissionStarMap' })

interface Props {
  focusKind?: PermissionNodeKind
  focusId?: string
}

const props = defineProps<Props>()
const emit = defineEmits<{ reset: [] }>()

/* ---------------- 几何（SVG 坐标系 980×700，全部布局现算，不写死节点位置表） ---------------- */
interface Point {
  x: number
  y: number
}

interface Tick {
  x1: number
  y1: number
  x2: number
  y2: number
  major: boolean
}

interface HubNode {
  key: string
  name: string
  count: number
  pos: Point
  primary?: boolean
}

interface RoleNode {
  role: PermissionRole
  pos: Point
  edgeD: string
}

interface LeafNode {
  menu: PermissionMenu
  role: PermissionRole
  roleId: string
  roleName: string
  pos: Point
  offsetX: number
  offsetY: number
  edgeD: string
  /** 同角色内的序号，叶子入场错峰用 */
  index: number
}

const CENTER: Point = { x: 470, y: 350 }
const ROLE_ORBIT = { rx: 172, ry: 198 }
/** 角色在椭圆轨道上的角度（度）：菜单多的角色朝向菜单主节点一侧，叶子扇形才有地方展开 */
const ROLE_ANGLE: Record<string, number> = {
  super: 30,
  system: -30,
  ops: 90,
  editor: -90,
  finance: 150,
  guest: 210,
}
const LEAF_RING_SIZE = 8
const LEAF_RING_RADIUS = 102
const LEAF_RING_GAP = 48

const hubs = computed<HubNode[]>(() => [
  {
    key: 'users',
    name: PERMISSION_KIND_LABEL.user,
    count: PERMISSION_STATS.userCount,
    pos: { x: 104, y: 350 },
  },
  {
    key: 'roles',
    name: PERMISSION_KIND_LABEL.role,
    count: PERMISSION_STATS.roleCount,
    pos: CENTER,
    primary: true,
  },
  {
    key: 'menus',
    name: PERMISSION_KIND_LABEL.menu,
    count: PERMISSION_STATS.menuCount,
    pos: { x: 876, y: 350 },
  },
])

/** 刻度环：60 根刻度（每 6° 一根），每 30° 一根长刻度，绕主节点圆周排布 */
const ticks: Tick[] = Array.from({ length: 60 }, (_, i) => {
  const rad = (i * 6 * Math.PI) / 180
  const major = i % 5 === 0
  const inner = major ? 52 : 55
  const outer = 60
  return {
    x1: Math.cos(rad) * inner,
    y1: Math.sin(rad) * inner,
    x2: Math.cos(rad) * outer,
    y2: Math.sin(rad) * outer,
    major,
  }
})

/** 二次贝塞尔连线：中点沿法线偏移 bend，线条带一点弧度而非直尺连线 */
function quadPath(a: Point, b: Point, bend: number): string {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const cx = mx + (-dy / len) * bend
  const cy = my + (dx / len) * bend
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`
}

function orbitPoint(angleDeg: number): Point {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: CENTER.x + Math.cos(rad) * ROLE_ORBIT.rx,
    y: CENTER.y + Math.sin(rad) * ROLE_ORBIT.ry,
  }
}

const roleAngles = computed(() => {
  const roles = permissionRoles.value
  const original = roles.length <= 6 && roles.every((role) => ROLE_ANGLE[role.id] !== undefined)
  return new Map(
    roles.map((role, index) => [
      role.id,
      original ? ROLE_ANGLE[role.id] : -30 + (index * 360) / roles.length,
    ]),
  )
})

const roleNodes = computed<RoleNode[]>(() =>
  permissionRoles.value.map((role) => {
    const pos = orbitPoint(roleAngles.value.get(role.id) ?? 0)
    return { role, pos, edgeD: quadPath(CENTER, pos, 14) }
  }),
)

const rolePosById = computed(() => {
  const map = new Map<string, Point>()
  roleNodes.value.forEach((node) => map.set(node.role.id, node.pos))
  return map
})

/**
 * 叶子布局：以角色的朝向角为中轴扇形展开；超过一环（8 个）就再起一环，
 * 超级管理员的 16 个菜单分两环才不会互相压住。
 */
const leafNodes = computed<LeafNode[]>(() => {
  const leaves: LeafNode[] = []
  permissionRoles.value.forEach((role) => {
    const rolePos = rolePosById.value.get(role.id)
    if (!rolePos) return
    const outward = roleAngles.value.get(role.id) ?? 0
    const menus = menusOfRole(role)
    menus.forEach((menu, index) => {
      const ring = Math.floor(index / LEAF_RING_SIZE)
      const inRing = index % LEAF_RING_SIZE
      const ringSize = Math.min(LEAF_RING_SIZE, menus.length - ring * LEAF_RING_SIZE)
      const spread = Math.min(150, Math.max(44, ringSize * 20))
      const step = ringSize > 1 ? spread / (ringSize - 1) : 0
      const stagger = ring % 2 === 1 ? step / 2 : 0
      const angle = outward - spread / 2 + step * inRing + stagger
      const rad = (angle * Math.PI) / 180
      const radius = LEAF_RING_RADIUS + ring * LEAF_RING_GAP
      const pos = {
        x: rolePos.x + Math.cos(rad) * radius,
        y: rolePos.y + Math.sin(rad) * radius,
      }
      leaves.push({
        menu,
        role,
        roleId: role.id,
        roleName: role.name,
        pos,
        offsetX: rolePos.x - pos.x,
        offsetY: rolePos.y - pos.y,
        edgeD: quadPath(rolePos, pos, 6),
        index,
      })
    })
  })
  return leaves
})

/* ---------------- 选中与展开 ---------------- */
interface Selection {
  kind: 'hub' | 'user' | 'role' | 'menu'
  id: string
}

const selected = ref<Selection | null>(null)
const activeRoleId = ref<string | null>(null)
const selectedUser = computed(() => {
  const node = selected.value
  return node?.kind === 'user' ? getPermissionUser(node.id) : undefined
})

const userPicker = useTemplateRef<HTMLDetailsElement>('userPicker')
const userSummary = useTemplateRef<HTMLElement>('userSummary')
const mapCanvas = useTemplateRef<SVGSVGElement>('mapCanvas')
const detailTitle = useTemplateRef<HTMLHeadingElement>('detailTitle')
let selectionTrigger: Element | null = null

function closeUserPicker(restoreFocus = false): void {
  if (!userPicker.value?.open) return
  userPicker.value.open = false
  if (restoreFocus) userSummary.value?.focus()
}

function onPickerFocusOut(event: FocusEvent): void {
  if (event.relatedTarget instanceof Node && !userPicker.value?.contains(event.relatedTarget)) {
    closeUserPicker()
  }
}

function pickUser(user: PermissionUser): void {
  selectionTrigger = userSummary.value
  closeUserPicker(true)
  selectUser(user)
}

function resetOverview(restoreFocus = false): void {
  stopTrace()
  selected.value = null
  activeRoleId.value = null
  if (restoreFocus) {
    const trigger = selectionTrigger?.isConnected
      ? selectionTrigger
      : mapCanvas.value?.querySelector<SVGElement>('.star-map__pop')
    if (trigger instanceof HTMLElement || trigger instanceof SVGElement) trigger.focus()
    emit('reset')
  }
  selectionTrigger = null
}

function selectHub(key: string, event: Event): void {
  closeUserPicker()
  selectionTrigger = event.currentTarget as Element
  stopTrace()
  activeRoleId.value = null
  selected.value = { kind: 'hub', id: key }
}

function selectRole(role: PermissionRole, event?: Event): void {
  if (event) {
    closeUserPicker()
    selectionTrigger = event.currentTarget as Element
    if (selected.value?.kind === 'role' && activeRoleId.value === role.id) {
      resetOverview(true)
      return
    }
  }
  stopTrace()
  activeRoleId.value = role.id
  selected.value = { kind: 'role', id: role.id }
}

function selectMenu(menu: PermissionMenu, roleId: string | null): void {
  closeUserPicker()
  stopTrace()
  activeRoleId.value = roleId
  selected.value = { kind: 'menu', id: menu.id }
}

/* ---------------- 光点追溯 ---------------- */
const dotPos = ref<Point | null>(null)
const dotVisible = ref(false)
const tracedRoleId = ref<string | null>(null)
const tracedLeafIds = ref<ReadonlySet<string>>(new Set())
const tracePaused = ref(false)
const userTrail = useTemplateRef<SVGPathElement>('userTrail')

const pathEls = new Map<string, SVGPathElement>()
let traceToken = 0
let rafId = 0
let cancelStep: (() => void) | null = null

function registerPath(key: string): (el: Element | ComponentPublicInstance | null) => void {
  return (el) => {
    if (el instanceof SVGPathElement) pathEls.set(key, el)
    else pathEls.delete(key)
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timeout = window.setTimeout(finish, ms)
    function finish(): void {
      window.clearTimeout(timeout)
      cancelStep = null
      resolve()
    }
    cancelStep = finish
  })
}

/** 让光点沿一条真实 path 走完：时长随时长按速度现算，长线慢、短线快 */
function animateAlong(path: SVGPathElement, token: number): Promise<void> {
  return new Promise((resolve) => {
    const total = path.getTotalLength()
    const duration = Math.min(480, Math.max(100, total / 0.95))
    let start: number | null = null
    function finish(): void {
      cancelAnimationFrame(rafId)
      cancelStep = null
      resolve()
    }
    cancelStep = finish
    const step = (now: number): void => {
      if (token !== traceToken) {
        finish()
        return
      }
      if (start === null) start = now
      const raw = Math.min(1, (now - start) / duration)
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2
      const point = path.getPointAtLength(total * eased)
      dotPos.value = { x: point.x, y: point.y }
      if (raw >= 1) {
        finish()
        return
      }
      rafId = requestAnimationFrame(step)
    }
    rafId = requestAnimationFrame(step)
  })
}

function stopTrace(): void {
  traceToken++
  cancelStep?.()
  tracedRoleId.value = null
  tracedLeafIds.value = new Set()
  dotVisible.value = false
  dotPos.value = null
}

async function runTrace(user: PermissionUser): Promise<void> {
  stopTrace()
  const token = traceToken
  const role = rolesOfUser(user)[0]
  tracedRoleId.value = role?.id ?? null
  activeRoleId.value = tracedRoleId.value
  if (!role) return
  await nextTick()
  if (token !== traceToken) return

  const hubPath = pathEls.get(`role-edge-${role.id}`)
  if (!hubPath) return

  /* 减动效偏好下不逐段播放，直接把整条链路点亮落位 */
  if (tracePaused.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const menus = menusOfRole(role)
    tracedLeafIds.value = new Set(menus.map((menu) => `${role.id}-${menu.id}`))
    const lastPath = pathEls.get(`leaf-edge-${role.id}-${menus[menus.length - 1]?.id}`)
    if (lastPath) {
      const end = lastPath.getPointAtLength(lastPath.getTotalLength())
      dotPos.value = { x: end.x, y: end.y }
      dotVisible.value = true
    }
    return
  }

  dotPos.value = hubs.value[0]!.pos
  dotVisible.value = true
  if (userTrail.value) await animateAlong(userTrail.value, token)
  if (token !== traceToken) return
  await animateAlong(hubPath, token)
  for (const menu of menusOfRole(role)) {
    if (token !== traceToken) return
    const leafPath = pathEls.get(`leaf-edge-${role.id}-${menu.id}`)
    if (!leafPath) continue
    await animateAlong(leafPath, token)
    if (token !== traceToken) return
    tracedLeafIds.value = new Set([...tracedLeafIds.value, `${role.id}-${menu.id}`])
    await wait(60)
  }
  if (token !== traceToken) return
  await wait(440)
  if (token === traceToken) dotVisible.value = false
}

function selectUser(user: PermissionUser): void {
  selected.value = { kind: 'user', id: user.id }
  void runTrace(user)
}

function replayTrace(): void {
  const user = selectedUser.value
  if (user) void runTrace(user)
}

function toggleTrace(): void {
  tracePaused.value = !tracePaused.value
  replayTrace()
}

watch(
  () => [props.focusKind, props.focusId] as const,
  ([kind, id], previous) => {
    if (!id) {
      if (previous?.[1]) resetOverview()
      return
    }
    selectionTrigger = null
    if (kind === 'user') {
      const user = getPermissionUser(id)
      if (user) selectUser(user)
    } else if (kind === 'role') {
      const role = getPermissionRole(id)
      if (role) selectRole(role)
    } else if (kind === 'menu') {
      const menu = MENU_BY_ID.get(id)
      const role = rolesWithMenu(id)[0]
      if (menu) selectMenu(menu, role?.id ?? null)
    }
  },
  { immediate: true, flush: 'post' },
)

onScopeDispose(() => {
  traceToken++
  cancelStep?.()
  pathEls.clear()
})

/* ---------------- 详情面板（全部由选中节点现算） ---------------- */
interface DetailChip {
  key: string
  label: string
  kind: 'user' | 'role' | 'menu'
  id: string
}

interface DetailGroup {
  label: string
  chips: DetailChip[]
}

interface DetailRow {
  label: string
  value: string
}

interface Detail {
  kindLabel: string
  title: string
  desc: string
  rows: DetailRow[]
  groups: DetailGroup[]
  breadcrumb: string[]
}

function userChips(users: PermissionUser[]): DetailChip[] {
  return users.map((user) => ({ key: `u-${user.id}`, label: user.name, kind: 'user', id: user.id }))
}

function roleChips(roles: PermissionRole[]): DetailChip[] {
  return roles.map((role) => ({ key: `r-${role.id}`, label: role.name, kind: 'role', id: role.id }))
}

function menuChips(menus: PermissionMenu[]): DetailChip[] {
  return menus.map((menu) => ({ key: `m-${menu.id}`, label: menu.name, kind: 'menu', id: menu.id }))
}

const detail = computed<Detail | undefined>((previous) => {
  const root = PERMISSION_MAP_UI.breadcrumbRoot
  const sel = selected.value
  if (!sel) return previous

  if (sel.kind === 'hub') {
    if (sel.id === 'users') {
      const avgRoles = (
        permissionUsers.value.reduce((sum, user) => sum + user.roleIds.length, 0) /
        permissionUsers.value.length
      ).toFixed(1)
      return {
        kindLabel: PERMISSION_KIND_LABEL.user,
        title: PERMISSION_KIND_LABEL.user,
        desc: '全部登录账号，权限不直接授予个人，而是来自被分配的角色。',
        rows: [
          { label: '用户总数', value: String(PERMISSION_STATS.userCount) },
          { label: '人均角色', value: avgRoles },
        ],
        groups: [{ label: PERMISSION_KIND_LABEL.user, chips: userChips(permissionUsers.value) }],
        breadcrumb: [root, PERMISSION_KIND_LABEL.user],
      }
    }
    if (sel.id === 'roles') {
      return {
        kindLabel: PERMISSION_KIND_LABEL.role,
        title: PERMISSION_KIND_LABEL.role,
        desc: '权限的打包单位：角色持有菜单，用户经角色间接获得权限。',
        rows: [
          { label: '角色总数', value: String(PERMISSION_STATS.roleCount) },
          { label: '授权连线', value: String(PERMISSION_STATS.grantCount) },
        ],
        groups: [{ label: PERMISSION_KIND_LABEL.role, chips: roleChips(permissionRoles.value) }],
        breadcrumb: [root, PERMISSION_KIND_LABEL.role],
      }
    }
    const referenced = new Set(permissionRoles.value.flatMap((role) => role.menuIds)).size
    return {
      kindLabel: PERMISSION_KIND_LABEL.menu,
      title: PERMISSION_KIND_LABEL.menu,
      desc: '可授权的最小单位，每个菜单对应一个页面或一组操作入口。',
      rows: [
        { label: '菜单总数', value: String(PERMISSION_STATS.menuCount) },
        { label: '已被引用', value: String(referenced) },
      ],
      groups: [{ label: PERMISSION_KIND_LABEL.menu, chips: menuChips(PERMISSION_MENUS) }],
      breadcrumb: [root, PERMISSION_KIND_LABEL.menu],
    }
  }

  if (sel.kind === 'user') {
    const user = permissionUsers.value.find((item) => item.id === sel.id)
    if (user) {
      const roles = rolesOfUser(user)
      const menus = menusOfUser(user)
      const tracedRole = tracedRoleId.value ? getPermissionRole(tracedRoleId.value) : undefined
      const breadcrumb = [root, PERMISSION_KIND_LABEL.user, user.name]
      if (tracedRole && roles.some((role) => role.id === tracedRole.id)) {
        breadcrumb.push(tracedRole.name)
        breadcrumb.push(
          `${PERMISSION_MAP_UI.traceDone} ${tracedLeafIds.value.size} / ${menusOfRole(tracedRole).length} ${PERMISSION_MAP_UI.roleMenuCount}`,
        )
      }
      return {
        kindLabel: PERMISSION_KIND_LABEL.user,
        title: user.name,
        desc: user.title,
        rows: [
          { label: PERMISSION_KIND_LABEL.role, value: String(roles.length) },
          { label: PERMISSION_MAP_UI.effectiveMenus, value: String(menus.length) },
        ],
        groups: [
          { label: PERMISSION_MAP_UI.grantedBy, chips: roleChips(roles) },
          { label: PERMISSION_MAP_UI.effectiveMenus, chips: menuChips(menus) },
        ],
        breadcrumb,
      }
    }
  }

  if (sel.kind === 'role') {
    const role = getPermissionRole(sel.id)
    if (role) {
      return {
        kindLabel: PERMISSION_KIND_LABEL.role,
        title: role.name,
        desc: role.desc,
        rows: [
          { label: PERMISSION_KIND_LABEL.menu, value: String(role.menuIds.length) },
          { label: PERMISSION_MAP_UI.heldByUsers, value: String(usersOfRole(role.id).length) },
        ],
        groups: [
          { label: PERMISSION_MAP_UI.heldByUsers, chips: userChips(usersOfRole(role.id)) },
          { label: PERMISSION_KIND_LABEL.menu, chips: menuChips(menusOfRole(role)) },
        ],
        breadcrumb: [root, PERMISSION_KIND_LABEL.role, role.name],
      }
    }
  }

  const menu = sel.kind === 'menu' ? MENU_BY_ID.get(sel.id) : undefined
  if (menu) {
    const roles = rolesWithMenu(menu.id)
    const coveredUsers = permissionUsers.value.filter((user) =>
      menusOfUser(user).some((item) => item.id === menu.id),
    )
    const contextRole = activeRoleId.value ? getPermissionRole(activeRoleId.value) : undefined
    const breadcrumb = [root]
    if (contextRole && roles.some((role) => role.id === contextRole.id)) {
      breadcrumb.push(PERMISSION_KIND_LABEL.role, contextRole.name)
    }
    breadcrumb.push(PERMISSION_KIND_LABEL.menu, menu.name)
    return {
      kindLabel: PERMISSION_KIND_LABEL.menu,
      title: menu.name,
      desc: menu.desc,
      rows: [
        { label: PERMISSION_MAP_UI.includedInRoles, value: String(roles.length) },
        { label: PERMISSION_MAP_UI.heldByUsers, value: String(coveredUsers.length) },
      ],
      groups: [{ label: PERMISSION_MAP_UI.includedInRoles, chips: roleChips(roles) }],
      breadcrumb,
    }
  }

  return undefined
})

async function onChipClick(chip: DetailChip): Promise<void> {
  if (chip.kind === 'user') {
    const user = getPermissionUser(chip.id)
    if (user) selectUser(user)
  } else if (chip.kind === 'role') {
    const role = getPermissionRole(chip.id)
    if (role) selectRole(role)
  } else {
    const menu = MENU_BY_ID.get(chip.id)
    const role = activeRoleId.value ? getPermissionRole(activeRoleId.value) : undefined
    if (menu) {
      const roleId = role?.menuIds.includes(menu.id)
        ? role.id
        : (rolesWithMenu(menu.id)[0]?.id ?? null)
      selectMenu(menu, roleId)
    }
  }
  await nextTick()
  detailTitle.value?.focus()
}
</script>

<style scoped>
.star-map {
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
  --dur-quick: 0.16s;
  --dur-panel: 0.32s;
  --dur-grow: 0.4s;
  --dur-star-pop: 0.62s;
  --canvas-height: clamp(532px, 65dvh, 690px);

  min-width: 0;
  border: 1px solid var(--c-hairline);
  border-radius: var(--r-panel);
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
}

.star-map__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  min-height: 55px;
  gap: 6px 12px;
  padding: 9px clamp(10px, 1.4cqi, 20px);
  border-bottom: 1px solid var(--c-line);
}

.star-map__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.star-map__control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 7px;
  min-height: 34px;
  padding: 4px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: var(--fs-body);
  cursor: pointer;
  transition: border-color var(--dur-quick) var(--ease-out);
}

.star-map__control:hover,
.star-map__picker[open] .star-map__control {
  border-color: var(--star-accent);
}

.star-map__control::-webkit-details-marker {
  display: none;
}

.star-map__count {
  min-width: 24px;
  padding: 1px 5px;
  border-radius: var(--r-pill);
  background: var(--star-accent-soft);
  color: var(--c-ink-2);
  font-size: var(--fs-label);
  text-align: center;
}

.star-map__picker {
  position: relative;
  z-index: 2;
}

.star-map__picker-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: min(270px, calc(100vw - 52px));
  padding: 9px;
  border: 1px solid var(--c-hairline);
  border-radius: var(--r-card);
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
}

.star-map__picker-hint,
.star-map__hint {
  color: var(--c-ink-3);
  font-size: var(--fs-body);
}

.star-map__picker-hint {
  padding: 4px 7px 8px;
}

.star-map__users {
  max-height: min(326px, 52dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.star-map__user {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 6px 7px;
  border-radius: var(--r-card);
  background: transparent;
  text-align: left;
}

.star-map__user:is(:hover, [aria-pressed='true']) {
  background: var(--c-canvas);
}

.star-map__avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: var(--r-pill);
  background: var(--star-accent-soft);
  color: var(--c-ink-2);
  font-size: var(--fs-body);
}

.star-map__user-meta {
  display: grid;
  min-width: 0;
  font-size: var(--fs-body);
}

.star-map__user-meta span {
  overflow: hidden;
  color: var(--c-ink-3);
  font-size: var(--fs-label);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.star-map__workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0fr);
  min-width: 0;
  transition: grid-template-columns var(--dur-panel) var(--ease-out);
}

.star-map--focused .star-map__workspace {
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.34fr);
}

.star-map__stage {
  min-width: 0;
  background:
    radial-gradient(
      ellipse at 48% 49%,
      color-mix(in srgb, var(--star-accent) 11%, transparent),
      transparent 56%
    ),
    radial-gradient(circle, var(--c-line-dash) 0.65px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(135deg, var(--c-surface), var(--c-canvas));
}

.star-map__svg {
  display: block;
  width: 100%;
  height: var(--canvas-height);
}

.star-map__edge {
  fill: none;
  stroke: var(--c-ink-4);
  stroke-width: 1.5;
  opacity: 0.58;
  transition:
    stroke var(--dur-panel) var(--ease-out),
    opacity var(--dur-panel) var(--ease-out);
}

.star-map--branched .star-map__edge--role:not(.is-hot) {
  opacity: 0.25;
}

.star-map__orbits {
  fill: none;
  stroke: color-mix(in srgb, var(--star-accent) 34%, var(--c-line-dash));
  stroke-dasharray: 3 7;
  transform-box: view-box;
  transform-origin: 470px 350px;
  animation: orbit-arrive var(--dur-star-pop) var(--ease-out) both;
}

.star-map__orbits ellipse:nth-child(2) {
  stroke-dasharray: none;
}

.star-map__orbits ellipse:last-child {
  opacity: 0.45;
}

@keyframes orbit-arrive {
  from {
    opacity: 0;
    transform: scale(0.48);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.star-map__edge.is-hot {
  stroke: var(--star-accent);
  stroke-width: 2.5;
  opacity: 1;
}

.star-map__leaf-edge {
  fill: none;
  stroke: var(--star-accent);
  stroke-width: 1.5;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  opacity: 0;
  transition:
    stroke-dashoffset var(--dur-grow) var(--ease-out),
    opacity 0.25s ease;
}

.star-map__leaf-edge.is-open {
  stroke-dashoffset: 0;
  opacity: 0.55;
  transition-delay: var(--leaf-delay);
}

.star-map__leaf-edge.is-hot {
  stroke-width: 2.5;
  opacity: 1;
}

/* 节点入场：外层 g 负责定位（transform 属性），内层 g 只管弹簧缩放，互不覆盖 */
.star-map__pop {
  animation: star-pop var(--dur-star-pop) var(--ease-out) backwards;
  cursor: pointer;
  outline: none;
  transform-box: fill-box;
  transform-origin: center;
}

@keyframes star-pop {
  from {
    opacity: 0;
    transform: scale(0.46);
  }

  62% {
    opacity: 1;
    transform: scale(1.12);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

.star-map__hub-glow {
  opacity: 0.24;
  pointer-events: none;
}

.star-map__glow-stop {
  stop-color: var(--star-glow);
}

.star-map__core-light {
  stop-color: color-mix(in srgb, var(--star-accent) 26%, var(--c-surface));
}

.star-map__core-shade {
  stop-color: var(--c-surface);
}

.star-map__tick {
  stroke: var(--c-ink-4);
  stroke-width: 1.4;
  opacity: 0.6;
}

.star-map__tick.is-major {
  stroke: var(--star-accent);
  stroke-width: 2;
  opacity: 0.9;
}

.star-map__hub-face {
  fill: var(--c-surface);
  stroke: var(--c-line-dash);
  stroke-width: 1.5;
  transition: stroke 0.16s ease;
}

.star-map__hub-face--primary {
  fill: url(#flux-star-center);
  stroke: var(--star-accent);
  stroke-width: 1.8;
}

.star-map__hub-face.is-selected {
  stroke: var(--star-accent);
  stroke-width: 2.5;
}

.star-map__hub-count {
  fill: var(--c-ink);
  font-size: var(--fs-metric);
  font-weight: 600;
  text-anchor: middle;
}

.star-map__hub-name {
  fill: var(--c-ink-3);
  font-size: var(--fs-body);
  text-anchor: middle;
}

.star-map__role-halo {
  fill: none;
  stroke: var(--star-accent);
  stroke-width: 1.5;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.star-map__role-halo.is-on {
  opacity: 0.4;
}

.star-map__role-face {
  fill: var(--c-surface);
  stroke: var(--c-line-dash);
  stroke-width: 1.5;
  transition: stroke 0.16s ease;
}

.star-map__role-face.is-open {
  stroke: var(--star-accent);
}

.star-map__role-face.is-selected {
  fill: var(--star-accent-soft);
  stroke: var(--star-accent);
  stroke-width: 2.5;
}

.star-map__role-count {
  fill: var(--c-ink);
  font-size: var(--fs-title);
  font-weight: 600;
  text-anchor: middle;
}

.star-map__role-unit {
  fill: var(--c-ink-3);
  font-size: var(--fs-mini);
  text-anchor: middle;
}

.star-map__role-name {
  fill: var(--c-ink-2);
  font-size: var(--fs-title);
  font-weight: 500;
  text-anchor: middle;
}

.star-map__leaf {
  opacity: 0;
  cursor: pointer;
  outline: none;
  pointer-events: none;
  transform: translate(var(--leaf-x), var(--leaf-y)) scale(0.32);
  transform-box: fill-box;
  transform-origin: center;
  transition:
    opacity var(--dur-grow) var(--ease-out),
    transform var(--dur-grow) var(--ease-spring);
}

.star-map__leaf.is-open {
  opacity: 1;
  pointer-events: auto;
  transform: none;
  transition-delay: var(--leaf-delay);
}

.star-map__leaf-face {
  fill: var(--c-surface);
  stroke: var(--c-line-dash);
  stroke-width: 1.5;
  transition:
    fill 0.2s ease,
    stroke 0.2s ease;
}

.star-map__leaf.is-traced .star-map__leaf-face {
  fill: var(--star-accent-soft);
  stroke: var(--star-accent);
}

.star-map__leaf.is-selected .star-map__leaf-face {
  stroke: var(--star-accent);
  stroke-width: 2.5;
}

.star-map__leaf-name {
  fill: var(--c-ink-2);
  font-size: var(--fs-body);
  text-anchor: middle;
  pointer-events: none;
  stroke: var(--c-surface);
  stroke-width: 3;
  paint-order: stroke;
  opacity: 0;
}

.star-map__leaf:is(:hover, :focus-visible, .is-selected) .star-map__leaf-name {
  opacity: 1;
}

.star-map__leaf-core {
  fill: var(--star-accent);
  pointer-events: none;
}

.star-map__leaf:focus-visible .star-map__leaf-face,
.star-map__pop:focus-visible :is(.star-map__hub-face, .star-map__role-face) {
  stroke: var(--star-accent);
  stroke-width: 3;
}

.star-map__dot {
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
}

.star-map__dot.is-on {
  opacity: 1;
}

.star-map__dot-halo {
  fill: url(#flux-star-halo);
}

.star-map__dot-core {
  fill: var(--star-accent);
  stroke: var(--c-surface);
  stroke-width: 1.5;
}

.star-map__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  padding: 10px clamp(10px, 1.4cqi, 20px);
  border-top: 1px solid var(--c-line);
  font-size: var(--fs-label);
  color: var(--c-ink-3);
}

.star-map__legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.star-map__swatch {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--c-surface);
  border: 1.5px solid var(--c-line-dash);
}

.star-map__swatch--hub {
  background: var(--star-accent-soft);
  border-color: var(--star-accent);
}

.star-map__swatch--role {
  border-color: var(--c-ink-4);
}

.star-map__swatch--menu {
  background: var(--star-accent);
  border-color: var(--star-accent);
}

/* —— 右轨：详情面板 —— */
.star-map__detail {
  min-width: 0;
  overflow: hidden;
  visibility: hidden;
  opacity: 0;
  transition:
    opacity var(--dur-panel) var(--ease-out),
    visibility var(--dur-panel);
}

.star-map--focused .star-map__detail {
  visibility: visible;
  opacity: 1;
}

.star-map__detail-inner {
  position: relative;
  height: var(--canvas-height);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 22px clamp(14px, 1.7cqi, 24px);
  border-inline-start: 1px solid var(--c-line);
  background: var(--c-surface);
  transform: translateX(12px);
  transition: transform var(--dur-panel) var(--ease-out);
}

.star-map--focused .star-map__detail-inner {
  transform: none;
}

.star-map__close {
  position: absolute;
  top: 15px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--r-pill);
  background: var(--c-canvas);
  color: var(--c-ink-2);
  font-size: var(--fs-metric);
  line-height: 1;
}

.star-map__close:hover {
  background: var(--star-accent-soft);
}

.star-map__crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-height: 22px;
  padding-inline-end: 30px;
  font-size: var(--fs-label);
  color: var(--c-ink-3);
}

.star-map__crumbs .is-current {
  color: var(--c-ink);
  font-weight: 500;
}

.star-map__crumb-sep {
  color: var(--c-ink-4);
}

.star-map__detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.star-map__kind {
  padding: 2px 8px;
  border-radius: var(--r-pill);
  background: var(--star-accent-soft);
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  font-weight: 500;
}

.star-map__detail-title {
  font-size: var(--fs-metric);
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.16;
}

.star-map__detail-desc {
  margin-top: 10px;
  font-size: var(--fs-body);
  line-height: 1.55;
  color: var(--c-ink-3);
}

.star-map__rows {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(102px, 100%), 1fr));
  gap: 7px;
  margin-top: 16px;
}

.star-map__row {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 9px 10px;
  border-radius: var(--r-card);
  background: var(--c-canvas);
  font-size: var(--fs-label);
}

.star-map__row dt {
  color: var(--c-ink-3);
}

.star-map__row dd {
  margin: 0;
  font-size: var(--fs-title);
  font-weight: 600;
}

.star-map__group {
  margin-top: 14px;
}

.star-map__group-label {
  font-size: var(--fs-body);
  font-weight: 600;
  color: var(--c-ink-2);
}

.star-map__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
}

.star-map__chip {
  min-height: 28px;
  padding: 4px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-label);
  color: var(--c-ink-2);
  transition:
    border-color 0.16s ease,
    color 0.16s ease,
    transform 0.16s ease;
}

.star-map__chip:hover {
  border-color: var(--star-accent);
  color: var(--c-ink);
  transform: translateY(-1px);
}

@container stage (max-width: 850px) {
  .star-map {
    --canvas-height: clamp(310px, 58dvh, 510px);
  }

  .star-map__workspace,
  .star-map--focused .star-map__workspace {
    grid-template-columns: minmax(0, 1fr);
  }

  .star-map__detail[aria-hidden='true'] {
    display: none;
  }

  .star-map__detail-inner {
    height: auto;
    border-inline-start: none;
    border-top: 1px solid var(--c-line);
  }
}

@container stage (max-width: 500px) {
  .star-map {
    --canvas-height: min(350px, 90cqi);
  }

  .star-map__role-name,
  .star-map__hub-name {
    font-size: var(--fs-metric);
  }

  .star-map__role-unit {
    display: none;
  }

  .star-map__role-count {
    font-size: var(--fs-metric);
  }

  .star-map__chip {
    min-height: 34px;
  }
}
</style>
