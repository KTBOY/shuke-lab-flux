<!--
 * @Author: zlc
 * @Description: 用户管理视图 —— 标题行（说明 + 权限星图入口）与用户表格，状态由 useUserManagement 收口
-->
<template>
  <WorkbenchShell :subtitle="USER_MANAGEMENT_UI.subtitle">
    <template #modes
      ><RouterLink :to="{ name: ROUTE_NAME.permissions }">{{
        USER_MANAGEMENT_UI.toPermissionMap
      }}</RouterLink></template
    >
    <div class="users__filters">
      <label>
        {{ ORG_UI.filter }}
        <AppSelect v-model="department" :options="departmentOptions" />
      </label>
      <label>
        {{ ORG_UI.status }}
        <AppSelect v-model="status" :options="statusOptions" />
      </label>
      <button type="button" @click="resetFilters">{{ USER_MANAGEMENT_UI.reset }}</button>
      <RouterLink v-if="department" :to="{ name: 'departments', query: { department } }">
        {{ ORG_UI.goToDepartment }}
      </RouterLink>
    </div>
    <div class="users__filters">
      <button
        v-for="(label, i) in USER_MANAGEMENT_UI.views"
        :key="label"
        :aria-pressed="mode === i"
        @click="mode = i"
      >
        {{ label }}
      </button>
      <template v-if="mode !== 2">
        <input
          v-model="query"
          type="search"
          :aria-label="USER_MANAGEMENT_UI.searchLabel"
          :placeholder="USER_MANAGEMENT_UI.searchPlaceholder"
        />
        <button @click="openCreate">＋ {{ USER_MANAGEMENT_UI.addUser }}</button>
      </template>
    </div>
    <TeamStudio
      v-if="mode !== 2"
      :rows="filteredRows"
      :matrix="mode === 1"
      @edit="openEdit"
      @toggle="changeStatus"
      @save="saveRoles"
    />
    <UserTable
      v-else
      :rows="pagedRows"
      :total="pagination.total"
      :query="query"
      :sort-key="sortKey"
      :sort-direction="sortDirection"
      :page="pagination.page"
      :page-size="pageSize"
      :total-pages="pagination.totalPages"
      @update:query="setQuery"
      @sort="toggleSort"
      @update:page="setPage"
      @update:page-size="setPageSize"
      @create="openCreate"
      @edit="openEdit"
      @toggle-status="changeStatus"
      @delete="removeUser"
      @clear-search="clearSearch"
    />

    <UserEditDialog
      v-if="dialogOpen"
      :user="editingUser"
      :roles="permissionRoles"
      :positions="permissionPositions"
      :save-error="feedback"
      @close="closeDialog"
      @save="onSave"
    />
    <p v-if="feedback && !dialogOpen" role="alert">{{ feedback }}</p>
  </WorkbenchShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppSelect from '@/components/ui/AppSelect.vue'
import UserEditDialog from '@/components/users/UserEditDialog.vue'
import UserTable from '@/components/users/UserTable.vue'
import TeamStudio from '@/components/users/TeamStudio.vue'
import WorkbenchShell from '@/components/workbench/WorkbenchShell.vue'
import { useUserManagement } from '@/composables/useUserManagement'
import { useAuth } from '@/composables/useAuth'
import { permissionPositions, permissionRoles } from '@/data/permissions'
import { ORGANIZATION, ORG_UI, userDepartment } from '@/data/organization'
import { USER_MANAGEMENT_UI } from '@/data/userManagement'
import type { ManagedUser, UserFormValues } from '@/data/userManagement'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'UserManagement-View' })

const route = useRoute()
const mode = ref(0)
const router = useRouter()
const department = computed({
  get: () => ORGANIZATION.find((item) => item.id === route.query.department)?.id ?? '',
  set: (value: string) =>
    void router.replace({ query: { ...route.query, department: value || undefined } }),
})
function resetFilters(): void {
  department.value = ''
  status.value = ''
  clearSearch()
  setPage(1)
}
const status = ref('')
const feedback = ref('')
const departmentOptions = computed(() => [
  { value: '', label: ORG_UI.anyDepartment },
  ...ORGANIZATION.map((item) => ({ value: item.id, label: item.name })),
])
const statusOptions = [
  { value: '', label: ORG_UI.anyStatus },
  { value: 'enabled', label: ORG_UI.enabled },
  { value: 'disabled', label: ORG_UI.disabled },
]
const { currentUserId } = useAuth()

const {
  query,
  sortKey,
  sortDirection,
  pageSize,
  pagination,
  pagedRows,
  filteredRows,
  setQuery,
  clearSearch,
  toggleSort,
  setPage,
  setPageSize,
  toggleStatus,
  saveUser,
  deleteUser,
  userById,
} = useUserManagement(
  (user) =>
    (!department.value || userDepartment(user.id) === department.value) &&
    (!status.value || user.status === status.value),
)

watch([department, status], () => setPage(1))

const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const editingUser = computed<ManagedUser | null>(() =>
  editingId.value ? (userById(editingId.value) ?? null) : null,
)

function openCreate(): void {
  feedback.value = ''
  editingId.value = null
  dialogOpen.value = true
}

function openEdit(id: string): void {
  feedback.value = ''
  editingId.value = id
  dialogOpen.value = true
}

function closeDialog(): void {
  feedback.value = ''
  dialogOpen.value = false
  editingId.value = null
}

function onSave(values: UserFormValues): void {
  if (editingId.value && editingId.value === currentUserId.value && values.status === 'disabled') {
    feedback.value = USER_MANAGEMENT_UI.keepActive
    return
  }
  const errors = saveUser(values, editingId.value ?? undefined)
  if (Object.keys(errors).length === 0) closeDialog()
  else feedback.value = errors.save ?? errors.roleIds ?? errors.name ?? ''
}

function changeStatus(id: string): void {
  updateAccount(id, toggleStatus)
}
function saveRoles(id: string, roleIds: string[]) {
  const user = userById(id)
  if (user) {
    feedback.value = ''
    const errors = saveUser({ ...user, roleIds }, id)
    feedback.value = errors.save ?? errors.roleIds ?? ''
  }
}

function removeUser(id: string): void {
  updateAccount(id, deleteUser)
}

function updateAccount(id: string, mutate: (id: string) => boolean): void {
  feedback.value =
    id === currentUserId.value
      ? USER_MANAGEMENT_UI.keepActive
      : mutate(id)
        ? ''
        : USER_MANAGEMENT_UI.saveFailed
}
</script>

<style scoped>
.users__filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.users__filters button[aria-pressed='true'] {
  background: var(--c-accent);
  color: var(--c-dark);
}
.users__filters :is(.app-select, button, input) {
  margin-inline-start: 4px;
  padding: 7px 10px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-control);
  background: var(--c-surface);
  color: var(--c-ink);
}
.users__filters a {
  color: var(--c-ink);
}
</style>
