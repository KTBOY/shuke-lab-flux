/**
 * @Author: zlc
 * @Description: 工作台 Widget 注册 —— 六类卡片一次登记进 Studio Registry。
 *               组件用静态引入、loader 返回 Promise：七张卡留在工作台路由 chunk 里，
 *               宿主照常走加载 / 错误 / 重试三态。注册可重复调用（replace），路由重进不会抛。
 */
import type { Component } from 'vue'
import ScheduleCard from '@/components/dashboard/ScheduleCard.vue'
import DataScopeCard from '@/components/workbench/DataScopeCard.vue'
import LoginPulseCard from '@/components/workbench/LoginPulseCard.vue'
import OperationSuccessCard from '@/components/workbench/OperationSuccessCard.vue'
import OperationVolumeCard from '@/components/workbench/OperationVolumeCard.vue'
import WorkbenchMetricCard from '@/components/workbench/WorkbenchMetricCard.vue'
import { WORKBENCH_WIDGET_SPECS } from '@/dashboard-studio/workbench/workbench-schema'
import type { WorkbenchWidgetType } from '@/dashboard-studio/workbench/workbench-schema'
import { studioWidgetRegistry } from '@/dashboard-studio/widgets/widgetRegistry'

const LOADERS: Readonly<Record<WorkbenchWidgetType, () => Promise<Component>>> = {
  'workbench-login-pulse': () => Promise.resolve(LoginPulseCard),
  'workbench-metric': () => Promise.resolve(WorkbenchMetricCard),
  'workbench-operation-volume': () => Promise.resolve(OperationVolumeCard),
  'workbench-operation-success': () => Promise.resolve(OperationSuccessCard),
  'workbench-data-scope': () => Promise.resolve(DataScopeCard),
  'workbench-schedule': () => Promise.resolve(ScheduleCard),
}

export function registerWorkbenchWidgets(): void {
  WORKBENCH_WIDGET_SPECS.forEach((spec) => {
    studioWidgetRegistry.register(
      {
        type: spec.type,
        version: spec.version,
        title: spec.title,
        loader: LOADERS[spec.type],
        defaultLayout: spec.defaultLayout,
      },
      { replace: true },
    )
  })
}
