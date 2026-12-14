<!--
 * @Author: zlc
 * @Description: 登录页 —— 独立顶层页（不套外壳）：左栏是 LoginVisual 的深墨网格与时钟，右侧表单选演示身份进入管理区。
 *               演示模式不装真鉴权（任意非空密码），口径在表单上方明示；提交后按钮收成光球、左栏节点连线、
 *               对勾描出，再统一提交会话并回跳。阶段只有一个状态（data-phase），动画全在 CSS。
-->
<template>
  <div class="login" :data-phase="phase" :style="motionStyle">
    <LoginVisual class="login__visual" :phase="phase" />

    <section class="login__form-side">
      <form class="login__form" novalidate @submit.prevent="onSubmit">
        <h1 class="login__title">{{ LOGIN_UI.title }}</h1>
        <p class="login__subtitle">{{ LOGIN_UI.subtitle }}</p>
        <p class="login__demo">{{ LOGIN_UI.demoHint }}</p>

        <div class="login__field">
          <label class="label" for="login-user">{{ LOGIN_UI.userLabel }}</label>
          <span class="login__control">
            <select
              id="login-user"
              ref="userSelectRef"
              v-model="selectedUserId"
              class="login__input"
              :disabled="phase !== 'idle'"
              :aria-invalid="Boolean(userError)"
              :aria-describedby="userError ? 'login-user-error' : undefined"
              @change="userError = ''"
            >
              <option value="" disabled>{{ LOGIN_UI.userPlaceholder }}</option>
              <option v-for="user in loginUsers" :key="user.id" :value="user.id">
                {{ user.name }} ·
                {{
                  rolesOfUser(user)
                    .map((role) => role.name)
                    .join(' / ')
                }}
              </option>
            </select>
            <AppIcon name="chevron-down" :size="14" class="login__control-icon" />
          </span>
          <p v-if="userError" id="login-user-error" class="login__error" role="alert">
            {{ userError }}
          </p>
          <div class="login__roles" :aria-hidden="!selectedUser">
            <template v-if="selectedUser">
              <span class="login__roles-label">{{ LOGIN_UI.rolesLabel }}</span>
              <span v-for="role in rolesOfUser(selectedUser)" :key="role.id" class="login__chip">
                {{ role.name }}
              </span>
            </template>
          </div>
        </div>

        <div class="login__field">
          <label class="label" for="login-password">{{ LOGIN_UI.passwordLabel }}</label>
          <input
            id="login-password"
            ref="passwordRef"
            v-model="password"
            type="password"
            class="login__input"
            :placeholder="LOGIN_UI.passwordPlaceholder"
            autocomplete="current-password"
            :disabled="phase !== 'idle'"
            :aria-invalid="Boolean(passwordError)"
            :aria-describedby="passwordError ? 'login-password-error' : undefined"
            @input="passwordError = ''"
          />
          <p v-if="passwordError" id="login-password-error" class="login__error" role="alert">
            {{ passwordError }}
          </p>
        </div>

        <div v-if="captchaEnabled" class="login__field">
          <label class="label" for="login-captcha">{{ form.captchaLabel }}</label>
          <div class="login__captcha">
            <input
              id="login-captcha"
              ref="captchaRef"
              v-model="captcha"
              type="text"
              class="login__input"
              :placeholder="form.captchaPlaceholder"
              autocomplete="off"
              :disabled="phase !== 'idle'"
              :aria-invalid="Boolean(captchaError)"
              :aria-describedby="captchaError ? 'login-captcha-error' : undefined"
              @input="captchaError = ''"
            />
            <span class="login__challenge tnum" aria-live="polite">{{ challenge }}</span>
            <button
              type="button"
              class="login__captcha-refresh"
              :aria-label="form.captchaRefreshAriaLabel"
              :disabled="phase !== 'idle'"
              @click="refreshCaptcha"
            >
              {{ form.captchaRefresh }}
            </button>
          </div>
          <p v-if="captchaError" id="login-captcha-error" class="login__error" role="alert">
            {{ captchaError }}
          </p>
        </div>

        <label class="login__remember">
          <input v-model="remember" type="checkbox" :disabled="phase !== 'idle'" />
          <span>{{ form.rememberLabel }}</span>
        </label>
        <p class="login__remember-hint">{{ form.rememberHint }}</p>

        <button
          type="submit"
          class="login__submit"
          :disabled="phase !== 'idle'"
          :aria-busy="phase !== 'idle'"
        >
          <span class="login__submit-label">{{ LOGIN_UI.submit }}</span>
          <span class="login__orb" aria-hidden="true"></span>
          <span class="login__ring" aria-hidden="true"></span>
          <svg
            class="login__check"
            viewBox="0 0 24 24"
            aria-hidden="true"
            @animationend="onCheckEnd"
          >
            <path class="login__check-path" pathLength="1" d="M5.5 12.8 10.2 17.5 18.5 7" />
          </svg>
        </button>

        <p class="login__status" role="status" aria-live="polite">{{ statusText }}</p>

        <button
          type="button"
          class="login__quick"
          :disabled="phase !== 'idle'"
          @click="onQuickEntry"
        >
          {{ LOGIN_UI.quickEntry }}
        </button>
        <p class="login__quick-hint">{{ LOGIN_UI.quickEntryHint }}</p>

        <RouterLink class="login__to-lab" :to="{ name: ROUTE_NAME.colorLab }">
          {{ LOGIN_UI.toColorLab }}
        </RouterLink>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import LoginVisual from '@/components/login/LoginVisual.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import {
  DEMO_LOGIN_USER_ID,
  POST_LOGIN_FALLBACK,
  resolvePostLoginTarget,
  useAuth,
} from '@/composables/useAuth'
import { LOGIN_UI } from '@/data/dashboard'
import { LOGIN_FORM_UI, createCaptcha, isCaptchaMatch } from '@/data/login'
import { isDemoCaptchaEnabled } from '@/data/console-settings'
import type { LoginPhase } from '@/data/login'
import { permissionUsers, getPermissionUser, rolesOfUser } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Login-View' })

