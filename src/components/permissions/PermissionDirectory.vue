<template>
  <section class="directory panel" :aria-label="ui.directory">
    <template v-if="mode === 'list'">
      <div class="directory__head">
        <button class="directory__button" type="button" @click="editRole()">
          {{ ui.addRole }}
        </button>
        <span v-if="feedback" role="status">{{ feedback }}</span>
      </div>
      <article v-for="role in permissionRoles" :key="role.id" class="directory__role">
        <header class="directory__head">
          <h2>{{ role.name }}</h2>
          <div class="directory__actions">
            <RouterLink :to="target('role', role.id)">{{ ui.star }}</RouterLink>
            <button class="directory__button" type="button" @click="editRole(role)">
              {{ ui.editRole }}
            </button>
          </div>
        </header>
        <p>{{ role.desc }}</p>
        <p class="directory__meta">
          {{ usersOfRole(role.id).length }} {{ ui.members }} · {{ role.menuIds.length }}
          {{ ui.rules }}
        </p>
      </article>
    </template>
    <div v-else-if="mode === 'matrix'" class="directory__scroll">
      <table class="directory__table">
        <thead>
          <tr>
            <th scope="col">{{ ui.menu }}</th>
            <th v-for="role in permissionRoles" :key="role.id" scope="col">
              <RouterLink :to="target('role', role.id)">{{ role.name }}</RouterLink>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="menu in PERMISSION_MENUS" :key="menu.id">
            <th scope="row">
              <RouterLink :to="target('menu', menu.id)">{{ menu.name }}</RouterLink>
            </th>
            <td v-for="role in permissionRoles" :key="role.id">
              <span :aria-label="role.menuIds.includes(menu.id) ? ui.granted : ui.denied">
                {{ role.menuIds.includes(menu.id) ? '✓' : '—' }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <details
      v-for="group in mode === 'menus' ? PERMISSION_MENU_GROUPS : []"
      :key="group.title"
      class="directory__group"
    >
      <summary>{{ group.title }} · {{ group.menus.length }}</summary>
      <article v-for="menu in group.menus" :key="menu.id" class="directory__role">
        <header class="directory__head">
          <h2>{{ menu.name }}</h2>
          <RouterLink :to="target('menu', menu.id)">{{ ui.star }}</RouterLink>
        </header>
        <p>{{ menu.desc }}</p>
        <p class="directory__meta">
          {{ ui.rules }} ·
          {{
            rolesWithMenu(menu.id)
              .map((role) => role.name)
              .join('、') || ui.denied
          }}
        </p>
      </article>
    </details>
  </section>
  <dialog
    v-if="mode === 'list'"
    ref="editor"
    class="directory-editor"
    aria-labelledby="role-editor-title"
    @close="clearEditor"
  >
    <form v-if="draft" class="directory-editor__body" @submit.prevent="saveRole">
      <h2 id="role-editor-title">{{ editing ? ui.editRole : ui.addRole }}</h2>
      <label
        >{{ ui.roleName }}<input v-model.trim="draft.name" required maxlength="40" autofocus
      /></label>
      <label
        >{{ ui.roleDescription }}<textarea v-model.trim="draft.desc" maxlength="160" rows="2" />
      </label>
      <fieldset class="directory-editor__items">
        <legend>{{ ui.grants }}</legend>
        <label v-for="menu in PERMISSION_MENUS" :key="menu.id">
          <input v-model="draft.menuIds" type="checkbox" :value="menu.id" /> {{ menu.name }}
        </label>
      </fieldset>
      <p v-if="error" role="alert">{{ error }}</p>
      <div v-if="confirming" class="directory__actions">
        <p>{{ ui.confirmRemove }}</p>
        <button class="directory__button" type="button" @click="deleteRole">
          {{ ui.confirm }}
        </button>
      </div>
      <footer class="directory__actions">
        <button class="directory__button" type="submit">{{ ui.save }}</button>
        <button v-if="editing" class="directory__button" type="button" @click="requestRemove">
          {{ ui.removeRole }}
        </button>
        <button class="directory__button" type="button" @click="editor?.close()">
          {{ ui.cancel }}
        </button>
      </footer>
    </form>
  </dialog>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import {
  PERMISSION_DIRECTORY_UI,
  PERMISSION_MENUS,
  PERMISSION_MENU_GROUPS,
  permissionRoles,
  removePermissionRole,
  rolesWithMenu,
  usersOfRole,
  updatePermissionRole,
} from '@/data/permissions'
import type { PermissionNodeKind, PermissionRole } from '@/data/permissions'
import { ROUTE_NAME } from '@/router'

defineOptions({ name: 'Permission-Directory' })
interface Props {
  mode: 'menus' | 'matrix' | 'list'
}
defineProps<Props>()
const ui = PERMISSION_DIRECTORY_UI
const editor = useTemplateRef('editor')
const draft = ref<PermissionRole | null>(null)
const editing = ref(false)
const confirming = ref(false)
const error = ref('')
const feedback = ref('')

async function editRole(role?: PermissionRole): Promise<void> {
  editing.value = !!role
  feedback.value = ''
  draft.value = role
    ? { ...role, menuIds: [...role.menuIds] }
    : { id: 'role-' + crypto.randomUUID(), name: '', desc: '', menuIds: [] }
  await nextTick()
  editor.value?.showModal()
}

function clearEditor(): void {
  draft.value = null
  error.value = ''
  confirming.value = false
}

function saveRole(): void {
  if (!draft.value || !updatePermissionRole(draft.value)) {
    error.value = ui.saveFailed
    return
  }
  feedback.value = ui.saved
  editor.value?.close()
}

function requestRemove(): void {
  if (!draft.value) return
  error.value = usersOfRole(draft.value.id).length ? ui.assigned : ''
  confirming.value = !error.value
}

function deleteRole(): void {
  if (!draft.value || !removePermissionRole(draft.value.id)) {
    error.value = draft.value && usersOfRole(draft.value.id).length ? ui.assigned : ui.saveFailed
    confirming.value = false
    return
  }
  feedback.value = ui.saved
  editor.value?.close()
}

function target(kind: PermissionNodeKind, id: string) {
  return { name: ROUTE_NAME.permissions, query: { kind, id } }
}
</script>

<style scoped>
.directory {
  padding: 12px;
  display: grid;
  gap: 8px;
  min-width: 0;
  font-size: var(--fs-body);
}
.directory__role {
  padding: 8px;
  border-bottom: 1px solid var(--c-line);
}
.directory__meta {
  color: var(--c-ink-3);
  font-size: var(--fs-label);
}
.directory__role h2 {
  font-size: var(--fs-title);
}
.directory__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.directory__role a,
.directory__table a {
  color: var(--c-ink);
  text-decoration: underline;
}
.directory__scroll {
  overflow-x: auto;
}
.directory__table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
}
.directory__table :is(th, td) {
  padding: 6px 10px;
  border-bottom: 1px solid var(--c-line);
}
.directory__table th:first-child {
  text-align: start;
}
.directory__table td {
  text-align: center;
}
.directory__group summary {
  padding: 8px 0;
}
.directory__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.directory__button {
  padding: 5px 9px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-ink);
}
.directory-editor {
  width: min(calc(100% - 28px), 520px);
  padding: 16px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-panel);
  color: var(--c-ink);
  background: var(--c-surface-card);
  font-size: var(--fs-body);
}
.directory-editor::backdrop {
  background: color-mix(in srgb, var(--c-dark) 55%, transparent);
}
.directory-editor__body,
.directory-editor__body > label {
  display: grid;
  gap: 8px;
}
.directory-editor__body :is(input:not([type='checkbox']), textarea),
.directory-editor__items {
  min-width: 0;
  padding: 6px;
  border: 1px solid var(--c-line);
  border-radius: var(--r-card);
  background: var(--c-surface);
  color: var(--c-ink);
}
.directory-editor__items {
  display: flex;
  gap: 7px 12px;
  flex-wrap: wrap;
}
</style>
