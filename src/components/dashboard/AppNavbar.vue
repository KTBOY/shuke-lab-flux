<!--
 * @Author: zlc
 * @Description: 顶部导航栏 —— 品牌标识、主菜单胶囊组（选中项为滑动指示器）、设置下拉（个人链接）与用户操作
-->
<template>
  <nav class="nav">
    <span class="nav__brand">{{ BRAND }}</span>

    <div class="nav__menu-wrap" :data-at-start="atStart" :data-at-end="atEnd">
      <ul ref="menuRef" class="nav__menu" @scroll.passive="syncEdges">
        <li v-for="item in visibleNavItems" :key="item">
          <!-- 真跳转的项渲染成链接（才有中键/新窗口能力），高亮由当前路由决定 -->
          <RouterLink
            v-if="item === WORKBENCH_NAV_LABEL"
            class="nav__item"
            :class="{ 'is-active': item === activeLabel }"
            :aria-current="item === activeLabel ? 'page' : undefined"
            :data-label="item"
            :to="{ name: ROUTE_NAME.workbench }"
          >
            {{ item }}
          </RouterLink>

          <RouterLink
            v-else-if="item === COLOR_LAB_NAV_LABEL"
            class="nav__item"
            :class="{ 'is-active': item === activeLabel }"
            :aria-current="item === activeLabel ? 'page' : undefined"
            :data-label="item"
            :to="{ name: ROUTE_NAME.colorLab }"
          >
            {{ item }}
          </RouterLink>

          <RouterLink
            v-else-if="item === USERS_NAV_LABEL"
            class="nav__item"
            :class="{ 'is-active': item === activeLabel }"
            :aria-current="item === activeLabel ? 'page' : undefined"
            :data-label="item"
            :to="{ name: ROUTE_NAME.users }"
          >
            {{ item }}
          </RouterLink>

          <RouterLink
            v-else-if="item === PERMISSIONS_NAV_LABEL"
            class="nav__item"
            :class="{ 'is-active': item === activeLabel }"
            :aria-current="item === activeLabel ? 'page' : undefined"
            :data-label="item"
            :to="{ name: ROUTE_NAME.permissions }"
          >
            {{ item }}
          </RouterLink>

          <button
            v-else
            type="button"
            class="nav__item"
            :class="{ 'is-active': item === activeLabel }"
            :aria-current="item === activeLabel ? 'page' : undefined"
            :data-label="item"
            @click="onNavClick(item)"
          >
            {{ item }}
          </button>
        </li>

        <!-- 选中态由这块滑块承载，位置与尺寸按活动按钮实测写入内联样式 -->
        <li
          class="nav__thumb"
          :class="{ 'is-ready': isReady }"
          :style="thumbStyle"
          aria-hidden="true"
        ></li>
      </ul>

      <!-- 渐隐边：只在真的还能往那侧滚时出现，充当「这里还有内容」的唯一线索 -->
      <span class="nav__edge nav__edge--left" aria-hidden="true"></span>
      <span class="nav__edge nav__edge--right" aria-hidden="true"></span>
    </div>

    <div class="nav__actions">
      <button
        type="button"
        class="nav__search"
        :aria-label="COMMAND_PALETTE_UI.triggerAriaLabel"
        @click="openPalette"
      >
        <AppIcon name="search" :size="14" />
        <span class="nav__search-label">{{ COMMAND_PALETTE_UI.triggerLabel }}</span>
        <kbd class="nav__search-kbd">⌘K</kbd>
      </button>

      <div ref="linksWrap" class="nav__links">
        <button
          type="button"
          class="nav__setting"
          :aria-expanded="linksOpen"
          aria-haspopup="true"
          aria-controls="nav-links-panel"
          @click="linksOpen = !linksOpen"
        >
          <AppIcon name="gear" :size="15" />
          <span>{{ SETTING_LABEL }}</span>
        </button>

        <Transition name="panel">
          <div v-if="linksOpen" id="nav-links-panel" class="links">
            <p class="links__title">我的链接</p>
            <a
              v-for="link in AUTHOR.links"
              :key="link.href"
              class="links__item"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
              @click="linksOpen = false"
            >
              <AppIcon :name="link.icon" :size="15" class="links__icon" />
              <span class="links__meta">
                <strong class="links__label">{{ link.label }}</strong>
                <span class="links__hint">{{ link.hint }}</span>
              </span>
              <AppIcon name="external-link" :size="12" class="links__ext" />
            </a>
          </div>
        </Transition>
      </div>

      <button
        type="button"
        class="nav__round"
        aria-label="深色模式"
        :aria-pressed="isDark"
        @click="toggleColorMode"
      >
        <AppIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
      </button>
      <button type="button" class="nav__round" aria-label="通知">
        <AppIcon name="bell" :size="16" />
      </button>

      <!-- 用户区：已登录是头像+姓名的账号菜单（内含退出），未登录退化为去登录页的入口（实验室公开，顶栏在未登录时也会出现） -->
      <div ref="userWrap" class="nav__user">
        <template v-if="currentUser">
          <button
            type="button"
            class="nav__user-btn"
            :aria-expanded="userOpen"
            aria-haspopup="true"
            aria-controls="nav-user-panel"
            @click="userOpen = !userOpen"
          >
            <span class="nav__avatar" aria-hidden="true">{{ currentUser.name.slice(0, 1) }}</span>
            <span class="nav__user-name">{{ currentUser.name }}</span>
            <AppIcon name="chevron-down" :size="12" class="nav__user-caret" />
          </button>

          <Transition name="panel">
            <div v-if="userOpen" id="nav-user-panel" class="links nav__user-panel">
              <p class="links__title">{{ LOGIN_UI.accountMenuLabel }}</p>
              <p class="nav__user-meta">
                <strong class="nav__user-meta-name">{{ currentUser.name }}</strong>
                <span class="nav__user-meta-title">{{ currentUser.title }}</span>
              </p>
              <button type="button" class="links__item nav__logout" @click="onLogout">
                <AppIcon name="logout" :size="15" class="links__icon" />
                <span class="links__label">{{ LOGIN_UI.logout }}</span>
              </button>
            </div>
          </Transition>
        </template>

        <RouterLink v-else class="nav__login" :to="{ name: ROUTE_NAME.login }">
          {{ LOGIN_UI.navLogin }}
        </RouterLink>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref, watch } from 'vue'
