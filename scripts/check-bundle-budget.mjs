#!/usr/bin/env node
/**
 * 包体预算断言：构建产物超预算就以非零码退出，接在 npm run build 末尾当门禁。
 * 口径只量 JS 与 CSS（gzip level 9），字体与图片不计入——它们换不动 3D / 玻璃拟态这类改动。
 * 2026-12-11 增加审计日志、组织图和配置工具的懒加载路由，总量预算随页面范围调整。
 * 2026-12-14 工作台接入日程卡、操作量图改用 sk-chart-duo，总量预算随工作台范围调整。
 * 2026-12-15 新增 AppSelect 基础下拉并替换全部原生 select、补充侧栏收起动画，预算随基础组件与过渡样式调整。
 * 单文件上限继续约束入口与共享依赖，避免把管理页面代码推入首页首包。
 * 用法：npm run budget:check   （需先 npm run build）
 */
import { readdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const DIST = resolve(ROOT, 'dist')

const KIB = 1024
const BUDGET = {
  // 用户工作室与角色矩阵加入后实测约 152 KiB JS、32.7 KiB CSS。
  jsTotalGzip: 153 * KIB,
  jsChunkGzip: 85 * KIB,
  // 操作日志小票含窄屏排版，实测 33.4 KiB。
  cssTotalGzip: 33.5 * KIB,
}

async function collect(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await collect(full)))
    else if (/\.(js|css)$/.test(entry.name)) files.push(full)
  }
  return files
}

async function main() {
  if (!existsSync(DIST)) {
    console.error('没有 dist/，先跑 npm run build')
    process.exit(1)
  }

  const files = await collect(DIST)
  const entries = []
  for (const file of files) {
    const raw = await readFile(file)
    entries.push({
      name: relative(DIST, file).replace(/\\/g, '/'),
      ext: file.endsWith('.css') ? 'css' : 'js',
      raw: raw.length,
      gzip: gzipSync(raw, { level: 9 }).length,
    })
  }

  const sum = (ext) => entries.filter((e) => e.ext === ext).reduce((total, e) => total + e.gzip, 0)
  const jsTotal = sum('js')
  const cssTotal = sum('css')
  const largestJs = entries.filter((e) => e.ext === 'js').sort((a, b) => b.gzip - a.gzip)[0]

  const checks = [
    { label: 'JS 总计 gzip', value: jsTotal, budget: BUDGET.jsTotalGzip },
    {
      label: `最大 JS chunk gzip（${largestJs?.name ?? '无'}）`,
      value: largestJs?.gzip ?? 0,
      budget: BUDGET.jsChunkGzip,
    },
    { label: 'CSS 总计 gzip', value: cssTotal, budget: BUDGET.cssTotalGzip },
  ]

  for (const check of checks) {
    const ratio = ((check.value / check.budget) * 100).toFixed(1)
    console.log(
      `${check.label.padEnd(46)} ${(check.value / KIB).toFixed(1).padStart(7)} / ${(check.budget / KIB).toFixed(0).padStart(4)} KiB  ${ratio.padStart(5)}%`,
    )
  }

  const over = checks.filter((check) => check.value > check.budget)
  if (over.length > 0) {
    console.error(`\n超出包体预算：${over.map((check) => check.label).join('、')}`)
    process.exit(1)
  }
  console.log('\n包体预算通过')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