/** 三段表演的时长（毫秒）：收圆 → 节点连线 → 对勾；与 CSS 里的 --dur-* 同口径 */
const MORPH_MS = 360
const CONNECT_MS = 425
const CHECK_MS = 300
const HOLD_MS = 150
const motionStyle = {
  '--dur-morph': MORPH_MS + 'ms',
  '--dur-connect': CONNECT_MS + 'ms',
  '--dur-check': CHECK_MS + 'ms',
}

const route = useRoute()
const router = useRouter()
const { loginAs, logout } = useAuth()
const form = LOGIN_FORM_UI

const selectedUserId = ref('')
const password = ref('')
const captcha = ref('')
const captchaEnabled = isDemoCaptchaEnabled()
const challenge = ref(createCaptcha())
const remember = ref(true)
const userError = ref('')
const passwordError = ref('')
const captchaError = ref('')
const statusError = ref('')
const phase = ref<LoginPhase>('idle')

/** 本次提交的目标身份与记忆选项：动画期间只记不提交，导航前统一落会话 */
interface PendingSubmit {
  userId: string
  remember: boolean
}

const pending = shallowRef<PendingSubmit | null>(null)

const userSelectRef = ref<HTMLSelectElement | null>(null)
const passwordRef = ref<HTMLInputElement | null>(null)
const captchaRef = ref<HTMLInputElement | null>(null)

const loginUsers = computed(() => permissionUsers.value.filter((user) => user.status === 'enabled'))
const selectedUser = computed(() => getPermissionUser(selectedUserId.value) ?? null)

const statusText = computed(() => {
  if (statusError.value) return statusError.value
  if (phase.value === 'idle') return ''
  return phase.value === 'confirmed' || phase.value === 'navigating'
    ? form.succeeded
    : form.submitting
})

/* 阶段推进的定时器必须随组件销毁摘掉：离开页面后既不该再提交，也不该再往回跳 */
const timers: number[] = []
let navigating = false
let disposed = false

function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms))
}

function clearTimers(): void {
  timers.forEach((id) => window.clearTimeout(id))
  timers.length = 0
}

onScopeDispose(() => {
  disposed = true
  clearTimers()
  /* 动画期间离开：这次尚未完成的提交直接丢弃 */
  pending.value = null
})

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function target(): string {
  return resolvePostLoginTarget(route.query.redirect)
}

