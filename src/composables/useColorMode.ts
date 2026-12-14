import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'

/**
 * @Author: zlc
 * @Description: 深浅色模式状态 —— 与 useDashboardTheme 并列的模块级单例，两者正交：
 *               桥接主题改 --c-accent 家族（根元素内联变量），本模块只切根元素的
 *               data-theme 属性，深色取值全在 tokens.css 的 [data-theme='dark'] 令牌套里，
 *               这里不写任何色值。localStorage 只存用户手动选过的模式；首次无记录时
 *               按系统偏好决定默认值且不落盘，系统偏好变了下次进来仍跟随。
 */

export type ColorMode = 'light' | 'dark'
export type ColorPreference = ColorMode | 'system'

/** 持久化键：只存模式字符串，取值口径见 ColorMode */
export const COLOR_MODE_STORAGE_KEY = 'crestio-color-mode'

const colorMode = ref<ColorMode>('light')
const preference = ref<ColorPreference>('system')
/** 每次实际切换自增一，供图表这类「setup 时读一次令牌」的消费者订阅重建（与 themeVersion 同款） */
const colorModeVersion = ref(0)

const isDark = computed(() => colorMode.value === 'dark')

/* localStorage 在个别环境（双击 dist 直开等）会抛错，处理口径与 useDashboardTheme 一致：读写各裹一层 */
function readStoredColorMode(): ColorMode | null {
  try {
    const value = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function writeStoredColorMode(mode: ColorPreference): boolean {
  try {
    if (mode === 'system') window.localStorage.removeItem(COLOR_MODE_STORAGE_KEY)
    else window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode)
    return true
  } catch {
    return false
  }
}

function systemPreferredMode(): ColorMode {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export interface UseColorMode {
  /** 当前模式，默认浅色（restoreColorMode 跑过后才是恢复/系统决定的值） */
  colorMode: Ref<ColorMode>
  preference: ComputedRef<ColorPreference>
  /** 是否深色，模板里判图标与 aria-pressed 用 */
  isDark: ComputedRef<boolean>
  /** 模式版本号，每次实际切换自增 */
  colorModeVersion: Ref<number>
  /** 手动切换到指定模式：写 data-theme 属性 + 落盘 + 版本自增；已是该模式则什么都不做 */
  setColorMode: (mode: ColorMode) => void
  setColorPreference: (mode: ColorPreference) => boolean
  updateSystemPreference: (dark: boolean) => void
  /** 在深浅之间翻转 */
  toggleColorMode: () => void
  /** 启动时恢复：有持久化记录用记录，没有按系统偏好（且不落盘）；返回最终生效的模式 */
  restoreColorMode: () => ColorMode
}

export function useColorMode(): UseColorMode {
  function applyMode(mode: ColorMode): void {
    colorMode.value = mode
    /* 浅色是 :root 默认套，摘掉属性即可，不留 data-theme='light' 的半吊子状态 */
    if (mode === 'dark') document.documentElement.setAttribute('data-theme', 'dark')
    else document.documentElement.removeAttribute('data-theme')
    colorModeVersion.value += 1
  }

  function setColorMode(mode: ColorMode): void {
    setColorPreference(mode)
  }

  function setColorPreference(mode: ColorPreference): boolean {
    if (mode === preference.value) return true
    preference.value = mode
    const persisted = writeStoredColorMode(mode)
    const resolved = mode === 'system' ? systemPreferredMode() : mode
    if (resolved !== colorMode.value) applyMode(resolved)
    return persisted
  }

  function updateSystemPreference(dark: boolean): void {
    if (preference.value !== 'system') return
    const mode = dark ? 'dark' : 'light'
    if (mode !== colorMode.value) applyMode(mode)
  }

  function toggleColorMode(): void {
    setColorMode(isDark.value ? 'light' : 'dark')
  }

  function restoreColorMode(): ColorMode {
    const stored = readStoredColorMode()
    preference.value = stored ?? 'system'
    const mode = stored ?? systemPreferredMode()
    if (stored || mode !== colorMode.value) applyMode(mode)
    return colorMode.value
  }

  return {
    colorMode,
    preference: computed(() => preference.value),
    isDark,
    colorModeVersion,
    setColorMode,
    setColorPreference,
    updateSystemPreference,
    toggleColorMode,
    restoreColorMode,
  }
}
