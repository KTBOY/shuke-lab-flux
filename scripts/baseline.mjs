#!/usr/bin/env node
/**
 * 基线截图：无头 Edge + CDP 截图，Node 内置 fetch / WebSocket 直连，不引入任何依赖。
 * 用法：
 *   npm run baseline                                   自起 vite preview，输出 .qoder/tmp/baseline
 *   BASE_URL=http://127.0.0.1:4173 npm run baseline   复用已在跑的服务
 *   OUT_DIR=.qoder/tmp/baseline-2 npm run baseline    换目录（跑两次比对 sha256 用）
 * 可复现口径：模拟 prefers-reduced-motion 让入场动画与数字滚动直接落终态、FLUX 胶囊走静态帧，
 * 用新文档初始化脚本冻结 Date.now 与 Math.random（登录页的随机验证码、左栏时钟与工作台问候读的是设备时间），
 * 再等网络静默与字体就绪后才截，并连拍到相邻两张逐字节一致（图表库的动画不吃减弱动效）；
 * 每个镜头另起一个全新浏览器实例，避免上一镜头留下的合成器与栅格缓存影响这一镜头的文字抗锯齿。
 * 同一台机器重复跑应得到逐字节相同的 PNG。
 * 冻结只发生在基线脚本里，生产页面照常读设备时间、照常生成新的验证码。
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const OUT_DIR = resolve(ROOT, process.env.OUT_DIR ?? '.qoder/tmp/baseline')

/* 与 src/composables 里三个持久化键保持一致；改键名时这里要一起改 */
const AUTH_KEY = 'crestio-auth-user'
const COLOR_MODE_KEY = 'crestio-color-mode'
const THEME_KEY = 'crestio-theme'
const DEMO_USER = 'zhou-mingyuan'

const DEFAULT_VIEWPORT = { width: 1440, height: 900 }

/** 冻结时刻：样本锚点当天的上午十点，问候日期与左栏时钟因此与样本同期 */
const FROZEN_NOW = Date.parse('2026-12-10T10:00:00+08:00')

/** 冻结时钟与随机数：登录页的验证码、左栏时钟与工作台问候都读设备时间，不冻结就没有可比的 sha256 */
const FREEZE_SOURCE = `(() => {
  const frozen = ${FROZEN_NOW};
  Date.now = () => frozen;
  let seed = 20261210;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
})();`

/* 旧版单文件页 public/flux/index.html 不入基线：它无条件跑 rAF 且初相位随机，冻结文件又不能改 */
const SHOTS = [
  { name: 'settings-theme', hash: '#/settings', auth: true, expandTheme: true },
  {
    name: 'settings-theme-narrow',
    hash: '#/settings',
    auth: true,
    expandTheme: true,
    viewport: { width: 390, height: 844 },
  },
  { name: 'dashboard', hash: '#/dashboard', auth: true },
  { name: 'dashboard-dark', hash: '#/dashboard', auth: true, mode: 'dark' },
  {
    name: 'dashboard-narrow',
    hash: '#/dashboard',
    auth: true,
    viewport: { width: 900, height: 1200 },
  },
  { name: 'workbench', hash: '#/', auth: true },
  { name: 'workbench-dark', hash: '#/dashboard/workbench', auth: true, mode: 'dark' },
  {
    name: 'workbench-narrow',
    hash: '#/dashboard/workbench',
    auth: true,
    viewport: { width: 390, height: 844 },
  },
  { name: 'permissions', hash: '#/permissions', auth: true },
  { name: 'login-logs', hash: '#/login-logs', auth: true },
  { name: 'operation-logs', hash: '#/operation-logs', auth: true, mode: 'dark' },
  { name: 'departments', hash: '#/departments?department=editorial', auth: true, mode: 'dark' },
  { name: 'dictionary', hash: '#/dictionary', auth: true },
  { name: 'menu-topology', hash: '#/menus', auth: true, mode: 'dark' },
  { name: 'positions', hash: '#/positions', auth: true },
  { name: 'users', hash: '#/users', auth: true },
  { name: 'login', hash: '#/login', auth: false },
  { name: 'not-found', hash: '#/no-such-page', auth: false },
]

