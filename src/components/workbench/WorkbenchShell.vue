<!--
 * @Author: zlc
 * @Description: 工作台导航布局 —— 桌面是全高侧栏 + 主区两列，侧栏可收起；窄屏侧栏落到主区上方，可开可收。
 *               顶栏放当前用户、搜索（唤出外壳那一个命令面板）与外观切换；主区内容由默认插槽提供。
-->
<template>
  <div class="wb" :class="{ 'wb--closed': !navOpen }">
    <aside class="wb__side">
      <span class="wb__brand">{{ ui.brand }}</span>

      <nav id="wb-nav" class="wb__nav" :aria-label="ui.pageTitle">
        <RouterLink
          v-for="item in WORKBENCH_NAV"
          :key="item.routeName"
          class="wb__link"
          :class="{ 'is-current': route.name === item.routeName }"
          :aria-current="route.name === item.routeName ? 'page' : undefined"
          :to="{ name: item.routeName }"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <p class="wb__note label muted">{{ ui.sideNote }}</p>
    </aside>

    <div class="wb__main">
      <header class="wb__top">
        <button
          type="button"
          class="wb__round"
          :aria-expanded="navOpen"
          aria-controls="wb-nav"
          :aria-label="navOpen ? ui.navToggle : ui.navExpand"
          @click="navOpen = !navOpen"
        >
          <AppIcon :name="navOpen ? 'chevron-up' : 'chevron-down'" :size="14" />
        </button>

        <button
          type="button"
          class="wb__search"
          :aria-label="COMMAND_PALETTE_UI.triggerAriaLabel"
          @click="openPalette"
        >
          <AppIcon name="search" :size="14" />
          <span>{{ ui.search }}</span>
        </button>

        <span class="wb__spacer"></span>

        <button
          type="button"
          class="wb__round"
          :aria-label="ui.colorMode"
          :aria-pressed="isDark"
          @click="toggleColorMode"
        >
          <AppIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
        </button>

        <span class="wb__user">
          <span class="wb__avatar" aria-hidden="true">{{ userInitial }}</span>
          <span class="wb__user-name">{{ currentUser?.name }}</span>
        </span>

        <button type="button" class="wb__logout" @click="onLogout">{{ ui.logout }}</button>
      </header>

      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useAuth } from '@/composables/useAuth'
import { useColorMode } from '@/composables/useColorMode'
import { useCommandPalette } from '@/composables/useCommandPalette'
import { COMMAND_PALETTE_UI } from '@/data/commandPalette'
import { WORKBENCH_NAV, WORKBENCH_UI } from '@/data/workbench'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Workbench-Shell' })

const ui = WORKBENCH_UI
const route = useRoute()
const router = useRouter()
const { currentUser, logout } = useAuth()
const { isDark, toggleColorMode } = useColorMode()
const { openPalette } = useCommandPalette()

/** 窄屏默认收起侧栏：首屏先给卡片，导航按需展开 */
const navOpen = ref(!window.matchMedia('(max-width: 900px)').matches)

const userInitial = computed(() => currentUser.value?.name.slice(0, 1) ?? '')

function onLogout(): void {
  logout()
  void router.push({ name: ROUTE_NAME.login })
}
</script>

<style scoped>
.wb {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100vh;
}

.wb--closed {
  grid-template-columns: minmax(0, 1fr);
}

.wb--closed .wb__side {
  display: none;
}

.wb__side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 14px;
  border-right: 1px solid var(--c-line);
  background: var(--c-surface-card);
  transition: background-color 0.25s ease;
}

.wb__brand {
  align-self: flex-start;
  padding: 6px 16px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-title);
  letter-spacing: -0.01em;
}

.wb__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wb__link {
  padding: 8px 12px;
  border-radius: var(--r-card);
  color: var(--c-ink-2);
  font-size: var(--fs-body);
  text-decoration: none;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.wb__link:hover {
  background: var(--c-accent-soft);
  color: var(--c-ink);
}

/* 选中项除底色外还加粗并换成深墨面：颜色之外留形状与字重两条线索 */
.wb__link.is-current {
  background: var(--c-dark);
  color: var(--c-on-dark);
  font-weight: 500;
}

.wb__note {
  margin-top: auto;
}

.wb__main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 16px clamp(12px, 2cqi, 24px) 28px;
  container-type: inline-size;
  container-name: wb;
}

.wb__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wb__spacer {
  flex: 1;
}

.wb__round,
.wb__search,
.wb__logout {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: var(--fs-label);
  white-space: nowrap;
  transition:
    color 0.16s ease,
    background-color 0.25s ease;
}

.wb__round {
  justify-content: center;
  width: 34px;
  padding: 0;
}

.wb__round:hover,
.wb__search:hover,
.wb__logout:hover {
  color: var(--c-ink);
}

.wb__round:focus-visible,
.wb__search:focus-visible,
.wb__logout:focus-visible,
.wb__link:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}

.wb__user {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-label);
  white-space: nowrap;
}

.wb__avatar {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--c-dark);
  color: var(--c-on-dark);
  font-size: 11px;
  font-weight: 600;
}

@media (max-width: 900px) {
  .wb {
    grid-template-columns: minmax(0, 1fr);
  }

  .wb__side {
    border-right: 0;
    border-bottom: 1px solid var(--c-line);
  }

  /* 窄屏顶栏收掉姓名，搜索、外观切换与退出都留在原位 */
  .wb__user-name {
    display: none;
  }
}
</style>
