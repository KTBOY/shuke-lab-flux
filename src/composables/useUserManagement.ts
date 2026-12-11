import { computed, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import {
  getPermissionUser,
  permissionUsers,
  removePermissionUser,
  updatePermissionUser,
} from '@/data/permissions'
import {
  USER_MANAGEMENT_UI,
  filterUsers,
  paginateUsers,
  sortUsers,
  toManagedUserRow,
  validateUserForm,
} from '@/data/userManagement'
import type {
  ManagedUser,
  ManagedUserRow,
  PaginatedUsers,
  UserFormErrors,
  UserFormValues,
  UserSortDirection,
  UserSortKey,
} from '@/data/userManagement'

export interface UseUserManagement {
  query: Ref<string>
  sortKey: Ref<UserSortKey>
  sortDirection: Ref<UserSortDirection>
  page: Ref<number>
  pageSize: Ref<number>
  rows: ComputedRef<ManagedUserRow[]>
  filteredRows: ComputedRef<ManagedUserRow[]>
  sortedRows: ComputedRef<ManagedUserRow[]>
  pagination: ComputedRef<PaginatedUsers>
  pagedRows: ComputedRef<ManagedUserRow[]>
  setQuery: (value: string) => void
  clearSearch: () => void
  toggleSort: (key: UserSortKey) => void
  setPage: (nextPage: number) => void
  setPageSize: (size: number) => void
  toggleStatus: (id: string) => boolean
  saveUser: (values: UserFormValues, editingId?: string) => UserFormErrors
  deleteUser: (id: string) => boolean
  userById: (id: string) => ManagedUser | undefined
}

export function useUserManagement(
  isVisible: (row: ManagedUserRow) => boolean = () => true,
): UseUserManagement {
  const query = ref('')
  const sortKey = ref<UserSortKey>('name')
  const sortDirection = ref<UserSortDirection>('asc')
  const page = ref(1)
  const pageSize = ref(5)

  const rows = computed(() => permissionUsers.value.map(toManagedUserRow))
  const filteredRows = computed(() => filterUsers(rows.value, query.value).filter(isVisible))
  const sortedRows = computed(() =>
    sortUsers(filteredRows.value, sortKey.value, sortDirection.value),
  )
  const pagination = computed(() => paginateUsers(sortedRows.value, page.value, pageSize.value))
  const pagedRows = computed(() => pagination.value.items)

  watch(query, () => {
    page.value = 1
  })

  watch(pageSize, () => {
    page.value = 1
  })

  /* 删除末页最后一行后把页码收回有效范围，分页页脚与表格读到的是同一个页码 */
  watch(
    () => pagination.value.page,
    (clampedPage) => {
      if (page.value !== clampedPage) page.value = clampedPage
    },
  )

  function setQuery(value: string): void {
    query.value = value
  }

  function clearSearch(): void {
    query.value = ''
  }

  function toggleSort(key: UserSortKey): void {
    if (sortKey.value === key) {
      sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
      return
    }
    sortKey.value = key
    sortDirection.value = 'asc'
  }

  function setPage(nextPage: number): void {
    page.value = Math.min(Math.max(1, nextPage), pagination.value.totalPages)
  }

  function setPageSize(size: number): void {
    pageSize.value = size
  }

  function toggleStatus(id: string): boolean {
    const user = getPermissionUser(id)
    return (
      !!user &&
      updatePermissionUser({ ...user, status: user.status === 'enabled' ? 'disabled' : 'enabled' })
    )
  }

  function saveUser(values: UserFormValues, editingId?: string): UserFormErrors {
    const errors = validateUserForm(values)
    if (Object.keys(errors).length > 0) return errors

    const existing = editingId ? getPermissionUser(editingId) : undefined
    if (editingId && !existing) return { save: USER_MANAGEMENT_UI.saveFailed }
    const next = {
      id: existing?.id ?? 'user-' + crypto.randomUUID(),
      title: existing?.positionId
        ? USER_MANAGEMENT_UI.newUserTitle
        : (existing?.title ?? USER_MANAGEMENT_UI.newUserTitle),
      name: values.name,
      roleIds: values.roleIds,
      status: values.status,
      positionId: values.positionId ?? null,
    }
    if (!updatePermissionUser(next)) return { save: USER_MANAGEMENT_UI.saveFailed }
    if (!editingId) page.value = 1
    return {}
  }

  function userById(id: string): ManagedUser | undefined {
    return getPermissionUser(id)
  }

  return {
    query,
    sortKey,
    sortDirection,
    page,
    pageSize,
    rows,
    filteredRows,
    sortedRows,
    pagination,
    pagedRows,
    setQuery,
    clearSearch,
    toggleSort,
    setPage,
    setPageSize,
    toggleStatus,
    saveUser,
    deleteUser: removePermissionUser,
    userById,
  }
}
