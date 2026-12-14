<template>
  <WorkbenchShell :subtitle="PERMISSION_MAP_UI.subtitle">
    <template #modes>
      <RouterLink
        v-for="mode in modes"
        :key="mode.id"
        :to="{ name: ROUTE_NAME.permissions, query: { view: mode.id } }"
        :aria-current="view === mode.id ? 'page' : undefined"
      >
        {{ mode.label }}
      </RouterLink>
    </template>
    <PermissionStarMap v-if="view === 'star'" />
    <PermissionDirectory v-else :mode="view" />
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import PermissionStarMap from '@/components/permissions/PermissionStarMap.vue'
import PermissionDirectory from '@/components/permissions/PermissionDirectory.vue'
import { PERMISSION_DIRECTORY_UI, PERMISSION_MAP_UI } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'PermissionMap-View' })
const route = useRoute()
const modes = [
  { id: 'list', label: PERMISSION_DIRECTORY_UI.list },
  { id: 'matrix', label: PERMISSION_DIRECTORY_UI.matrix },
  { id: 'star', label: PERMISSION_DIRECTORY_UI.star },
]
const view = computed(() => {
  const value = route.query.view
  return value === 'list' || value === 'matrix' ? value : 'star'
})
</script>
