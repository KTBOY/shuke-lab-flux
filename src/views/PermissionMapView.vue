<!--
 * @Author: zlc
 * @Description: 权限星图视图 —— 标题行（说明 + 返回仪表盘入口）与星图主体，布局与动效收口在星图组件内
-->
<template>
  <div class="perm">
    <div class="hero">
      <div class="hero__text">
        <h1 class="hero__title">{{ PERMISSION_MAP_UI.title }}</h1>
        <p class="hero__subtitle">{{ PERMISSION_MAP_UI.subtitle }}</p>
      </div>

      <div class="hero__actions">
        <nav class="perm__modes" :aria-label="PERMISSION_DIRECTORY_UI.directory">
          <RouterLink
            v-for="mode in modes"
            :key="mode.id"
            :to="{ name: ROUTE_NAME.permissions, query: { view: mode.id } }"
            :aria-current="mode.id === view ? 'page' : undefined"
          >
            {{ mode.label }}
          </RouterLink>
        </nav>
        <RouterLink class="hero__entry" :to="{ name: ROUTE_NAME.dashboard }">
          <AppIcon name="arrow-up-right" :size="13" class="hero__entry-arrow" />
          <span>{{ PERMISSION_MAP_UI.backToDashboard }}</span>
        </RouterLink>
      </div>
    </div>

    <PermissionStarMap
      v-if="view === 'star'"
      :focus-kind="focusKind"
      :focus-id="focusId"
      @reset="clearFocus"
    />
    <PermissionDirectory v-else :mode="view" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PermissionStarMap from '@/components/permissions/PermissionStarMap.vue'
import PermissionDirectory from '@/components/permissions/PermissionDirectory.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { PERMISSION_DIRECTORY_UI, PERMISSION_MAP_UI } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'PermissionMap-View' })

const route = useRoute()
const router = useRouter()
const modes = [
  { id: 'list', label: PERMISSION_DIRECTORY_UI.list },
  { id: 'matrix', label: PERMISSION_DIRECTORY_UI.matrix },
  { id: 'star', label: PERMISSION_DIRECTORY_UI.star },
]
const view = computed(() => {
  const value = route.query.view
  return value === 'list' || value === 'matrix' ? value : 'star'
})
const focusKind = computed(() => {
  const { kind } = route.query
  return kind === 'user' || kind === 'role' || kind === 'menu' ? kind : undefined
})
const focusId = computed(() => (typeof route.query.id === 'string' ? route.query.id : undefined))

function clearFocus(): void {
  const { kind, id, ...query } = route.query
  if (kind || id) void router.replace({ name: ROUTE_NAME.permissions, query })
}
</script>

<style scoped>
.perm {
  min-width: 0;
}

.perm__modes {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
  padding: 3px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
}

.perm__modes a {
  padding: 6px 10px;
  border-radius: var(--r-pill);
  color: var(--c-ink-3);
  text-decoration: none;
  font-size: var(--fs-label);
}

.perm__modes a[aria-current='page'] {
  color: var(--c-on-dark);
  background: var(--c-dark);
}

.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: clamp(10px, 2cqi, 18px);
  margin: clamp(12px, 2cqi, 20px) 0 14px;
}

.hero__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.hero__title {
  min-width: 0;
  font-size: clamp(26px, 5cqi, var(--fs-display));
  font-weight: 300;
  letter-spacing: -0.025em;
  line-height: 1.1;
}

.hero__subtitle {
  margin-top: 6px;
  font-size: var(--fs-label);
  color: var(--c-ink-3);
}

.hero__entry {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  padding: clamp(6px, 0.9cqi, 8px) clamp(12px, 1.6cqi, 16px);
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  box-shadow: var(--sd-float);
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  letter-spacing: 0.01em;
  text-decoration: none;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    transform 0.18s ease;
}

.hero__entry:hover {
  color: var(--c-ink);
  border-color: var(--c-line-dash);
  transform: translateY(-1px);
}

.hero__entry:active {
  transform: translateY(0);
}

.hero__entry-arrow {
  color: var(--c-ink-4);
  transition: color 0.16s ease;
}

.hero__entry:hover .hero__entry-arrow {
  color: var(--c-accent-deep);
}
</style>