/** 默认落点是工作台：动效期间先把它的 chunk 拉下来，切页时不再空等 */
function preload(path: string): void {
  if (!path.startsWith(POST_LOGIN_FALLBACK)) return
  void import('@/views/WorkbenchView.vue')
}

function refreshCaptcha(): void {
  challenge.value = createCaptcha()
  captcha.value = ''
  captchaError.value = ''
}

function rollback(): void {
  logout()
  pending.value = null
  navigating = false
  phase.value = 'idle'
  statusError.value = form.navigateFailed
}

/** 对勾画完（或兜底定时器到点）才提交会话并回跳；重复触发只生效一次 */
async function commitAndNavigate(): Promise<void> {
  const submit = pending.value
  if (!submit || navigating || disposed) return
  navigating = true
  clearTimers()
  phase.value = 'navigating'

  if (!loginAs(submit.userId, { remember: submit.remember })) {
    rollback()
    return
  }

  try {
    const failure = await router.replace(target())
    if (disposed) return
    /* 路由没确认、页面还停在登录页：清掉这次提交的会话，表单解锁可重试 */
    if (failure || router.currentRoute.value.name === ROUTE_NAME.login) rollback()
  } catch {
    if (!disposed) rollback()
  }
}

function onCheckEnd(event: AnimationEvent): void {
  if (!(event.target instanceof Element)) return
  if (!event.target.classList.contains('login__check-path')) return
  if (phase.value === 'confirmed') later(() => void commitAndNavigate(), HOLD_MS)
}

/** 登录的统一出口：记下提交，按阶段推进（减动效直接落终态），最后回跳 redirect 或工作台 */
function startLogin(userId: string, rememberOption: boolean): void {
  if (phase.value !== 'idle') return
  pending.value = { userId, remember: rememberOption }
  statusError.value = ''
  preload(target())

  if (prefersReducedMotion()) {
    phase.value = 'confirmed'
    void commitAndNavigate()
    return
  }

  phase.value = 'morphing'
  later(() => (phase.value = 'connecting'), MORPH_MS)
  later(() => (phase.value = 'confirmed'), MORPH_MS + CONNECT_MS)
  later(() => void commitAndNavigate(), MORPH_MS + CONNECT_MS + CHECK_MS + HOLD_MS + 90)
}

function onSubmit(): void {
  if (phase.value !== 'idle') return

  const filled = captcha.value.trim() !== ''
  const matched = filled && isCaptchaMatch(challenge.value, captcha.value)
  userError.value = selectedUserId.value ? '' : LOGIN_UI.userRequired
  passwordError.value = password.value.trim() === '' ? LOGIN_UI.passwordRequired : ''

  /* 按账号 → 密码 → 验证码的顺序定位第一个错误字段 */
  if (userError.value) {
    userSelectRef.value?.focus()
    return
  }
  if (passwordError.value) {
    passwordRef.value?.focus()
    return
  }
  if (captchaEnabled && !filled) {
    captchaError.value = form.captchaRequired
    captchaRef.value?.focus()
    return
  }
  if (captchaEnabled && !matched) {
    /* 错码后换一张：旧挑战作废，输入清空，提示写在换图之后 */
    refreshCaptcha()
    captchaError.value = form.captchaMismatch
    captchaRef.value?.focus()
    return
  }

  startLogin(selectedUserId.value, remember.value)
}

/** 一键体验：默认演示用户直接进，不校验密码与验证码，动效与正式登录共用同一条序列 */
function onQuickEntry(): void {
  const demoUserId =
    loginUsers.value.find((user) => user.id === DEMO_LOGIN_USER_ID)?.id ?? loginUsers.value[0]?.id
  if (!demoUserId) return
  selectedUserId.value = demoUserId
  userError.value = ''
  passwordError.value = ''
  captchaError.value = ''
  startLogin(demoUserId, remember.value)
}
</script>

<style scoped>
.login {
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
  --ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
  --dur-login-feedback: 0.18s;
  display: grid;
  grid-template-columns: minmax(0, 1.36fr) minmax(420px, 1fr);
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--c-canvas);
}

