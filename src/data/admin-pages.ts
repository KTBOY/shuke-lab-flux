export const ADMIN_PAGES = [
  { routeName: 'departments', label: '部门管理', hint: '查看部门层级与成员路径', icon: 'network' },
  { routeName: 'menus', label: '菜单管理', hint: '按导航分组查看菜单授权', icon: 'link' },
  { routeName: 'positions', label: '岗位管理', hint: '查看部门成员与岗位', icon: 'people' },
  { routeName: 'dictionary', label: '字典管理', hint: '维护演示枚举和状态', icon: 'link' },
  {
    routeName: 'settings',
    label: '参数配置',
    hint: '设置全站主题、外观与演示验证码',
    icon: 'gear',
  },
  {
    routeName: 'code-generator',
    label: '代码生成',
    hint: '生成 Vue 表格与表单示例',
    icon: 'code-branch',
  },
] as const
