import type { ColorPreference } from '@/composables/useColorMode'

export const APPEARANCES: readonly { id: ColorPreference; label: string }[] = [
  { id: 'light', label: '浅色' },
  { id: 'dark', label: '深色' },
  { id: 'system', label: '跟随系统' },
]

export const DICTIONARY_GROUPS = [
  {
    id: 'account_status',
    label: '账号状态',
    items: [
      { id: 'active', label: '正常', enabled: true },
      { id: 'disabled', label: '停用', enabled: true },
    ],
  },
  {
    id: 'audit_result',
    label: '操作结果',
    items: [
      { id: 'success', label: '成功', enabled: true },
      { id: 'failed', label: '失败', enabled: true },
    ],
  },
  {
    id: 'content_state',
    label: '内容阶段',
    items: [
      { id: 'draft', label: '草稿', enabled: true },
      { id: 'review', label: '待审', enabled: true },
      { id: 'published', label: '已发布', enabled: true },
    ],
  },
]

export interface DictionaryEdit {
  id: string
  label: string
  enabled: boolean
}

export interface DictionaryGroup {
  id: string
  label: string
  items: DictionaryEdit[]
}

export const SETTINGS_UI = {
  dictionaryHint: '按分组编辑显示名称和启用状态。',
  current: '当前生效',
  entries: '项',
  reset: '已放弃更改',
  description: '管理本浏览器里的演示偏好与全站主题。',
  theme: '主题与外观',
  defaultTheme: '默认配色',
  openLab: '调整配色',
  closeLab: '收起',
  appearance: '默认外观',
  captcha: '演示登录验证码',
  captchaHint: '保存后在下次打开演示登录时生效。',
  on: '启用',
  off: '停用',
  account: '演示账号',
  passwordHint: '演示账号接受任意非空密码。',
  changes: '项未保存',
  diff: '查看差异',
  discard: '放弃',
  save: '保存更改',
  saved: '已保存',
  sessionOnly: '浏览器存储不可用，部分更改仅在本次会话生效。',
  collection: '字典样本',
  table: '字典表格',
  value: '显示名称',
  identifier: '条目编码',
  duplicate: '同组条目的显示名称须非空且唯一。',
  codeDescription: '输入字段名和类型，生成包含表格及录入表单的 Vue 组件。',
  fields: '字段名',
  invalidFields:
    '填 1–8 个不重复的英文字段，例如 name:text, amount:number, active:boolean, due:date。',
  codeSample: '生成的 Vue 组件',
  download: '下载 Vue 文件',
}

const CAPTCHA_KEY = 'flux-console-captcha-v1'
const DICTIONARY_KEY = 'flux-console-dictionary-v1'
let captchaOverride: boolean | undefined
let dictionaryOverride: DictionaryGroup[] | undefined

export function isDemoCaptchaEnabled(): boolean {
  if (captchaOverride !== undefined) return captchaOverride
  try {
    return localStorage.getItem(CAPTCHA_KEY) !== 'off'
  } catch {
    return true
  }
}

export function saveDemoCaptcha(enabled: boolean): boolean {
  captchaOverride = enabled
  try {
    localStorage.setItem(CAPTCHA_KEY, enabled ? 'on' : 'off')
    return true
  } catch {
    return false
  }
}

function readDictionaryEdits(): DictionaryGroup[] {
  if (dictionaryOverride) return dictionaryOverride
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DICTIONARY_KEY) ?? 'null')
    if (!Array.isArray(saved)) return []
    return saved.filter((group): group is DictionaryGroup => {
      return (
        typeof group?.id === 'string' &&
        typeof group.label === 'string' &&
        Array.isArray(group.items) &&
        group.items.every((item: unknown) => {
          const row = item as Partial<DictionaryEdit> | null
          return (
            typeof row?.id === 'string' &&
            typeof row.label === 'string' &&
            typeof row.enabled === 'boolean'
          )
        }) &&
        validDictionary(group.items)
      )
    })
  } catch {
    return []
  }
}

