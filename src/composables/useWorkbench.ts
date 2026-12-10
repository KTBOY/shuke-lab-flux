/**
 * @Author: zlc
 * @Description: 工作台交互状态 —— 选中范围、整屏快照、刷新与明细开关都挂在工作台视图提供的上下文里，
 *               Widget 经 inject 取用（StudioWidgetHost 不转发事件，跨卡联动只能走共享状态）。
 *               样本数据与交互状态留在工作台作用域，离开页面即失效，不做模块级单例。
 */
import { computed, getCurrentScope, inject, onScopeDispose, provide, ref, shallowRef } from 'vue'
import type { ComputedRef, InjectionKey, Ref, ShallowRef } from 'vue'
import {
  WORKBENCH_ANCHOR_MS,
  WORKBENCH_DEFAULT_RANGE_ID,
  WORKBENCH_RANGES,
  WORKBENCH_SOURCE,
} from '@/data/workbench'
import type { WorkbenchRange, WorkbenchRangeId, WorkbenchSource } from '@/data/workbench'
import { buildWorkbenchSnapshot } from '@/data/workbenchStats'
import type { WorkbenchSnapshot } from '@/data/workbenchStats'

export interface WorkbenchContext {
  rangeId: Ref<WorkbenchRangeId>
  range: ComputedRef<WorkbenchRange>
  ranges: readonly WorkbenchRange[]
  /** 当前范围的整屏快照：主卡、折线、明细与侧卡同读这一份 */
  snapshot: ShallowRef<WorkbenchSnapshot>
  /** 读数提交中：按钮的忙状态，期间保留上一帧数据 */
  refreshing: Ref<boolean>
  /** 最近一次读数提交完成的时刻（0 表示还没刷新过） */
  refreshedAt: Ref<number>
  /** 登录明细对话框是否打开 */
  logOpen: Ref<boolean>
  /** 切换范围：同档重复选择直接返回，不产生新请求也不触发新动效 */
  selectRange: (id: WorkbenchRangeId) => void
  refresh: () => Promise<void>
  openLog: () => void
  closeLog: () => void
}

export const WORKBENCH_CONTEXT: InjectionKey<WorkbenchContext> = Symbol('workbench-context')

export interface CreateWorkbenchOptions {
  source?: WorkbenchSource
  asOf?: number
}

export function createWorkbench(options: CreateWorkbenchOptions = {}): WorkbenchContext {
  const source = options.source ?? WORKBENCH_SOURCE
  const asOf = options.asOf ?? WORKBENCH_ANCHOR_MS

  const rangeId = ref<WorkbenchRangeId>(WORKBENCH_DEFAULT_RANGE_ID)
  const refreshing = ref(false)
  const refreshedAt = ref(0)
  const logOpen = ref(false)

  const range = computed<WorkbenchRange>(
    () => WORKBENCH_RANGES.find((item) => item.id === rangeId.value) ?? WORKBENCH_RANGES[0],
  )

  /* 首帧同步出快照，卡片不用先空一帧再补数据 */
  const snapshot = shallowRef<WorkbenchSnapshot>(buildWorkbenchSnapshot(source, range.value, asOf))

  let requestId = 0
  let disposed = false

  /** 本地样本立即可得；换成真实接口时只需替换这一处 */
  async function load(current: WorkbenchRange): Promise<WorkbenchSnapshot> {
    return buildWorkbenchSnapshot(source, current, asOf)
  }

  /** 旧请求晚于新选择返回时按序号丢弃，卸载后不再提交 */
  async function request(): Promise<void> {
    const id = ++requestId
    refreshing.value = true
    const next = await load(range.value)
    if (disposed || id !== requestId) return
    snapshot.value = next
    refreshing.value = false
    refreshedAt.value = Date.now()
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      requestId += 1
    })
  }

  return {
    rangeId,
    range,
    ranges: WORKBENCH_RANGES,
    snapshot,
    refreshing,
    refreshedAt,
    logOpen,
    selectRange(id: WorkbenchRangeId) {
      if (id === rangeId.value) return
      rangeId.value = id
      void request()
    },
    refresh() {
      return request()
    },
    openLog() {
      logOpen.value = true
    },
    closeLog() {
      logOpen.value = false
    },
  }
}

export function provideWorkbench(context: WorkbenchContext): void {
  provide(WORKBENCH_CONTEXT, context)
}

export function useWorkbench(): WorkbenchContext {
  const context = inject(WORKBENCH_CONTEXT)
  if (!context) throw new Error('useWorkbench 必须在工作台视图提供的上下文里使用')
  return context
}