/* —— 右侧表单面：全程令牌，深色模式下自动换深面 —— */
.login__form-side {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  padding: 18px 24px;
  animation: rise-in 0.5s var(--ease-out) 0.08s backwards;
}

.login__form {
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: min(446px, 100%);
  padding: 24px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--r-panel);
  box-shadow: var(--sd-panel);
  min-width: 0;
}

.login__title {
  font-size: var(--fs-metric);
  font-weight: 600;
  letter-spacing: -0.02em;
}

.login__subtitle {
  color: var(--c-ink-3);
  font-size: var(--fs-body);
}

/* 演示口径横幅：中性面 + 边线，深浅两套下都可读（不用 accent-soft，深色下会与字色撞） */
.login__demo {
  padding: 9px 13px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-card);
  background: var(--c-surface-card);
  color: var(--c-ink-2);
  font-size: var(--fs-label);
  line-height: 1.55;
}

.login__field .label {
  font-size: var(--fs-caption);
}
.login__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.login__control {
  position: relative;
  display: block;
}

.login__control-icon {
  position: absolute;
  top: 50%;
  right: 14px;
  transform: translateY(-50%);
  color: var(--c-ink-3);
  pointer-events: none;
}

.login__input {
  width: 100%;
  height: 46px;
  padding: 0 14px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  background: var(--c-canvas);
  color: var(--c-ink);
  font: inherit;
  font-size: var(--fs-body);
  transition:
    border-color 0.16s ease,
    background-color 0.25s ease;
}

select.login__input {
  padding-right: 40px;
  appearance: none;
  cursor: pointer;
}

.login__input:focus-visible {
  border-color: var(--c-accent-deep);
  outline: none;
  box-shadow: 0 0 0 3px var(--c-accent-soft);
}

/* 错误文案口径与用户管理弹窗一致：令牌里没有红色档，用 ink + 加粗承担警示 */
.login__error {
  color: var(--c-ink);
  font-size: var(--fs-mini);
  font-weight: 500;
}

.login__roles {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 25px;
}

.login__roles-label {
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
}

.login__chip {
  padding: 3px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-mini);
  white-space: nowrap;
}

/* —— 验证码：输入框 + 挑战文字 + 换一张，三者同一行 —— */
.login__captcha {
  display: flex;
  align-items: center;
  gap: 8px;
}

.login__captcha .login__input {
  flex: 1;
  min-width: 0;
}

.login__challenge {
  flex: none;
  padding: 0 12px;
  height: 46px;
  display: grid;
  place-items: center;
  border: 1px dashed var(--c-line-dash);
  border-radius: var(--r-card);
  background: var(--c-surface-card);
  font-size: var(--fs-title);
  font-weight: 600;
  letter-spacing: 0.18em;
  user-select: none;
}

.login__captcha-refresh {
  flex: none;
  height: 46px;
  padding: 0 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-card);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  transition: border-color 0.16s ease;
}

.login__captcha-refresh:not(:disabled):hover,
.login__quick:not(:disabled):hover {
  border-color: var(--c-ink-4);
}

.login__remember input {
  accent-color: var(--c-dark);
}
.login__remember {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-body);
}

.login__remember-hint {
  margin-top: -8px;
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
}

/*
 * 登录按钮动效：整宽胶囊先收成 48px 圆（宽度过渡 + 弹簧曲线），文案淡出、中心亮起光球；
 * 轨迹与节点由阶段点亮，对勾以 dashoffset 生长画出，停留一拍后由脚本跳转。
 * 序列时长与脚本里的定时器同口径。
 */
.login__submit {
  position: relative;
  align-self: center;
  width: 100%;
  height: 48px;
  margin-top: 4px;
  border-radius: var(--r-pill);
  background: var(--c-dark);
  color: var(--c-on-dark);
  font-size: var(--fs-body);
  font-weight: 500;
  transition:
    width var(--dur-morph) var(--ease-spring),
    background-color 0.25s ease;
}

.login__submit:not(:disabled):hover {
  background: var(--c-dark-2);
}

.login__submit:disabled {
  cursor: default;
}

.login__submit:focus-visible {
  outline: 2px solid var(--c-accent-deep);
  outline-offset: 2px;
}