const READY_EXPRESSION = `(async () => {
  if (document.readyState !== 'complete') return false
  const app = document.querySelector('#app')
  if (!app || app.childElementCount === 0) return false
  // 工作台入场时的位移会临时撑高整页，等卡片归位后再取截图尺寸。
  if (app.querySelector('.wb-page__grid:not(.is-entered)')) return false
  await document.fonts.ready
  return document.visibilityState === 'visible' && document.fonts.status === 'loaded'
})()`

const QUIET_MS = 300
const SETTLE_TIMEOUT_MS = 30000
const STABLE_ATTEMPTS = 12
const STABLE_GAP_MS = 250
/**
 * 入场编排结束后卡片才退出合成层，退出前后各栅格一次、结果不同；
 * 两次跑基线落在哪一次取决于机器当时的快慢。留够编排时长再截，栅格状态就唯一了。
 */
const HOLD_AFTER_SETTLE_MS = 1500
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function findEdge() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean)
  const found = candidates.find((candidate) => existsSync(candidate))
  if (!found) throw new Error('找不到 msedge.exe，用 EDGE_PATH 指定路径')
  return found
}

function findFreePort() {
  return new Promise((done, fail) => {
    const server = createServer()
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => done(port))
    })
  })
}

async function waitForHttp(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      /* 服务还没起来，继续轮询 */
    }
    await sleep(200)
  }
  throw new Error(`等待 ${url} 超时`)
}

function connectCdp(wsUrl) {
  return new Promise((done, fail) => {
    const socket = new WebSocket(wsUrl)
    const pending = new Map()
    const listeners = new Map()
    let nextId = 0

    const api = {
      send(method, params = {}) {
        const id = ++nextId
        return new Promise((resolve, reject) => {
          pending.set(id, { resolve, reject, method })
          socket.send(JSON.stringify({ id, method, params }))
        })
      },
      on(method, handler) {
        const bucket = listeners.get(method) ?? []
        bucket.push(handler)
        listeners.set(method, bucket)
      },
      once(method, timeoutMs) {
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`${method} 超时`)), timeoutMs)
          const handler = (params) => {
            clearTimeout(timer)
            const bucket = listeners.get(method) ?? []
            listeners.set(
              method,
              bucket.filter((entry) => entry !== handler),
            )
            resolve(params)
          }
          api.on(method, handler)
        })
      },
      close() {
        socket.close()
      },
    }

    socket.addEventListener('open', () => done(api))
    socket.addEventListener('error', () => fail(new Error(`CDP 连接失败：${wsUrl}`)))
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id) {
        const entry = pending.get(message.id)
        if (!entry) return
        pending.delete(message.id)
        if (message.error) entry.reject(new Error(`${entry.method}：${message.error.message}`))
        else entry.resolve(message.result)
        return
      }
      for (const handler of listeners.get(message.method) ?? []) handler(message.params)
    })
  })
}

function seedSource(shot) {
  const entries = [
    [AUTH_KEY, shot.auth ? DEMO_USER : null],
    [COLOR_MODE_KEY, shot.mode ?? 'light'],
    [THEME_KEY, null],
  ]
  return [
    FREEZE_SOURCE,
    `try{for(const [k,v] of ${JSON.stringify(entries)}){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}}catch{}`,
  ].join('\n')
}

async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  if (exceptionDetails) throw new Error(`页面脚本异常：${exceptionDetails.text}`)
  return result.value
}

async function navigate(cdp, url) {
  const loaded = cdp.once('Page.loadEventFired', SETTLE_TIMEOUT_MS)
  await cdp.send('Page.navigate', { url })
  await loaded
}

