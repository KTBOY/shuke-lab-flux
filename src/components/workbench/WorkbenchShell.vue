<!--
 * @Author: zlc
 * @Description: 工作台导航布局 —— 桌面是全高侧栏 + 主区两列，侧栏可收起；窄屏侧栏落到主区上方，可开可收。
 *               顶栏放当前用户、搜索（唤出外壳那一个命令面板）与外观切换；主区内容由默认插槽提供。
-->
<template>
  <div class="wb" :class="{ 'wb--closed': !navOpen }">
    <aside
      class="wb__side"
      :inert="!navOpen || undefined"
      :aria-hidden="navOpen ? undefined : 'true'"
    >
      <div class="wb__side-inner">
        <span class="wb__brand"><AppIcon name="disc" :size="22" />{{ ui.brand }}</span>

        <nav id="wb-nav" class="wb__nav" :aria-label="ui.pageTitle">
          <RouterLink
            v-for="item in WORKBENCH_NAV"
            :key="item.routeName"
            class="wb__link"
            :class="{ 'is-current': route.name === item.routeName }"
            :aria-current="route.name === item.routeName ? 'page' : undefined"
            :to="{ name: item.routeName }"
          >
            <AppIcon :name="item.icon" :size="16" />{{ item.label }}
          </RouterLink>
        </nav>
      </div>
    </aside>

    <div class="wb__main">
      <header class="wb__top">
        <button
          type="button"
          class="wb__round"
          :aria-expanded="navOpen"
          aria-controls="wb-nav"
          :aria-label="navOpen ? ui.navToggle : ui.navExpand"
          @click="toggleNav"
        >
          <AppIcon
            name="chevron-down"
            :size="14"
            class="wb__toggle-icon"
            :class="{ 'is-open': navOpen }"
          />
        </button>

        <strong class="wb__page">{{ pageTitle }}</strong>
        <button
          type="button"
          class="wb__search"
          :aria-label="COMMAND_PALETTE_UI.triggerAriaLabel"
          @click="openPalette"
        >
          <AppIcon name="search" :size="14" />
          <span>{{ ui.search }}</span>
        </button>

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

      <header v-if="subtitle" class="wb__heading">
        <div>
          <h1>{{ pageTitle }}</h1>
          <p class="label muted">{{ subtitle }}</p>
        </div>
        <nav v-if="$slots.modes" class="wb__modes" :aria-label="pageTitle">
          <slot name="modes" />
        </nav>
      </header>
      <slot />
    </div>
  </div>
</template>

<script lang="ts">
// 只在本次打开的工作台内记住桌面偏好，窄屏导航随路由收起。
let desktopOpen = true
</script>

<script setup lang="ts">
import { computed, ref, onScopeDispose } from 'vue'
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
interface Props {
  subtitle?: string
}
defineProps<Props>()
const pageTitle = computed(() => WORKBENCH_NAV.find((item) => item.routeName === route.name)?.label)
const router = useRouter()
const { currentUser, logout } = useAuth()
const { isDark, toggleColorMode } = useColorMode()
const { openPalette } = useCommandPalette()

/** 窄屏默认收起侧栏：首屏先给卡片，导航按需展开 */
const narrow = window.matchMedia('(max-width: 900px)')
const navOpen = ref(!narrow.matches && desktopOpen)
function toggleNav(): void {
  navOpen.value = !navOpen.value
  if (!narrow.matches) desktopOpen = navOpen.value
}

function syncNav(): void {
  navOpen.value = !narrow.matches && desktopOpen
}
narrow.addEventListener('change', syncNav)
onScopeDispose(() => narrow.removeEventListener('change', syncNav))

const userInitial = computed(() => currentUser.value?.name.slice(0, 1) ?? '')

function onLogout(): void {
  desktopOpen = true
  logout()
  void router.push({ name: ROUTE_NAME.login })
}
</script>

<style scoped>
.wb {
  --dur-state: 0.2s;
  --ease: ease;
  --wb-side-width: 216px;
  --dur-side: 0.3s;
  --ease-side: cubic-bezier(0.22, 0.61, 0.36, 1);
  display: grid;
  grid-template-columns: var(--wb-side-width) minmax(0, 1fr);
  min-height: 100vh;
  transition: grid-template-columns var(--dur-side) var(--ease-side);
}

/* 收成等列数轨道 0px，列宽才可插值；内容层固定宽度配合裁剪，避免收起时文字折行 */
.wb--closed {
  grid-template-columns: 0px minmax(0, 1fr);
}