/* 非空闲阶段只有四种，写成 :not(idle) 省掉四份选择器列表 */
.login:not([data-phase='idle']) .login__submit {
  width: 48px;
}

.login__submit-label {
  transition: opacity 0.16s ease;
}

.login:not([data-phase='idle']) .login__submit-label {
  opacity: 0;
}

.login__orb {
  position: absolute;
  inset: 0;
  width: 24px;
  height: 24px;
  margin: auto;
  border-radius: var(--r-pill);
  background: radial-gradient(
    circle at 38% 34%,
    var(--c-on-dark),
    var(--c-accent) 52%,
    var(--c-accent-deep)
  );
  box-shadow: var(--sd-orb);
  opacity: 0;
  transform: scale(0.45);
  transition:
    opacity var(--dur-login-feedback) var(--ease-out),
    transform var(--dur-morph) var(--ease-spring);
}

.login:is([data-phase='morphing'], [data-phase='connecting']) .login__orb {
  opacity: 1;
  transform: scale(1);
}

.login[data-phase='connecting'] .login__orb {
  transform: scale(0.72);
}

.login__ring {
  position: absolute;
  inset: 4px;
  border: 1px solid var(--c-accent);
  border-radius: var(--r-pill);
  opacity: 0;
  pointer-events: none;
}

.login[data-phase='connecting'] .login__ring {
  animation: login-wave var(--dur-connect) var(--ease-out) both;
}

.login__check {
  position: absolute;
  inset: 0;
  width: 22px;
  height: 22px;
  margin: auto;
  opacity: 0;
  transition: opacity 0.12s ease;
}

.login__check-path {
  fill: none;
  stroke: var(--c-on-dark);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.login:is([data-phase='confirmed'], [data-phase='navigating']) .login__check {
  opacity: 1;
}

.login:is([data-phase='confirmed'], [data-phase='navigating']) .login__check-path {
  animation: check-draw var(--dur-check) var(--ease-out) both;
}

/*
 * 深色下主按钮反转：--c-dark 与深色画布几乎同色，整颗按钮会沉进背景里，
 * 改用 on-dark 作底、dark 作字与对勾。注意 :global 必须整段包住选择器——
 * 只包 :root 段时编译器会把后面的类名吞掉、规则落到根元素上（星图那批踩过同款坑）。
 */
:global(:root[data-theme='dark'] .login__submit) {
  background: var(--c-on-dark);
  color: var(--c-dark);
}

:global(:root[data-theme='dark'] .login__submit:not(:disabled):hover) {
  background: var(--c-ink-2);
}

:global(:root[data-theme='dark'] .login__check-path) {
  stroke: var(--c-dark);
}

.login__status {
  min-height: 18px;
  color: var(--c-ink-2);
  font-size: var(--fs-mini);
  text-align: center;
}

.login__quick {
  height: 44px;
  border: 1px solid var(--c-line-dash);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  font-size: var(--fs-body);
  transition:
    border-color 0.16s ease,
    background-color 0.25s ease;
}

.login__quick:disabled,
.login__input:disabled,
.login__captcha-refresh:disabled {
  opacity: 0.6;
  cursor: default;
}

.login__quick-hint {
  margin-top: -6px;
  color: var(--c-ink-3);
  font-size: var(--fs-mini);
  text-align: center;
}

.login__to-lab {
  margin-top: 6px;
  color: var(--c-ink-3);
  font-size: var(--fs-label);
  text-align: center;
  text-decoration: none;
  transition: color 0.16s ease;
}

.login__to-lab:hover {
  color: var(--c-ink);
  text-decoration: underline;
}

@keyframes check-draw {
  from {
    stroke-dashoffset: 1;
  }

  to {
    stroke-dashoffset: 0;
  }
}

@keyframes login-wave {
  0% {
    opacity: 0;
    transform: scale(0.62);
  }
  28% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: scale(1.72);
  }
}

@media (max-width: 900px) {
  .login {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr auto;
  }

  .login__form {
    padding: 16px;
  }
  .login__form-side {
    order: -1;
    place-items: center;
    padding: 24px 16px 20px;
  }
}
</style>
