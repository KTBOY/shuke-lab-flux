<template>
  <WorkbenchShell :subtitle="ui.menuDescription">
    <template #modes>
      <RouterLink :to="{ name: 'menus' }" :aria-current="list ? undefined : 'page'">{{
        ui.topology
      }}</RouterLink>
      <RouterLink
        :to="{ name: 'menus', query: { view: 'list' } }"
        :aria-current="list ? 'page' : undefined"
        >{{ ui.menuList }}</RouterLink
      >
    </template>
    <PermissionDirectory v-if="list" mode="menus" />
    <PermissionStarMap v-else topology />
  </WorkbenchShell>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PermissionDirectory from '@/components/permissions/PermissionDirectory.vue'
import PermissionStarMap from '@/components/permissions/PermissionStarMap.vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { PERMISSION_DIRECTORY_UI as ui } from '@/data/permissions'

defineOptions({ name: 'Menu-Management-View' })
const route = useRoute()
const list = computed(() => route.query.view === 'list')
</script>
