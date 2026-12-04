/**
 * @Author: zlc
 * @Description: 工时口径溯源的同源契约 —— 面板里的合计 / 日均 / 环比 / 峰值必须与屏上数字、
 *               与 PROGRESS_DAYS 现算结果一致，且不得出现伪造的实时字段
 */
import { describe, expect, it } from 'vitest'
import {
  PROGRESS_DAYS,
  PROGRESS_DELTA,
  PROGRESS_INSIGHT,
  PROGRESS_PEAK,
  PROGRESS_PREV_TOTAL,
  PROGRESS_PROVENANCE,
  PROGRESS_WEEK_AVG,
} from '@/data/dashboard'

/* 与数据层同口径重算一遍：标签值（一位小数）求和，日均与环比都由它派生 */
const labelHours = PROGRESS_DAYS.map((day) => Number(day.hours.toFixed(1)))
const total = labelHours.reduce((sum, hours) => sum + hours, 0)
const avg = total / PROGRESS_DAYS.length
const delta = total - PROGRESS_PREV_TOTAL
const peak = Math.max(...labelHours)
const { items, shared } = PROGRESS_PROVENANCE

/** 屏上的环比带符号与百分号，还原成数值才能比 */
function toNumber(signed: string): number {
  return Number(signed.replace('−', '-').replace('%', ''))
}

describe('工时口径溯源', () => {
  it('面板数字与屏上数字同源，且屏上数字等于现算结果', () => {
    expect(items.total.value).toBe(PROGRESS_INSIGHT.total)
    expect(PROGRESS_INSIGHT.total).toBe(total.toFixed(1))

    expect(items.avg.value).toBe(PROGRESS_WEEK_AVG)
    expect(PROGRESS_WEEK_AVG).toBe(avg.toFixed(1))

    expect(items.delta.value).toBe(PROGRESS_DELTA.hours)
    expect(toNumber(PROGRESS_DELTA.hours)).toBeCloseTo(delta, 5)
    expect(toNumber(PROGRESS_DELTA.percent)).toBe(
      Math.round(Math.abs((delta / PROGRESS_PREV_TOTAL) * 100)),
    )

    expect(items.peak.value).toBe(PROGRESS_PEAK.hours)
    expect(PROGRESS_PEAK.hours).toBe(peak.toFixed(1))
    expect(PROGRESS_PEAK.day).toBe(`周${PROGRESS_DAYS[labelHours.indexOf(peak)].label}`)
  })

  it('每个数字的输入项都覆盖全部工作日，值与柱顶标签一致', () => {
    for (const item of Object.values(items)) {
      expect(item.inputs).toHaveLength(PROGRESS_DAYS.length)
      item.inputs.forEach((input, index) => {
        expect(input.label).toBe(`周${PROGRESS_DAYS[index].label}`)
        expect(Number.parseFloat(input.value)).toBe(labelHours[index])
      })
    }
  })

  it('计算式由输入项现拼，不写死', () => {
    const sum = labelHours.join(' + ')
    expect(items.total.formula).toBe(`${sum} = ${total.toFixed(1)}`)
    expect(items.avg.formula).toBe(`(${sum}) ÷ ${PROGRESS_DAYS.length} = ${avg.toFixed(1)}`)
    expect(items.delta.formula).toContain(
      `${PROGRESS_INSIGHT.total} − ${PROGRESS_PREV_TOTAL} = ${PROGRESS_DELTA.hours}`,
    )
    expect(items.peak.formula).toBe(`max(${labelHours.join(', ')}) = ${peak.toFixed(1)}`)
  })

  it('四个数字各带可访问名与口径说明', () => {
    expect(Object.keys(items).sort()).toEqual(['avg', 'delta', 'peak', 'total'])
    for (const item of Object.values(items)) {
      expect(item.ariaLabel).not.toBe('')
      expect(item.title).not.toBe('')
      expect(item.note).not.toBe('')
      expect(item.unit).not.toBe('')
    }
  })

  it('数据状态如实标注演示数据，不出现伪造的实时字段', () => {
    expect(shared.status).toContain('演示')
    const text = JSON.stringify(PROGRESS_PROVENANCE)
    expect(text).not.toMatch(/刷新于|更新于|同步于|刚刚|分钟前|小时前|\d{1,2}:\d{2}/)
  })
})