.wb__side {
  min-width: 0;
  overflow: hidden;
  background: var(--c-surface);
  transition: opacity calc(var(--dur-side) * 0.8) var(--ease-side);
}

.wb__side-inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  width: var(--wb-side-width);
  height: 100%;
  padding: 18px 14px;
  border-right: 1px solid var(--c-line);
  transition:
    transform var(--dur-side) var(--ease-side),
    border-color var(--dur-side) var(--ease-side);
}

.wb--closed .wb__side {
  opacity: 0;
  pointer-events: none;
}

.wb--closed .wb__side-inner {
  transform: translateX(-18px);
  border-right-color: transparent;
}

.wb__brand,
.wb__link {
  display: flex;
  align-items: center;
  gap: 12px;
}

.wb__brand {
  padding: 0 12px 14px;
  border-bottom: 1px solid var(--c-line);
  font-size: var(--fs-title);
  font-weight: 600;
}

.wb__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wb__link {
  padding: 8px 12px;
  border-radius: var(--r-control);
  color: var(--c-ink-2);
  font-size: var(--fs-body);
  text-decoration: none;
  transition:
    background-color var(--dur-state) var(--ease),
    color var(--dur-state) var(--ease);
}

.wb__link:hover {
  background: color-mix(in srgb, var(--c-accent) 18%, var(--c-surface));
  color: var(--c-ink);
}

.wb__link.is-current {
  background: color-mix(in srgb, var(--c-accent) 18%, var(--c-surface));
  color: var(--c-ink);
  font-weight: 600;
  border-inline-start: 3px solid var(--c-accent-deep);
  padding-inline-start: 9px;
}

.wb__main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  /* 横向留白用断点固定值：视口单位在无头整页截图改视口时会偶发落回下限 */
  padding: 12px 24px 16px;
  container-type: inline-size;
  container-name: wb;
}

@media (max-width: 1200px) {
  .wb__main {
    padding-inline: 20px;
  }
}

@media (max-width: 900px) {
  .wb__main {
    padding-inline: 16px;
  }
}

@media (max-width: 620px) {
  .wb__main {
    padding-inline: 12px;
  }
}

.wb__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wb__page {
  margin-right: auto;
}
.wb__top .wb__search {
  width: clamp(90px, 20cqi, 226px);
  border-radius: var(--r-control);
  color: var(--c-ink-3);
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
  font-size: var(--fs-caption);
  white-space: nowrap;
  transition:
    color var(--dur-state) var(--ease),
    background-color var(--dur-state) var(--ease);
}

.wb__round {
  justify-content: center;
  width: 34px;
  padding: 0;
}

.wb__toggle-icon {
  transition: transform var(--dur-side) var(--ease-side);
}

.wb__toggle-icon.is-open {
  transform: rotate(180deg);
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
  border-radius: var(--r-pill);
  background: var(--c-dark);
  color: var(--c-on-dark);
  font-size: var(--fs-label);
  font-weight: 600;
}

@media (max-width: 900px) {
  /* 窄屏侧栏落在主区上方：用 0fr / 1fr 行高开合，内容层保留 min-height: 0 才收得干净 */
  .wb {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr auto;
    transition: grid-template-rows var(--dur-side) var(--ease-side);
  }

  .wb--closed {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 0fr auto;
  }

  .wb__side-inner {
    width: auto;
    height: auto;
    min-height: 0;
    padding: 18px 14px;
    border-right: 0;
    border-bottom: 1px solid var(--c-line);
  }

  .wb--closed .wb__side-inner {
    transform: translateY(-10px);
    border-bottom-color: transparent;
  }

  /* 窄屏顶栏收掉姓名，搜索、外观切换与退出都留在原位 */
  .wb__top .wb__search {
    margin-right: auto;
  }
  .wb__page,
  .wb__user-name {
    display: none;
  }
}

.wb__heading,
.wb__modes {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.wb__heading {
  justify-content: space-between;
}
.wb__heading h1 {
  font-size: var(--fs-metric);
  font-weight: 600;
}
.wb__modes {
  background: var(--c-line);
  padding: 3px;
  border-radius: var(--r-control);
  gap: 2px;
}
.wb__modes :slotted(a) {
  padding: 6px 12px;
  color: var(--c-ink-2);
  font-size: var(--fs-caption);
  text-decoration: none;
  border-radius: var(--r-control);
}
.wb__modes :slotted(a[aria-current]),
.wb__modes :slotted(a:hover) {
  background: var(--c-surface);
  color: var(--c-ink);
  box-shadow: var(--sd-panel);
}
</style>
