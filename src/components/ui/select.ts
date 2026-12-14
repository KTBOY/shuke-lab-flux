/** AppSelect 选项：value 的类型与组件泛型一致，v-model 据此收窄 */
export interface SelectOption<T extends string | number = string> {
  value: T
  label: string
  disabled?: boolean
}