import type { CSSProperties } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useAuth } from '@/composables/useAuth'
import { useColorMode } from '@/composables/useColorMode'
import { useCommandPalette } from '@/composables/useCommandPalette'
import { COMMAND_PALETTE_UI } from '@/data/commandPalette'
import {
  ACTIVE_NAV,
  AUTHOR,
  BRAND,
  COLOR_LAB_NAV_LABEL,
  HIDDEN_ENTRY_LABELS,
  LOGIN_UI,
  NAV_ITEMS,
  PERMISSIONS_NAV_LABEL,
  SETTING_LABEL,
  USERS_NAV_LABEL,
  WORKBENCH_NAV_LABEL,
} from '@/data/dashboard'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Dashboard-AppNavbar' })

const route = useRoute()
const router = useRouter()

/** 深浅模式与桥接主题正交：这里只管 data-theme，accent 仍归实验室主题 */
const { isDark, toggleColorMode } = useColorMode()

/** 登录态是模块级单例：用户区只读 currentUser 渲染，退出走 logout 后回登录页 */
const { currentUser, logout } = useAuth()
const userOpen = ref(false)
const userWrap = ref<HTMLElement | null>(null)

function onLogout(): void {
  userOpen.value = false
  logout()
  void router.push({ name: ROUTE_NAME.login })
}

/** 命令面板开关是模块级单例：胶囊只负责唤出，面板本体挂在 AppShell */
const { openPalette } = useCommandPalette()

const activeNav = ref<string>(ACTIVE_NAV)
const linksOpen = ref(false)
const linksWrap = ref<HTMLElement | null>(null)

/** 暂时隐藏的入口由数据层名单决定，这里只做过滤 */
const visibleNavItems = computed(() =>
  NAV_ITEMS.filter((item) => !HIDDEN_ENTRY_LABELS.includes(item)),
)

