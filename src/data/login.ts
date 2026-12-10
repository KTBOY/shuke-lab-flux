/**
 * @Author: zlc
 * @Description: 登录页新增文案与演示验证码 —— 表单公共文案仍在 data/dashboard.ts 的 LOGIN_UI，
 *               这里只放本阶段新增的字段、状态与左栏信息；验证码是本地生成的演示挑战，
 *               不接后端：刷新或错码后换一张，比较时去空格且不分大小写。
 */

/** 登录动效阶段：一个状态驱动按钮变形、左栏轨迹与对勾，脚本只负责按序推进 */
export type LoginPhase = 'idle' | 'morphing' | 'connecting' | 'confirmed' | 'navigating'

/* ---------------- 表单新增文案 ---------------- */

export const LOGIN_FORM_UI = {
  captchaLabel: '验证码',
  captchaPlaceholder: '4 位字母数字',
  captchaRefresh: '换一张',
  captchaRefreshAriaLabel: '刷新验证码',
  captchaRequired: '验证码不能为空',
  captchaMismatch: '验证码不对，已换一张，请重新输入',
  rememberLabel: '记住登录状态',
  rememberHint: '不勾选则只在当前标签页内保持登录',
  submitting: '正在登录…',
  succeeded: '登录成功，正在进入工作台',
  navigateFailed: '进入工作台失败，请重试',
} as const

/* ---------------- 左栏文案 ---------------- */

export const LOGIN_VISUAL_UI = {
  clockCaption: '设备时间',
  trackCaption: '登录链路',
  statusTitle: '演示状态',
  /** 状态卡只写能对着代码核对的演示事实，不写营销话术 */
  statusRows: [
    { id: 'identity', label: '身份来源', value: '演示用户列表' },
    { id: 'session', label: '会话存储', value: '按记忆选项写入' },
    { id: 'landing', label: '登录落点', value: '登录工作台' },
  ],
  /** 各阶段对应的实时状态，aria-live 播报用 */
  phaseLabel: {
    idle: '待提交',
    morphing: '校验通过',
    connecting: '建立会话',
    confirmed: '登录成功',
    navigating: '进入工作台',
  },
} as const

/* ---------------- 演示验证码 ---------------- */

/** 去掉 0/O、1/I 这类易混字符，挑战文字要能被人一次读对 */
const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const CAPTCHA_LENGTH = 4

/** 生成一张新挑战；随机源可注入，基线截图靠固定随机源拿到同一张 */
export function createCaptcha(random: () => number = Math.random): string {
  let code = ''
  for (let index = 0; index < CAPTCHA_LENGTH; index += 1) {
    code += CAPTCHA_ALPHABET[Math.floor(random() * CAPTCHA_ALPHABET.length)]
  }
  return code
}

/** 输入与挑战的比较口径：去空格、大小写无关 */
export function isCaptchaMatch(challenge: string, input: string): boolean {
  return challenge.trim().toLowerCase() === input.trim().toLowerCase()
}
