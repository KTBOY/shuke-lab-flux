<template>
  <section class="team">
    <p v-if="!selected" class="panel">{{ ui.emptySearchTitle }}</p>
    <template v-else>
      <div v-if="matrix" class="team__matrix panel">
        <table>
          <thead>
            <tr>
              <th>{{ ui.userColumn }}</th>
              <th v-for="r in permissionRoles" :key="r.id">{{ r.name }}</th>
              <th>{{ ui.menuCountColumn }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in rows" :key="u.id" :class="{ chosen: selected.id === u.id }">
              <td>
                <button @click="pick(u)">
                  {{ u.name }} {{ u.status === 'disabled' ? ui.disabled : '' }}
                </button>
              </td>
              <td v-for="r in permissionRoles" :key="r.id">
                <button
                  :aria-label="u.name + ' ' + r.name"
                  :aria-pressed="has(u, r.id)"
                  @click="toggle(u, r.id)"
                >
                  {{ has(u, r.id) ? '✓' : '·' }}
                </button>
              </td>
              <td>{{ selected.id === u.id ? next.length : u.menuCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="team__map panel">
        <nav>
          <button
            v-for="f in floors"
            :key="f.id"
            :aria-pressed="f === floor"
            @click="switchFloor(f)"
          >
            {{ f.name }} · {{ f.users.length }}
          </button>
        </nav>
        <div class="team__rooms">
          <Transition :name="reverse ? 'previous' : 'forward'">
            <div :key="floor?.id" class="team__scene">
              <div
                v-for="room in rooms"
                :key="room.id"
                class="team__room"
                :class="{ wide: room.users.length === 3 || rooms.length === 1 }"
              >
                <svg
                  class="team__base"
                  viewBox="0 0 300 200"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    v-for="y in [8, 0]"
                    :key="y"
                    :transform="'translate(0 ' + y + ')'"
                    d="M7 101L140 36Q150 31 160 36L293 101Q303 106 293 112L160 175Q150 180 140 175L7 112Q-3 106 7 101Z"
                    :fill="
                      y ? 'currentColor' : 'color-mix(in srgb,currentColor 38%,var(--c-on-dark))'
                    "
                    stroke="var(--c-dark)"
                    stroke-width="1.3"
                  />
                  <use :href="sprite + 'plant'" :x="room.users.length === 2 ? 150 : 205" y="66" />
                </svg>
                <button
                  v-for="u in room.users"
                  :key="u.id"
                  class="team__seat"
                  :aria-pressed="selected.id === u.id"
                  :class="{ off: u.status === 'disabled' }"
                  @click="pick(u)"
                >
                  <svg viewBox="-56 -100 112 142" aria-hidden="true">
                    <g class="team__halo">
                      <path
                        d="M-46 -63l-7 -7M-37 -72l-3 -9M14 -70l6 -8"
                        stroke="var(--c-dark)"
                        stroke-width="2.5"
                        stroke-linecap="round"
                      />
                    </g>
                    <use
                      :href="sprite + 'p' + avatar(u)"
                      transform="translate(-13 -44) scale(.92)"
                    />
                    <use :href="sprite + 'desk'" />
                  </svg>
                  <span
                    >{{ u.name
                    }}<small v-if="u.status === 'disabled'"> · {{ ui.disabled }}</small></span
                  >
                </button>
                <b>{{ room.name }}</b>
              </div>
            </div>
          </Transition>
        </div>
      </div>
      <aside class="team__detail panel">
        <button
          class="team__badge"
          :aria-label="ui.badge + ' ' + selected.name"
          :aria-pressed="back"
          @click="back = !back"
        >
          <span v-if="back">{{
            menusOfUser(selected)
              .map((m) => m.name)
              .join(' · ')
          }}</span>
          <template v-else>
            <svg viewBox="-36 -36 72 72" aria-hidden="true">
              <use :href="sprite + 'p' + avatar(selected)" />
            </svg>
            <strong>{{ selected.name }}</strong>
            <span
              >{{ selected.title }} ·
              {{ selected.status === 'enabled' ? ui.enabled : ui.disabled }}</span
            >
          </template>
          <small>{{ ui.badge }} ↻</small>
        </button>
        <b>{{ ui.rolesColumn }}</b>
        <div class="team__roles">
          <button
            v-for="r in permissionRoles"
            :key="r.id"
            :aria-pressed="roles.includes(r.id)"
            @click="toggle(selected, r.id)"
          >
            {{ roles.includes(r.id) ? '✓' : '＋' }} {{ r.name }}
          </button>
        </div>
        <div aria-live="polite">
          <b
            >{{ ui.menuCountColumn }}　{{ dirty ? selected.menuCount + ' → ' : ''
            }}{{ next.length }}</b
          >
          <p v-if="!roles.length">{{ ui.rolesRequired }}</p>
          <p v-if="added">{{ ui.added }} · {{ added }}</p>
          <p v-if="lost">{{ ui.lost }} · {{ lost }}</p>
          <p v-if="!added && !lost">{{ next.map((m) => m.name).join(' · ') }}</p>
          <p v-if="blocked">{{ ui.pending }}</p>
        </div>
        <nav v-if="dirty">
          <button @click="reset">{{ ui.cancel }}</button
          ><button :disabled="!roles.length" @click="emit('save', selected.id, roles)">
            {{ ui.save }}
          </button>
        </nav>
        <nav v-else>
          <button @click="emit('edit', selected.id)">{{ ui.edit }}</button
          ><button @click="emit('toggle', selected.id)">
            {{ selected.status === 'enabled' ? ui.disable : ui.enable }}
          </button>
        </nav>
      </aside>
    </template>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { permissionRoles, menusOfUser } from '@/data/permissions'
import { ORGANIZATION, userDepartment } from '@/data/organization'
import { USER_MANAGEMENT_UI as ui } from '@/data/userManagement'
import type { ManagedUserRow } from '@/data/userManagement'
defineOptions({ name: 'TeamStudio' })
interface Props {
  rows: ManagedUserRow[]
  matrix: boolean
}
const props = defineProps<Props>()
const emit = defineEmits<{
  edit: [id: string]
  toggle: [id: string]
  save: [id: string, roles: string[]]
}>()
const sprite = import.meta.env.BASE_URL + 'studio-team.svg#'
function avatar(u: ManagedUserRow) {
  const seed = [
    'chen-jiahe',
    'han-zimo',
    'wu-ruoxi',
    'su-qing',
    'luo-xiaoman',
    'shen-jiayi',
    'zheng-kaiwen',
    'lin-xiaolu',
  ].indexOf(u.id)
  if (seed >= 0) return seed
  return [...u.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 8, 0)
}
const groups = computed(() =>
  [...ORGANIZATION, { id: '', name: ui.unassigned, parent: null }].map((d) => ({
    ...d,
    users: props.rows.filter((u) => (userDepartment(u.id) ?? '') === d.id),
  })),
)
const floors = computed(() =>
  ['operations', 'platform', 'finance', 'studio', '']
    .map((id) => {
      const parts = groups.value.filter((g) => g.id === id || (id !== 'studio' && g.parent === id))
      return {
        id,
        name: id === 'studio' ? ui.direct : parts[0].name,
        parts,
        users: parts.flatMap((g) => g.users),
      }
    })
    .filter((f) => f.users.length),
)
const choice = ref('')
const reverse = ref(false)
function switchFloor(target: (typeof floors.value)[number]) {
  if (!floor.value || target === floor.value) return
  reverse.value = floors.value.indexOf(target) < floors.value.indexOf(floor.value)
  pick(target.users[0])
}
const selected = computed(
  () => props.rows.find((u) => u.id === choice.value) ?? floors.value[0]?.users[0],
)
const floor = computed(() =>
  floors.value.find((f) => selected.value && f.users.includes(selected.value)),
)
const rooms = computed(
  () =>
    floor.value?.parts.flatMap((g) =>
      Array.from({ length: Math.ceil(g.users.length / 3) }, (_, i) => ({
        id: g.id + i,
        name: g.name,
        users: g.users.slice(i * 3, i * 3 + 3),
      })),
    ) ?? [],
)
const roles = ref<string[]>([])
const back = ref(false)
const blocked = ref(false)
function reset() {
  roles.value = selected.value?.roleIds.slice() ?? []
  back.value = false
  blocked.value = false
}
watch(selected, reset, { immediate: true, flush: 'sync' })
const dirty = computed(
  () =>
    roles.value.length !== selected.value?.roleIds.length ||
    roles.value.some((id) => !selected.value?.roleIds.includes(id)),
)
function pick(u: ManagedUserRow) {
  if (dirty.value && u !== selected.value) {
    blocked.value = true
    return false
  }
  choice.value = u.id
  return true
}
function has(u: ManagedUserRow, id: string) {
  return (u === selected.value ? roles.value : u.roleIds).includes(id)
}
function toggle(u: ManagedUserRow, id: string) {
  if (!pick(u)) return
  blocked.value = false
  roles.value = roles.value.includes(id)
    ? roles.value.filter((r) => r !== id)
    : [...roles.value, id]
}
const before = computed(() => (selected.value ? menusOfUser(selected.value) : []))
const next = computed(() =>
  selected.value ? menusOfUser({ ...selected.value, roleIds: roles.value }) : [],
)
function difference(a: typeof before.value, b: typeof before.value) {
  return a
    .filter((m) => !b.some((n) => n.id === m.id))
    .map((m) => m.name)
    .join('、')
}
const added = computed(() => difference(next.value, before.value))
const lost = computed(() => difference(before.value, next.value))
</script>
<style scoped>
.team {
  --dur: 180ms;
  --travel: 300ms;
  --ease: ease-out;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 248px;
  gap: 14px;
  align-items: start;
}
.team .panel {
  background: var(--c-surface);
  padding: 16px;
  min-width: 0;
}
.team nav,
.team__roles {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.team button:not(.team__seat, .team__badge) {
  padding: 8px;
  border-radius: var(--r-control);
  border: 1px solid var(--c-line);
}
.team button:not(:where(.team__seat, .team__badge)):is(:hover, [aria-pressed='true']),
.chosen {
  background: var(--c-accent-soft);
}
.team__rooms {
  margin-top: 14px;
  background:
    radial-gradient(var(--c-line-dash) 1px, transparent 1px) 0 0/16px 16px,
    var(--c-canvas);
  border-radius: var(--r-card);
  display: grid;
  overflow: hidden;
  align-items: center;
  min-height: clamp(430px, 64cqi, 502px);
}
.team__scene {
  grid-area: 1/1;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  padding: 16px 0;
}
.previous-enter-active,
.forward-enter-active,
.previous-leave-active,
.forward-leave-active {
  transition:
    transform var(--travel) var(--ease),
    opacity var(--dur) var(--ease);
}
.previous-leave-active,
.forward-leave-active {
  pointer-events: none;
  visibility: hidden;
  transition: none;
}
.forward-enter-from,
.previous-enter-from {
  opacity: 0;
  transform: translateX(36px) scale(0.96);
}
.previous-enter-from {
  transform: translateX(-36px) scale(0.96);
}
.team__halo {
  opacity: 0;
  transition: opacity var(--dur) var(--ease);
}
.team__seat[aria-pressed='true'] .team__halo {
  opacity: 1;
}
.team__map nav button:not(.team__seat, .team__badge) {
  border-color: transparent;
  border-radius: var(--r-pill);
  padding-inline: 12px;
}
.team__map nav button[aria-pressed='true'] {
  background: var(--c-ink);
  color: var(--c-surface);
  font-weight: 600;
}
.team__room {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  aspect-ratio: 1.5;
  width: clamp(234px, 49%, 345px);
  max-width: 100%;
  color: var(--c-series-green);
}
.team__room:nth-child(even) {
  color: var(--c-series-violet);
}
.team__room.wide {
  order: 2;
  width: clamp(280px, 72%, 480px);
  aspect-ratio: 2;
  color: var(--c-accent);
}
.team__base {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.team__room b {
  position: absolute;
  bottom: 0;
  color: var(--c-ink-2);
  font-size: var(--fs-caption);
}
.team .team__seat {
  position: relative;
  width: 38%;
  max-width: 128px;
  color: var(--c-ink);
  background: none;
  transition: transform var(--dur) var(--ease);
}
.wide .team__seat {
  width: 27%;
}
.team__seat svg {
  display: block;
  width: 100%;
  color: var(--c-accent-soft);
  transform: translateY(-12%);
}
.team__seat span {
  display: inline-block;
  position: absolute;
  left: 50%;
  top: 76%;
  transform: translateX(-50%);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 4px 7px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  box-shadow: var(--sd-panel);
  font-size: var(--fs-caption);
}
.team__seat.off svg {
  filter: grayscale(1);
}
.team__seat:is(:hover, :focus-visible, [aria-pressed='true']) {
  transform: translateY(-4px) scale(1.04);
}
.team__seat[aria-pressed='true'] span {
  font-weight: 700;
  outline: 1px solid var(--c-ink);
}
.team__detail,
.team__badge {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-wrap: anywhere;
}
.team__badge {
  align-items: center;
  justify-content: center;
  min-height: 210px;
  padding: 10px;
  gap: 6px;
  background: linear-gradient(150deg, var(--c-accent-soft), var(--c-canvas));
  border-radius: var(--r-card);
  transition: transform var(--dur) var(--ease);
}
.team__badge:hover {
  transform: perspective(480px) rotateY(6deg);
}
.team__badge[aria-pressed='true'] {
  animation: flip var(--dur) var(--ease);
}
@keyframes flip {
  from {
    transform: perspective(480px) rotateY(-80deg);
  }
}
.team__badge svg {
  width: 90px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
}
.team__badge strong {
  font-size: var(--fs-title);
}
.team__roles button {
  flex: 1 0 46%;
  font-size: var(--fs-caption);
}
.team__detail p,
.team small {
  color: var(--c-ink-2);
  font-size: var(--fs-caption);
  line-height: 1.8;
}
.team__matrix {
  overflow: auto;
}
table {
  width: 100%;
  text-align: center;
  white-space: nowrap;
}
td button {
  min-width: 36px;
}
@container wb (max-width:790px) {
  .team {
    grid-template-columns: 1fr;
  }
  .team__detail {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .team__badge {
    grid-row: span 3;
  }
}
@container wb (max-width:480px) {
  .team__detail {
    display: flex;
  }
  .team__room {
    width: 100%;
  }
}
</style>