/** 实验室两项（Vue 版与旧版单文件）共用一个入口，工作台、用户管理与星图各自成项，高亮跟着路由走；其余是模板里的占位菜单 */
const activeLabel = computed(() => {
  if (route.name === ROUTE_NAME.colorLab || route.name === ROUTE_NAME.colorLabLegacy) {
    return COLOR_LAB_NAV_LABEL
  }
  if (route.name === ROUTE_NAME.workbench) return WORKBENCH_NAV_LABEL
  if (route.name === ROUTE_NAME.permissions) return PERMISSIONS_NAV_LABEL
  if (route.name === ROUTE_NAME.users) return USERS_NAV_LABEL
  return activeNav.value
})

const menuRef = ref<HTMLElement | null>(null)
const thumbStyle = ref<CSSProperties>({})
const isReady = ref(false)
/** 两侧渐隐的开关。初始全 true（= 不显示），装不下时由 syncEdges 翻成 false */
const atStart = ref(true)
const atEnd = ref(true)

let resizeObserver: ResizeObserver | null = null
let isDisposed = false

/**
 * @description 量一次活动项，把滑块摆到它的位置。用 rect 而非 offsetLeft 以保留小数、避免累计误差；
 * 叠加 scrollLeft 把视觉坐标换算成滚动内容内的布局坐标，窄屏横向滚动时滑块才会跟着内容一起走。
 */
function measureThumb(): void {
  const menu = menuRef.value
  if (!menu) return
  const item = menu.querySelector<HTMLElement>(`[data-label="${CSS.escape(activeLabel.value)}"]`)
  if (!item) return

  const box = item.getBoundingClientRect()
  const base = menu.getBoundingClientRect()
  thumbStyle.value = {
    transform: `translate3d(${box.left - base.left + menu.scrollLeft}px, ${box.top - base.top}px, 0)`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  }
  syncEdges()
}

/** 算两侧还有没有内容可滚。宽度变化也会走到这里（复用同一个 ResizeObserver） */
function syncEdges(): void {
  const menu = menuRef.value
  if (!menu) return
  const max = menu.scrollWidth - menu.clientWidth
  atStart.value = menu.scrollLeft <= 1
  atEnd.value = menu.scrollLeft >= max - 1
}

/** 切换菜单项时把活动项滚进视野，否则窄屏下滑块会停在看不见的地方 */
function revealActive(): void {
  const menu = menuRef.value
  if (!menu) return
  const item = menu.querySelector<HTMLElement>(`[data-label="${CSS.escape(activeLabel.value)}"]`)
  if (!item) return

  const viewStart = menu.scrollLeft
  const viewEnd = viewStart + menu.clientWidth
  if (item.offsetLeft < viewStart || item.offsetLeft + item.offsetWidth > viewEnd) {
    menu.scrollTo({
      left: Math.max(0, item.offsetLeft - (menu.clientWidth - item.offsetWidth) / 2),
      behavior: 'smooth',
    })
  }
}

/** 占位菜单没有对应页面，在实验室里点它等于要回仪表盘，否则看起来像点了没反应 */
function onNavClick(item: string): void {
  activeNav.value = item
  if (route.name !== ROUTE_NAME.dashboard) void router.push({ name: ROUTE_NAME.dashboard })
}

onMounted(() => {
  measureThumb()
  // 测量落地的下一帧才挂上过渡，否则首帧会从 x=0 飞入
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!isDisposed) isReady.value = true
    })
  })

  resizeObserver = new ResizeObserver(measureThumb)
  if (menuRef.value) resizeObserver.observe(menuRef.value)

  // Inter 异步加载完按钮宽度才会定型，字体就绪时补测一次
  void document.fonts.ready.then(() => {
    if (!isDisposed) measureThumb()
  })
})

watch(activeLabel, async () => {
  await nextTick()
  revealActive()
  measureThumb()
})

onScopeDispose(() => {
  isDisposed = true
  resizeObserver?.disconnect()
  resizeObserver = null
})

/** 下拉外点击或按 Esc 关闭（设置与账号两个下拉共用）；监听器随组件作用域销毁一起摘掉 */
function onPointerDown(event: PointerEvent): void {
  if (!linksWrap.value?.contains(event.target as Node)) linksOpen.value = false
  if (!userWrap.value?.contains(event.target as Node)) userOpen.value = false
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    linksOpen.value = false
    userOpen.value = false
  }
}

document.addEventListener('pointerdown', onPointerDown)
document.addEventListener('keydown', onKeyDown)

