/**
 * @Author: zlc
 * @Description: 屏上数字的口径归属守卫 —— sourced 必须指向真实存在的溯源项，decorative 必须写明原因；
 *               实时读数在数据层只留占位符，金额在屏上行与口径面板之间对得平
 */
import { describe, expect, it } from 'vitest'
import {
  ACCORDION_ITEMS,
  COMPENSATION_PROVENANCE,
  INSIGHT_CARD,
  INSIGHT_PROVENANCE,
  KPI_STATS,
  ONBOARDING_CARD,
  ONBOARDING_PROVENANCE,
  ONBOARDING_TASKS,
  PROVENANCE_GROUPS,
  STAT_BARS,
  TIME_TRACKER_CARD,
  TIMER_PROVENANCE,
  resolveProvenance,
} from '@/data/dashboard'
import type { MetricOrigin, ProvenanceItem, ProvenanceShared } from '@/data/dashboard'

type SourcedOrigin = Extract<MetricOrigin, { kind: 'sourced' }>
type DecorativeOrigin = Extract<MetricOrigin, { kind: 'decorative' }>

/** 把五组溯源摊平成运行时可查的表：类型层已保证 group/item 成对合法，这里只做存在性兜底 */
const GROUPS: Record<string, { shared: ProvenanceShared; items: Record<string, ProvenanceItem> }> =
  PROVENANCE_GROUPS

interface OriginRef {
  where: string
  origin: MetricOrigin
}

/** 数据层里所有带 origin 的位置，一次收齐 */
function collectOrigins(): OriginRef[] {
  const refs: OriginRef[] = []
  for (const bar of STAT_BARS) {
    refs.push({ where: `STAT_BARS/${bar.label}`, origin: bar.origin })
  }
  for (const stat of KPI_STATS) {
    refs.push({ where: `KPI_STATS/${stat.label}/value`, origin: stat.origins.value })
    refs.push({ where: `KPI_STATS/${stat.label}/delta`, origin: stat.origins.delta })
    refs.push({ where: `KPI_STATS/${stat.label}/trend`, origin: stat.origins.trend })
  }
  for (const panel of ACCORDION_ITEMS) {
    for (const row of panel.rows) {
      refs.push({ where: `ACCORDION_ITEMS/${panel.key}/${row.label}`, origin: row.origin })
    }
  }
  refs.push({ where: 'TIME_TRACKER_CARD/elapsed', origin: TIME_TRACKER_CARD.origins.elapsed })
  refs.push({ where: 'TIME_TRACKER_CARD/target', origin: TIME_TRACKER_CARD.origins.target })
  for (const bar of ONBOARDING_CARD.bars) {
    refs.push({ where: `ONBOARDING_CARD/${bar.tag}`, origin: bar.origin })
  }
  refs.push({ where: 'ONBOARDING_CARD/footer', origin: ONBOARDING_CARD.footerOrigin })
  refs.push({ where: 'ONBOARDING_TASKS/restChip', origin: ONBOARDING_TASKS.restChipOrigin })
  refs.push({ where: 'ONBOARDING_TASKS/count', origin: ONBOARDING_TASKS.countOrigin })
  for (const fact of INSIGHT_CARD.facts) {
    refs.push({ where: `INSIGHT_CARD/${fact.label}`, origin: fact.origin })
  }
  return refs
}

function sourcedOrigins(): { where: string; origin: SourcedOrigin }[] {
  return collectOrigins().filter(
    (ref): ref is { where: string; origin: SourcedOrigin } => ref.origin.kind === 'sourced',
  )
}

function decorativeOrigins(): { where: string; origin: DecorativeOrigin }[] {
  return collectOrigins().filter(
    (ref): ref is { where: string; origin: DecorativeOrigin } => ref.origin.kind === 'decorative',
  )
}

function yuan(value: string): number {
  return Number(value.replace(/[^\d]/g, ''))
}

function percentIn(label: string): number {
  const matched = /(\d+)%/.exec(label)
  return matched ? Number(matched[1]) : Number.NaN
}

