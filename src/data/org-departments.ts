export interface OrgDepartment {
  id: string
  name: string
  parent: string | null
  lead: string
  x: number
  y: number
}

export const ORGANIZATION: readonly OrgDepartment[] = [
  { id: 'studio', name: 'FLUX 工作室', parent: null, lead: 'zhou-mingyuan', x: 400, y: 46 },
  { id: 'platform', name: '平台组', parent: 'studio', lead: 'lin-xiaolu', x: 150, y: 140 },
  { id: 'operations', name: '内容运营组', parent: 'studio', lead: 'chen-jiahe', x: 400, y: 140 },
  { id: 'finance', name: '财务组', parent: 'studio', lead: 'gu-yizhou', x: 650, y: 140 },
  { id: 'systems', name: '系统运维', parent: 'platform', lead: 'he-junjie', x: 150, y: 246 },
  { id: 'editorial', name: '内容编辑', parent: 'operations', lead: 'su-qing', x: 325, y: 246 },
  { id: 'planning', name: '内容策划', parent: 'operations', lead: 'shen-jiayi', x: 500, y: 246 },
]

export const SEED_DEPARTMENTS: Readonly<Record<string, string>> = {
  'zhou-mingyuan': 'studio',
  'lin-xiaolu': 'platform',
  'he-junjie': 'systems',
  'chen-jiahe': 'operations',
  'han-zimo': 'operations',
  'wu-ruoxi': 'operations',
  'su-qing': 'editorial',
  'shen-jiayi': 'planning',
  'gu-yizhou': 'finance',
  'tang-wanting': 'finance',
  'luo-xiaoman': 'editorial',
  'zhao-yiming': 'platform',
  'zheng-kaiwen': 'planning',
}
