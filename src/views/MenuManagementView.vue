<template>
  <WorkbenchShell>
    <section class="menus">
      <h1 class="menus__title">{{ title }}</h1>
      <p>{{ PERMISSION_DIRECTORY_UI.menuDescription }}</p>
      <div class="menus__controls">
        <button
          type="button"
          class="menus__button"
          :aria-pressed="topology"
          @click="topology = true"
        >
          {{ ui.topology }}
        </button>
        <button
          type="button"
          class="menus__button"
          :aria-pressed="!topology"
          @click="topology = false"
        >
          {{ ui.menuList }}
        </button>
      </div>
      <section v-if="topology" class="menus__topology panel" :aria-label="ui.topology">
        <div class="menus__column">
          <h2>{{ ui.menuGroup }}</h2>
          <button
            v-for="item in PERMISSION_MENU_GROUPS"
            :key="item.id"
            class="menus__button"
            type="button"
            :aria-pressed="item.id === group.id"
            @click="selectGroup(item.id)"
          >
            {{ item.title }} · {{ item.menus.length }}
          </button>
        </div>
        <div class="menus__column">
          <h2>{{ ui.menu }}</h2>
          <button
            v-for="item in group.menus"
            :key="item.id"
            class="menus__button"
            type="button"
            :aria-pressed="item.id === menuId"
            @click="menuId = item.id"
          >
            {{ item.name }}
          </button>
        </div>
        <div class="menus__column" aria-live="polite">
          <h2>{{ ui.menuRoles }} · {{ menu.name }}</h2>
          <p>{{ menu.desc }}</p>
          <ul v-if="roles.length">
            <li v-for="role in roles" :key="role.id">
              <RouterLink
                :to="{ name: ROUTE_NAME.permissions, query: { kind: 'role', id: role.id } }"
                >{{ role.name }}</RouterLink
              >
            </li>
          </ul>
          <p v-else>{{ ui.denied }}</p>
          <RouterLink v-if="page" :to="page">{{ ui.openPage }}</RouterLink>
          <RouterLink
            :to="{ name: ROUTE_NAME.permissions, query: { kind: 'menu', id: menu.id } }"
            >{{ ui.star }}</RouterLink
          >
        </div>
      </section>
      <PermissionDirectory v-else mode="menus" />
    </section>
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import PermissionDirectory from '@/components/permissions/PermissionDirectory.vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { ADMIN_PAGES } from '@/data/console-settings'
import { PERMISSION_DIRECTORY_UI, PERMISSION_MENU_GROUPS, rolesWithMenu } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'
import type { RouteLocationRaw } from 'vue-router'

defineOptions({ name: 'Menu-Management-View' })
const title = ADMIN_PAGES.find((entry) => entry.routeName === 'menus')?.label
const ui = PERMISSION_DIRECTORY_UI
const topology = ref(true)
const groupId = ref(PERMISSION_MENU_GROUPS[0].id)
const menuId = ref(PERMISSION_MENU_GROUPS[0].menus[0].id)
const group = computed(
  () =>
    PERMISSION_MENU_GROUPS.find((item) => item.id === groupId.value) ?? PERMISSION_MENU_GROUPS[0],
)
const menu = computed(
  () => group.value.menus.find((item) => item.id === menuId.value) ?? group.value.menus[0],
)
const roles = computed(() => rolesWithMenu(menu.value.id))
const pages: Readonly<Record<string, RouteLocationRaw>> = {
  dashboard: { name: ROUTE_NAME.dashboard },
  'user-manage': { name: ROUTE_NAME.users },
  'role-manage': { name: ROUTE_NAME.permissions, query: { view: 'list' } },
  'permission-map': { name: ROUTE_NAME.permissions },
  settings: { name: 'settings' },
  'audit-log': { name: ROUTE_NAME.operationLogs },
  dictionary: { name: 'dictionary' },
}
const page = computed(() => pages[menu.value.id])
function selectGroup(id: string): void {
  groupId.value = id
  menuId.value = group.value.menus[0].id
}
</script>

<style scoped>
.menus {
  min-width: 0;
  display: grid;
  gap: 8px;
  font-size: var(--fs-body);
}
.menus__title {
  font-size: var(--fs-kpi);
  font-weight: 550;
}
.menus__controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.menus__topology {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 12px;
}
.menus__column {
  min-width: 0;
  padding-inline-start: 10px;
  border-inline-start: 1px solid var(--c-line-dash);
  display: grid;
  gap: 7px;
  align-content: start;
}
.menus__column h2 {
  font-size: var(--fs-title);
}
.menus__column a {
  color: var(--c-ink);
}
.menus__button {
  padding: 6px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  color: var(--c-ink);
  background: var(--c-surface);
  text-align: start;
}
.menus__button[aria-pressed='true'] {
  color: var(--c-on-dark);
  background: var(--c-dark);
}
@container wb (max-width: 630px) {
  .menus__topology {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
