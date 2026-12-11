<!--
 * @Author: zlc
 * @Description: 全站外壳 —— 渐变画布、常驻顶部导航、路由出口与页脚署名，三个页面共用同一层容器
-->
<template>
  <div class="stage">
    <main class="shell" :class="{ 'shell--bare': isWorkbench }">
      <AppNavbar v-if="!isWorkbench" />

      <div class="shell__body">
        <RouterView v-slot="{ Component, route: currentRoute }">
          <component :is="Component" :key="currentRoute.name" />
        </RouterView>
      </div>

      <footer v-if="!isWorkbench" class="foot">
        <div class="foot__stack">
          <ul class="chips">
            <li v-for="tech in TECH_STACK" :key="tech" class="chips__item">{{ tech }}</li>
          </ul>
          <p class="foot__note">{{ STACK_NOTE }}</p>
        </div>

        <div class="foot__credits">
          <span>© {{ AUTHOR.year }} {{ AUTHOR.name }}</span>
          <span class="foot__links">
            <a
              v-for="link in AUTHOR.links"
              :key="link.href"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ link.hint }}
            </a>
          </span>
        </div>
      </footer>
    </main>

    <!-- 命令面板挂外壳层一次、全站可用；本体 Teleport 到 body，这里只是挂载点 -->
    <CommandPalette />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import CommandPalette from '@/components/command/CommandPalette.vue'
import AppNavbar from '@/components/dashboard/AppNavbar.vue'
import { AUTHOR, STACK_NOTE, TECH_STACK } from '@/data/dashboard'

defineOptions({ name: 'App-Shell' })

const route = useRoute()

/** 工作台自带全高侧栏与顶栏：外壳收起导航与页脚，只留路由出口与全站唯一的命令面板 */
const isWorkbench = computed(() => route.meta.workbenchShell === true)
</script>

<style scoped>
.stage {
  display: grid;
  /* 不显式声明列的话，隐式 auto 列会按 max-content 撑开，窄屏下整块内容溢出视口 */
  grid-template-columns: minmax(0, 1fr);
  min-height: 100vh;
  background: var(--c-canvas);
  /* 深浅切换时画布底色平滑过渡，与 base.css 的主要面过渡同拍 */
  transition: background-color 0.25s ease;
  container-type: inline-size;
  container-name: stage;
}

.shell {
  /* 平铺暖白画布：氛围渐变锚在视口上，内容不足一屏时下半屏会露出高饱和色块，故整层改实色 */
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  padding: clamp(8px, 1.4cqi, 14px);
  background: var(--c-canvas);
  transition: background-color 0.25s ease;
}

.shell__body {
  /* 内容不足一屏时把视口余量吃在这里，页脚才不会悬在中间 */
  flex: 1 0 auto;
  padding: 0 clamp(4px, 1.2cqi, 12px);
}

/* 工作台自己就是全高两栏：外壳让出全部内边距，也不再给路由出口加入场位移 */
.shell--bare {
  padding: 0;
}

.shell--bare .shell__body {
  padding: 0;
}

.foot {
  margin-top: clamp(12px, 2cqi, 20px);
}

.foot__stack {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding-bottom: 12px;
}

/* 借导航胶囊的外形，但不给底色与投影：静态标签不该长得像可点按钮 */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chips__item {
  padding: 3px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  font-size: var(--fs-mini);
  letter-spacing: 0.01em;
  color: var(--c-ink-2);
}

.foot__note {
  margin: 0;
  font-size: var(--fs-mini);
  color: var(--c-ink-3);
}

.foot__credits {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--c-line);
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.foot__links {
  display: flex;
  gap: 14px;
}

.foot__credits a {
  color: inherit;
  text-decoration: none;
  transition: color 0.16s ease;
}

.foot__credits a:hover {
  color: var(--c-ink);
  text-decoration: underline;
}

/*
 * 外壳三件套的入场节奏：导航先立起来，路由出口随后，署名最后。
 * 页面内部内容的错峰由各 view 自己管，切路由时才不会去重排外壳的动画。
 */
.shell > * {
  animation: rise-in 0.5s cubic-bezier(0.2, 0.7, 0.3, 1) backwards;
}

.shell > :nth-child(1) {
  animation-delay: 0.02s;
}

.shell > :nth-child(3) {
  animation-delay: 0.46s;
}

/* 工作台的入场由它自己的卡片错峰负责，外壳这层只保留路由出口 */
.shell--bare > * {
  animation: none;
}
</style>