export function loadDictionary(): DictionaryGroup[] {
  const saved = readDictionaryEdits()
  return DICTIONARY_GROUPS.map((group) => {
    const matches = saved.filter((entry) => entry.id === group.id)
    const rows = matches.length === 1 ? matches[0].items : []
    const items = group.items.map((item) => {
      const match = rows.find((row) => row.id === item.id)
      return match
        ? { id: item.id, label: match.label.trim(), enabled: match.enabled }
        : { ...item }
    })
    // 部分存档与新增默认项合并后仍需校验，不能带入重名或重复编码。
    const valid = new Set(rows.map((row) => row.id)).size === rows.length && validDictionary(items)
    return { ...group, items: valid ? items : group.items.map((item) => ({ ...item })) }
  })
}

export function validDictionary(items: readonly DictionaryEdit[]): boolean {
  const labels = items.map((item) => item.label.trim())
  return (
    labels.length > 0 &&
    labels.every((label) => label.length > 0 && label.length <= 30) &&
    new Set(labels).size === items.length
  )
}

export function saveDictionary(groups: DictionaryGroup[]): boolean {
  if (!groups.length || groups.some((group) => !validDictionary(group.items))) return false
  dictionaryOverride = groups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, label: item.label.trim() })),
  }))
  try {
    localStorage.setItem(DICTIONARY_KEY, JSON.stringify(dictionaryOverride))
    return true
  } catch {
    return false
  }
}

export function createVueExample(rawFields: string): string | null {
  const fields = rawFields
    .split(/[,，]/)
    .map((field) =>
      /^([a-zA-Z][a-zA-Z0-9_]*)(?:\s*:\s*(text|number|boolean|date))?$/.exec(field.trim()),
    )
  if (
    fields.length > 8 ||
    fields.some((field) => !field) ||
    new Set(fields.map((field) => field?.[1])).size !== fields.length
  )
    return null
  const schema = Object.fromEntries(fields.map((field) => [field?.[1], field?.[2] ?? 'text']))

  return [
    '<script setup lang="ts">',
    "import { ref } from 'vue'",
    '',
    'const schema = ' + JSON.stringify(schema) + ' as const',
    'type Field = keyof typeof schema',
    'type Row = { [K in Field]: typeof schema[K] extends "number" ? number : typeof schema[K] extends "boolean" ? boolean : string }',
    'const fields = Object.keys(schema) as Field[]',
    "const defaults = { text: '', number: 0, boolean: false, date: '' }",
    'const newRow = () => Object.fromEntries(fields.map((field) => [field, defaults[schema[field]]])) as Row',
    'const draft = ref(newRow())',
    'const rows = ref<Row[]>([])',
    'function addRow() {',
    '  rows.value.push({ ...draft.value })',
    '  draft.value = newRow()',
    '}',
    '</script>',
    '',
    '<template>',
    '  <form @submit.prevent="addRow">',
    '    <label v-for="field in fields" :key="field">',
    '      {{ field }}',
    '      <input v-if="schema[field] === \'boolean\'" v-model="draft[field]" type="checkbox" />',
    '      <input v-else v-model="draft[field]" :type="schema[field]" required />',
    '    </label>',
    '    <button type="submit">添加</button>',
    '  </form>',
    '  <table>',
    '    <thead><tr><th v-for="field in fields" :key="field" scope="col">{{ field }}</th></tr></thead>',
    '    <tbody><tr v-for="(row, index) in rows" :key="index"><td v-for="field in fields" :key="field">{{ row[field] }}</td></tr></tbody>',
    '  </table>',
    '</template>',
    '',
    '<style scoped>',
    'button { background: var(--c-accent, Canvas); color: var(--c-accent-on, CanvasText); }',
    '</style>',
    '',
  ].join('\n')
}