onScopeDispose(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.nav {
  /*
   * 三列网格而非 flex + auto 外边距：flex 下 margin-inline:auto 只能在「剩余空间」里居中，
   * 而品牌胶囊与操作区不等宽，菜单中心必然偏离视口中线；两侧 1fr 等分才天然居中。
   */
  display: grid;
  grid-template-columns: 1fr minmax(0, auto) 1fr;
  align-items: center;
  gap: 16px;
  height: 46px;
  padding: 0 10px;
  border-radius: var(--r-pill);
  background: var(--c-surface-warm);
  /* 深浅切换时玻璃面底色平滑过渡，与 base.css 的主要面过渡同拍 */
  transition: background-color 0.25s ease;
}

.nav__brand {
  display: grid;
  place-items: center;
  justify-self: start;
  height: 38px;
  padding: 0 22px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: 15px;
  letter-spacing: -0.01em;
  transition:
    background-color 0.25s ease,
    border-color 0.25s ease;
}

/* 菜单组在任何宽度下都只有一行，装不下就横向滚，绝不让文字在 46px 胶囊里换行被裁 */
.nav__menu-wrap {
  position: relative;
  min-width: 0;
}

.nav__menu {
  position: relative;
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 4px;
  overflow-x: auto;
  border-radius: var(--r-pill);
  background: var(--c-dark);
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.nav__menu::-webkit-scrollbar {
  display: none;
}

.nav__menu > li {
  position: relative;
  z-index: 1;
  flex: none;
}

/*
 * 渐隐边压在滚动内容之上，且只在还能往那一侧滚时出现：
 * 滚动条已隐藏，这是「这里还有菜单项」的唯一线索。
 */
.nav__edge {
  position: absolute;
  top: 4px;
  bottom: 4px;
  z-index: 2;
  width: 26px;
  border-radius: var(--r-pill);
  background: linear-gradient(90deg, var(--c-dark), transparent);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}

.nav__edge--left {
  left: 3px;
}

.nav__edge--right {
  right: 3px;
  background: linear-gradient(-90deg, var(--c-dark), transparent);
}

.nav__menu-wrap[data-at-start='false'] .nav__edge--left,
.nav__menu-wrap[data-at-end='false'] .nav__edge--right {
  opacity: 1;
}

/* 选中态滑块：位移与宽高由 JS 测量活动按钮后写入内联样式，压在文字层下方 */
.nav__menu > .nav__thumb {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  width: 0;
  height: 0;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  pointer-events: none;
}

/* 首帧不带过渡，测量落位后才挂上，避免滑块从左侧飞入 */
.nav__thumb.is-ready {
  transition:
    transform 0.34s cubic-bezier(0.33, 1, 0.68, 1),
    width 0.34s cubic-bezier(0.33, 1, 0.68, 1);
}

.nav__item {
  display: block;
  padding: 6px 15px;
  border-radius: var(--r-pill);
  color: #b5b5ba;
  font-size: var(--fs-mini);
  letter-spacing: 0.01em;
  white-space: nowrap;
  /* 同一规则也作用于链接形态的颜色实验室项，去掉浏览器默认下划线 */
  text-decoration: none;
  transition: color 0.16s ease;
}

/* 用隐藏的同文案加粗副本预留宽度：字重切换时按钮尺寸恒定，滑块才不会跟着抖动 */
.nav__item::after {
  content: attr(data-label);
  display: block;
  height: 0;
  overflow: hidden;
  visibility: hidden;
  font-weight: 500;
}

.nav__item:hover {
  color: var(--c-on-dark);
}

.nav__item.is-active {
  color: var(--c-ink);
  font-weight: 500;
}

.nav__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-self: end;
}

/* 命令面板入口胶囊：与设置按钮同高同面，右侧 kbd 是快捷键提示而非装饰 */
.nav__search {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 12px 0 14px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
  white-space: nowrap;
  transition:
    color 0.16s ease,
    background-color 0.25s ease;
}

.nav__search:hover {
  color: var(--c-ink);
}

.nav__search-kbd {
  padding: 1px 6px;
  border: 1px solid var(--c-line);
  border-radius: 6px;
  background: var(--c-canvas);
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
  letter-spacing: 0.03em;
}

.nav__links {
  position: relative;
}

.nav__setting {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 16px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-mini);
  white-space: nowrap;
  transition:
    color 0.16s ease,
    background-color 0.25s ease;
}