async function settle(cdp, inflight) {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS
  let quietSince = Date.now()
  while (Date.now() < deadline) {
    if (inflight.size > 0) quietSince = Date.now()
    const ready = await evaluate(cdp, READY_EXPRESSION)
    if (ready && inflight.size === 0 && Date.now() - quietSince >= QUIET_MS) return
    await sleep(100)
  }
  throw new Error('页面未在超时内稳定')
}

async function capture(cdp) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  })
  const bytes = Buffer.from(data, 'base64')
  // PNG IHDR 的尺寸是实际输出，不能用请求的裁切尺寸代替。
  return { bytes, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

/**
 * 图表库的入场与激活动画不吃 prefers-reduced-motion，单次截图可能落在动画中途。
 * 连拍到相邻两张逐字节一致再落盘，基线才可复现；始终不稳定时退回最后一张并标记 stable=false。
 */
async function captureStable(cdp) {
  let previous = await capture(cdp)
  for (let attempt = 0; attempt < STABLE_ATTEMPTS; attempt += 1) {
    await sleep(STABLE_GAP_MS)
    const next = await capture(cdp)
    if (next.bytes.equals(previous.bytes)) return { ...next, stable: true }
    previous = next
  }
  return { ...previous, stable: false }
}

/**
 * 每个镜头起一个全新的浏览器实例：同一实例里连拍会带着上一镜头的合成器与栅格缓存，
 * 同一份构建两次跑基线时卡片区域的文字抗锯齿会飘，sha256 就对不上。
 */
async function launchBrowser(viewport) {
  const debugPort = await findFreePort()
  const profileDir = await mkdtemp(join(tmpdir(), 'flux-baseline-'))
  const edge = spawn(
    findEdge(),
    [
      '--headless=new',
      // 首次合成也用目标尺寸，防止慢启动时 dvh 和容器单位沿用默认小窗口。
      `--window-size=${viewport.width},${viewport.height}`,
      '--edge-skip-compat-layer-relaunch',
      '--disable-gpu',
      '--disable-partial-raster',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--force-device-scale-factor=1',
      /* 带 transform/opacity 动画的卡片会进合成层，合成层上 Chrome 退回灰度抗锯齿；
         同一份构建两次跑时卡片文字会在 LCD 与灰度之间摇摆，sha256 就对不上。统一关掉 LCD 文本。 */
      '--disable-lcd-text',
      '--remote-allow-origins=*',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ],
    { stdio: 'ignore', windowsHide: true },
  )
  const close = async () => {
    edge.kill()
    await rm(profileDir, { recursive: true, force: true }).catch(() => {})
  }

  try {
    let target = null
    const deadline = Date.now() + 30000
    while (!target && Date.now() < deadline) {
      try {
        const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
        const list = await response.json()
        target = list.find((entry) => entry.type === 'page') ?? null
      } catch {
        /* 浏览器还没起来，继续轮询 */
      }
      if (!target) await sleep(200)
    }
    if (!target) throw new Error('拿不到 Edge 页面目标')
    const cdp = await connectCdp(target.webSocketDebuggerUrl)
    return {
      cdp,
      close: async () => {
        // Windows 的 Edge 可能重新拉起浏览器，启动进程退出后仍需关闭实际持有页面的实例。
        await Promise.race([cdp.send('Browser.close').catch(() => {}), sleep(1000)])
        cdp.close()
        await close()
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true })

  let preview = null
  let baseUrl = process.env.BASE_URL
  if (!baseUrl) {
    const port = await findFreePort()
    baseUrl = `http://127.0.0.1:${port}`
    preview = spawn(
      process.execPath,
      [
        resolve(ROOT, 'node_modules/vite/bin/vite.js'),
        'preview',
        '--port',
        String(port),
        '--host',
        '127.0.0.1',
        '--strictPort',
      ],
      { cwd: ROOT, stdio: 'ignore', windowsHide: true },
    )
    await waitForHttp(baseUrl, 30000)
  }

  const results = []

  try {
    for (const shot of SHOTS) {
      const viewport = shot.viewport ?? DEFAULT_VIEWPORT
      const browser = await launchBrowser(viewport)
      const { cdp } = browser
      const inflight = new Set()
      const pageErrors = []

      try {
        await cdp.send('Page.enable')
        await cdp.send('Page.bringToFront')
        await cdp.send('Network.enable')
        await cdp.send('Runtime.enable')
        cdp.on('Network.requestWillBeSent', ({ requestId }) => inflight.add(requestId))
        cdp.on('Network.loadingFinished', ({ requestId }) => inflight.delete(requestId))
        cdp.on('Network.loadingFailed', ({ requestId }) => inflight.delete(requestId))
        cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
          pageErrors.push(exceptionDetails.exception?.description ?? exceptionDetails.text)
        })
        await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: seedSource(shot) })

        const mode = shot.mode ?? 'light'
        const metrics = {
          ...viewport,
          screenWidth: viewport.width,
          screenHeight: viewport.height,
          deviceScaleFactor: 1,
          mobile: false,
        }
        await cdp.send('Emulation.setDeviceMetricsOverride', metrics)
        await cdp.send('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-reduced-motion', value: 'reduce' },
            { name: 'prefers-color-scheme', value: mode },
          ],
        })

        await navigate(cdp, `${baseUrl}/${shot.hash}`)
        await settle(cdp, inflight)
        if (shot.expandTheme) {
          await evaluate(cdp, `document.querySelector('[aria-controls="settings-lab"]').click()`)
          await settle(cdp, inflight)
        }
        // 在页面布局完成后固定整页的可见区域，避免每次截图临时覆盖模拟视口，
        // 导致已有组件按浏览器初始窗口重算 vh、dvh 与容器单位。
        const { cssContentSize } = await cdp.send('Page.getLayoutMetrics')
        const area = {
          x: 0,
          y: 0,
          width: Math.ceil(cssContentSize.width),
          height: Math.ceil(cssContentSize.height),
          scale: 1,
        }
        await cdp.send('Emulation.setDeviceMetricsOverride', { ...metrics, viewport: area })
        await sleep(HOLD_AFTER_SETTLE_MS)
        const size = await evaluate(
          cdp,
          `(() => {
          const shell = document.querySelector('.wb')
          return [innerWidth, innerHeight, shell ? parseFloat(getComputedStyle(shell).minHeight) : innerHeight]
        })()`,
        )
        if (
          size[0] !== viewport.width ||
          size[1] !== viewport.height ||
          size[2] !== viewport.height
        ) {
          throw new Error(
            `${shot.name} 视口不符，预期 ${viewport.width}×${viewport.height}，实际 ${size[0]}×${size[1]}，外壳最小高度 ${size[2]}`,
          )
        }
        const { bytes, width, height, stable } = await captureStable(cdp)
        if (width !== area.width || height !== area.height) {
          throw new Error(
            `${shot.name} 截图不完整，预期 ${area.width}×${area.height}，实际 ${width}×${height}`,
          )
        }
        const file = `${shot.name}.png`
        await writeFile(join(OUT_DIR, file), bytes)
        const sha256 = createHash('sha256').update(bytes).digest('hex')
        const webgl = await evaluate(cdp, `!!document.createElement('canvas').getContext('webgl')`)
        results.push({
          name: shot.name,
          file,
          url: `/${shot.hash}`,
          mode,
          viewport,
          content: { width, height },
          bytes: bytes.length,
          sha256,
          stable,
          webgl,
          pageErrors: [...pageErrors],
        })
        console.log(
          `${shot.name.padEnd(18)} ${String(bytes.length).padStart(8)} B  ${width}x${height}  ${sha256.slice(0, 16)}  webgl=${webgl}  stable=${stable}  errors=${pageErrors.length}`,
        )
      } finally {
        await browser.close()
      }
    }

    await writeFile(
      join(OUT_DIR, 'manifest.json'),
      `${JSON.stringify({ baseUrl, shots: results }, null, 2)}\n`,
    )
    console.log(`\nmanifest: ${join(OUT_DIR, 'manifest.json')}`)
  } finally {
    preview?.kill()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
