/**
 * @Author: zlc
 * @Description: 五张卡的触发器接线 —— 有口径的数字才挂触发器，装饰性数值一个都不挂；
 *               面板里的实时读数跟着清单与计时器走，不留快照
 */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import DeviceAccordion from '@/components/dashboard/DeviceAccordion.vue'
import InsightCard from '@/components/dashboard/InsightCard.vue'
import OnboardingCard from '@/components/dashboard/OnboardingCard.vue'
import OnboardingTaskCard from '@/components/dashboard/OnboardingTaskCard.vue'
import TimeTrackerCard from '@/components/dashboard/TimeTrackerCard.vue'

let wrappers: { unmount: () => void }[] = []

afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount())
  wrappers = []
})

function mountCard(component: Parameters<typeof mount>[0]) {
  const mounted = mount(component, { attachTo: document.body })
  wrappers.push(mounted)
  return mounted
}

/** 展开第一个触发器，返回面板文本（去掉空白，便于断言相邻片段） */
async function openFirst(mounted: ReturnType<typeof mount>) {
  const trigger = mounted.get('button.prov__trigger')
  await trigger.trigger('click')
  const panel = document.getElementById(String(trigger.attributes('aria-controls')))
  return (panel?.textContent ?? '').replace(/\s+/g, '')
}

describe('口径触发器接线', () => {
  it('入职进度卡：完成率与待完成数各挂一个触发器，培训/评估两条装饰性分项不挂', async () => {
    const card = mountCard(OnboardingCard)
    const triggers = card.findAll('button.prov__trigger')
    expect(triggers).toHaveLength(2)
    expect(triggers.map((trigger) => trigger.attributes('aria-label'))).toEqual([
      '查看入职任务完成率的口径',
      '查看待完成任务数的口径',
    ])

    const rate = (card.get('.onboard__rate').text() ?? '').trim()
    const panelText = await openFirst(card)
    expect(panelText).toContain(rate)
    expect(panelText).not.toContain('{')
  })

  it('任务清单卡：待完成数与「已完成/总数」各挂一个深色触发器', async () => {
    const card = mountCard(OnboardingTaskCard)
    const triggers = card.findAll('button.prov__trigger')
    expect(triggers).toHaveLength(2)
    expect(triggers.every((trigger) => trigger.classes().includes('prov__trigger--dark'))).toBe(
      true,
    )

    const count = triggers[1]
    await count.trigger('click')
    const panel = document.getElementById(String(count.attributes('aria-controls')))
    expect((panel?.textContent ?? '').replace(/\s+/g, '')).toContain('2/5')
  })

  it('勾选任务后，面板里的读数跟着改（不留快照）', async () => {
    const card = mountCard(OnboardingTaskCard)
    const restTrigger = card.findAll('button.prov__trigger')[0]
    await restTrigger.trigger('click')
    const panel = document.getElementById(String(restTrigger.attributes('aria-controls')))
    const text = () => (panel?.textContent ?? '').replace(/\s+/g, '')
    expect(text()).toContain('5−2=3')

    /* 任务状态是模块级单例：断言失败也要把勾选复原，别污染后面的用例 */
    try {
      await card.get('button.task').trigger('click')
      expect(text()).toContain('5−1=4')
      expect(text()).toContain('入职面试未完成')
    } finally {
      await card.get('button.task').trigger('click')
    }
    expect(text()).toContain('5−2=3')
  })

  it('档案手风琴：只有算出来的三项金额挂触发器，演示常数不挂', () => {
    const card = mountCard(DeviceAccordion)
    const labels = card
      .findAll('button.prov__trigger')
      .map((trigger) => trigger.attributes('aria-label'))
    expect(labels).toEqual([
      '查看单位缴纳养老金的口径',
      '查看个人缴纳养老金的口径',
      '查看实发合计的口径',
    ])
  })

  it('计时卡：已计时长与目标各挂一个触发器，面板读数与环上读数一致', async () => {
    const card = mountCard(TimeTrackerCard)
    const triggers = card.findAll('button.prov__trigger')
    expect(triggers).toHaveLength(2)
    expect(await openFirst(card)).toContain('02:35')
  })

  it('洞察卡：三个事实块各挂一个深色触发器', async () => {
    const card = mountCard(InsightCard)
    const triggers = card.findAll('button.prov__trigger')
    expect(triggers).toHaveLength(3)
    expect(triggers.every((trigger) => trigger.classes().includes('prov__trigger--dark'))).toBe(
      true,
    )

    const factValue = (card.get('.fact__value').text() ?? '').trim()
    const panelText = await openFirst(card)
    expect(panelText).toContain(factValue)
    expect(panelText).not.toContain('{')
  })
})