.nav__setting:hover,
.nav__setting[aria-expanded='true'] {
  color: var(--c-ink-2);
}

.nav__round {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--c-surface);
  color: var(--c-ink-2);
  transition:
    color 0.16s ease,
    transform 0.16s ease,
    background-color 0.25s ease;
}

.nav__round:hover {
  color: var(--c-ink);
  transform: translateY(-1px);
}

/* —— 用户区：账号菜单与未登录入口 —— */
.nav__user {
  position: relative;
}

.nav__user-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px 0 6px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-mini);
  white-space: nowrap;
  transition:
    color 0.16s ease,
    background-color 0.25s ease;
}

.nav__user-btn:hover {
  color: var(--c-ink-2);
}

/* 头像用深墨圆 + 浅字：与菜单深墨胶囊同语言，两种模式下都不变 */
.nav__avatar {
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

.nav__user-caret {
  color: var(--c-ink-4);
}

.nav__user-panel {
  width: 200px;
}

.nav__user-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 2px 8px 8px;
}

.nav__user-meta-name {
  font-size: 12.5px;
  font-weight: 500;
}

.nav__user-meta-title {
  font-size: 9.5px;
  color: var(--c-ink-3);
}

/* 退出行复用 links__item 的排版，只补按钮形态需要的整宽与左对齐 */
.nav__logout {
  width: 100%;
  text-align: left;
}

.nav__login {
  display: grid;
  place-items: center;
  height: 38px;
  padding: 0 16px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: inherit;
  font-size: var(--fs-mini);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.25s ease;
}

/* —— 设置下拉：个人链接 —— */
.links {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 20;
  width: 208px;
  padding: 8px;
  border: 1px solid var(--c-line);
  border-radius: 16px;
  background: var(--c-surface);
  box-shadow: 0 22px 44px -24px rgba(23, 23, 26, 0.55);
}

.links__title {
  padding: 4px 8px 8px;
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.links__item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 8px;
  border-radius: 11px;
  color: inherit;
  text-decoration: none;
  transition: background-color 0.16s ease;
}

.links__item:hover {
  background: var(--c-accent-soft);
}

.links__icon {
  color: var(--c-ink-2);
}

.links__meta {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.links__label {
  font-size: 11.5px;
  font-weight: 500;
}

.links__hint {
  font-size: 9px;
  color: var(--c-ink-3);
}

.links__ext {
  color: var(--c-ink-4);
}

.panel-enter-active,
.panel-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@container stage (max-width: 1080px) {
  .nav__item {
    padding: 6px 11px;
  }

  /* 中档先收快捷键徽标，保住「搜索」二字这个可读入口 */
  .nav__search-kbd {
    display: none;
  }

  /* 中档收姓名与箭头，只留头像圆，账号菜单照样可达 */
  .nav__user-name,
  .nav__user-caret {
    display: none;
  }

  .nav__user-btn {
    padding: 0 6px;
  }
}

@container stage (max-width: 720px) {
  .nav {
    /* 下面的 order 重排与「菜单独占一行」只有 flex 才成立，桌面档改成网格后这里要显式退回 flex */
    display: flex;
    flex-wrap: wrap;
    height: auto;
    gap: 8px;
    /* 换行后 nav 高度接近 90px，胶囊圆角会把子元素挤出背景，改成与内容高度匹配的卡片圆角 */
    padding: 8px;
    border-radius: var(--r-panel);
  }

  .nav__brand {
    order: 1;
    height: 34px;
    padding: 0 16px;
  }

  .nav__actions {
    order: 2;
  }

  /* 菜单组独占一行（横向滚动已在基础样式里统一处理） */
  .nav__menu-wrap {
    order: 3;
    width: 100%;
  }

  .nav__item {
    padding: 6px 13px;
  }

  .nav__setting {
    height: 34px;
  }

  /* 窄屏胶囊退化成与圆钮同尺寸的纯图标按钮，入口位置不变 */
  .nav__search {
    justify-content: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border-radius: 50%;
  }

  .nav__search-label {
    display: none;
  }

  .nav__round {
    width: 34px;
    height: 34px;
  }

  .nav__user-btn,
  .nav__login {
    height: 34px;
  }

  .nav__avatar {
    width: 24px;
    height: 24px;
  }
}
</style>
