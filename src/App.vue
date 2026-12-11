<!--
 * @Author: zlc
 * @Description: 应用根组件 —— 只提供路由出口，页面结构由各 view 负责
-->
<template>
  <RouterView />
</template>

<script setup lang="ts">
import { onScopeDispose } from 'vue'
import { syncPermissionDirectory } from '@/data/permissions'
import { useColorMode } from '@/composables/useColorMode'

defineOptions({ name: 'Flux-App' })

const scheme = window.matchMedia('(prefers-color-scheme: dark)')
const { updateSystemPreference } = useColorMode()
function onSystemPreference(event: MediaQueryListEvent): void {
  updateSystemPreference(event.matches)
}
scheme.addEventListener('change', onSystemPreference)
window.addEventListener('storage', syncPermissionDirectory)
onScopeDispose(() => {
  scheme.removeEventListener('change', onSystemPreference)
  window.removeEventListener('storage', syncPermissionDirectory)
})
</script>