describe('数字口径归属', () => {
  it('每个 sourced 口径都指向真实存在的溯源项，且该项有输入项', () => {
    const sourced = sourcedOrigins()
    expect(sourced.length).toBeGreaterThan(0)
    for (const { where, origin } of sourced) {
      const item = GROUPS[origin.group]?.items[origin.item]
      expect(item, `${where} → ${origin.group}/${origin.item}`).toBeDefined()
      expect(item?.inputs.length, `${where} 的输入项`).toBeGreaterThan(0)
    }
  })

  it('装饰性数值都写明原因，不留空串', () => {
    const decorative = decorativeOrigins()
    expect(decorative.length).toBeGreaterThan(0)
    for (const { where, origin } of decorative) {
      expect(origin.reason.trim(), where).not.toBe('')
      expect(resolveProvenance(origin), where).toBeNull()
    }
  })

  it('sourced 口径能解析成触发器要的那一项', () => {
    for (const { where, origin } of sourcedOrigins()) {
      const resolved = resolveProvenance(origin)
      expect(resolved, where).not.toBeNull()
      expect(resolved?.item.ariaLabel, where).not.toBe('')
      expect(resolved?.shared.trigger, where).not.toBe('')
    }
  })

  it('溯源项字段齐全：可访问名、标题、数值、说明、计算式、输入项', () => {
    for (const [groupId, group] of Object.entries(GROUPS)) {
      for (const [itemId, item] of Object.entries(group.items)) {
        const where = `${groupId}/${itemId}`
        expect(item.ariaLabel, where).not.toBe('')
        expect(item.title, where).not.toBe('')
        expect(item.value, where).not.toBe('')
        expect(item.note, where).not.toBe('')
        expect(item.formula, where).not.toBe('')
        expect(item.inputs.length, where).toBeGreaterThan(0)
        for (const input of item.inputs) {
          expect(input.label, where).not.toBe('')
          expect(input.value, where).not.toBe('')
        }
      }
    }
  })

  it('四组溯源的每一项都被屏上数字引用（工时卡由 PROGRESS_* 常量直接驱动，见 dashboard-provenance）', () => {
    const referenced = new Set(
      sourcedOrigins().map(({ origin }) => `${origin.group}/${origin.item}`),
    )
    for (const groupId of ['onboarding', 'timer', 'insight', 'compensation']) {
      for (const itemId of Object.keys(GROUPS[groupId].items)) {
        const where = `${groupId}/${itemId}`
        expect(referenced.has(where), `${where} 没有被任何数字引用`).toBe(true)
      }
    }
  })

  it('实时读数在数据层只留占位符，不存会过期的快照', () => {
    expect(ONBOARDING_PROVENANCE.items.rate.value).toBe('{rate}%')
    expect(ONBOARDING_PROVENANCE.items.rate.formula).toContain('{done}')
    expect(ONBOARDING_PROVENANCE.items.rest.value).toBe('{rest}')
    expect(
      ONBOARDING_PROVENANCE.items.rate.inputs.every((input) => input.value === '{state}'),
    ).toBe(true)

    expect(TIMER_PROVENANCE.items.elapsed.value).toBe('{elapsed}')
    expect(TIMER_PROVENANCE.items.target.value).toBe('{target}')
    expect(TIMER_PROVENANCE.items.target.formula).toContain('{rate}')
    expect(TIMER_PROVENANCE.items.elapsed.inputs.some((input) => input.value === '{state}')).toBe(
      true,
    )

    expect(INSIGHT_PROVENANCE.items.taskRate.value).toBe('{taskRate}%')
  })

  it('薪酬屏上行与口径面板对得上：应发减个人养老金等于实发', () => {
    const pension = ACCORDION_ITEMS.find((panel) => panel.key === 'pension')?.rows ?? []
    const salary = ACCORDION_ITEMS.find((panel) => panel.key === 'compensation')?.rows ?? []
    expect(pension).toHaveLength(3)
    expect(salary).toHaveLength(4)

    const base = yuan(pension[0].value)
    const employer = yuan(pension[1].value)
    const personal = yuan(pension[2].value)
    expect(base).toBe(24000)
    expect(Math.round((base * percentIn(pension[1].label)) / 100)).toBe(employer)
    expect(Math.round((base * percentIn(pension[2].label)) / 100)).toBe(personal)
    expect(employer).toBe(3840)
    expect(personal).toBe(1920)

    const gross = yuan(salary[0].value) + yuan(salary[1].value) + yuan(salary[2].value)
    const net = yuan(salary[3].value)
    expect(gross - personal).toBe(net)
    expect(net).toBe(22080)

    expect(COMPENSATION_PROVENANCE.items.pensionEmployer.value).toBe(pension[1].value)
    expect(COMPENSATION_PROVENANCE.items.pensionPersonal.value).toBe(pension[2].value)
    expect(COMPENSATION_PROVENANCE.items.salaryNet.value).toBe(salary[3].value)
  })

  it('每组数据状态都如实标注演示数据，不出现伪造的实时字段', () => {
    for (const [groupId, group] of Object.entries(GROUPS)) {
      expect(group.shared.status, groupId).toContain('演示')
      expect(group.shared.status, groupId).not.toMatch(
        /刷新于|更新于|同步于|刚刚|分钟前|小时前|\d{1,2}:\d{2}/,
      )
    }
  })
})
