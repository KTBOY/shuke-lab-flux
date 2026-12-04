import { createPinia, defineStore, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

const useSmokeStore = defineStore('studio-smoke', {
  state: () => ({ count: 1 }),
})

describe('pinia dependency', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('creates an isolated store', () => {
    expect(useSmokeStore().count).toBe(1)
  })
})
