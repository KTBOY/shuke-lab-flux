<!--
 * @Author: zlc
 * @Description: 未知地址提供返回工作台的入口。
-->
<template>
  <div class="not-found">
    <p class="not-found__code">{{ NOT_FOUND_UI.code }}</p>

    <h1 class="not-found__title">{{ NOT_FOUND_UI.title }}</h1>
    <p class="not-found__desc">{{ NOT_FOUND_UI.desc }}</p>

    <div class="not-found__actions">
      <RouterLink class="pill" :to="{ name: ROUTE_NAME.workbench }">
        <span>{{ NOT_FOUND_UI.toWorkbench }}</span>
        <AppIcon name="arrow-up-right" :size="12" class="pill__icon" />
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
import { NOT_FOUND_UI } from '@/data/dashboard'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'NotFound-View' })
</script>

<style scoped>
.not-found {
  /* 外壳由 AppShell 提供，这里只作为内容层：整页居中收束，与其他视图同一纵向留白 */
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  margin: clamp(14px, 2.6cqi, 24px) 0 clamp(18px, 3cqi, 30px);
  text-align: center;
}

.not-found__code {
  font-size: clamp(72px, 15cqi, 132px);
  font-weight: 300;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--c-ink);
}

.not-found__title {
  margin-top: clamp(10px, 1.8cqi, 16px);
  font-size: clamp(20px, 3.6cqi, var(--fs-kpi));
  font-weight: 300;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.not-found__desc {
  margin-top: 8px;
  color: var(--c-ink-2);
}

.not-found__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: clamp(20px, 3.4cqi, 32px);
}

.pill {
  display: flex;
  align-items: center;
  gap: 7px;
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

.pill:hover {
  color: var(--c-ink);
  border-color: var(--c-line-dash);
  transform: translateY(-1px);
}

.pill:active {
  transform: translateY(0);
}

.pill__icon {
  color: var(--c-ink-3);
}

.pill:hover .pill__icon {
  color: var(--c-ink);
}

.pill:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}

/* 状态码、说明与回程入口依次显示 */
.not-found > * {
  animation: rise-in 0.5s cubic-bezier(0.2, 0.7, 0.3, 1) backwards;
}

.not-found > :nth-child(2) {
  animation-delay: 0.08s;
}

.not-found > :nth-child(3) {
  animation-delay: 0.14s;
}

.not-found > :nth-child(4) {
  animation-delay: 0.22s;
}
</style>
