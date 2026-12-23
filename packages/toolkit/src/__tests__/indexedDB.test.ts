/**
 * 文件职责：守住 IndexedDB store 的排队读写、跨实例复用，以及无库环境的空操作。
 */
import 'fake-indexeddb/auto'

import { describe, expect, it } from 'vitest'

import { createIndexedDBStore } from '../indexedDB'

describe('createIndexedDBStore', () => {
  it('reads the value written by a previous update on the same key', async () => {
    const store = createIndexedDBStore({
      dbName: `toolkit-idb-${Date.now()}`,
      storeName: 'state',
    })
    const key = 'views'

    await store.update(key, () => ({ activeViewId: 'custom-1' }))
    expect(await store.get(key)).toEqual({ activeViewId: 'custom-1' })
  })

  it('reuses the same store instance for the same database and object store', async () => {
    const options = {
      dbName: `toolkit-idb-share-${Date.now()}`,
      storeName: 'state',
    }
    const first = createIndexedDBStore(options)
    const second = createIndexedDBStore(options)

    expect(second).toBe(first)
    await first.update('router', () => ({ fixedTabs: ['/dashboard'] }))
    expect(await second.get('router')).toEqual({ fixedTabs: ['/dashboard'] })
  })

  it('does not let a concurrent get skip ahead of an in-flight update', async () => {
    const store = createIndexedDBStore({
      dbName: `toolkit-idb-queue-${Date.now()}`,
      storeName: 'state',
    })
    const key = 'queue'

    const write = store.update(key, () => ({ n: 1 }))
    const read = store.get<{ n: number }>(key)
    await write
    expect(await read).toEqual({ n: 1 })
  })

  it('applies recipe against the latest stored value', async () => {
    const store = createIndexedDBStore({
      dbName: `toolkit-idb-recipe-${Date.now()}`,
      storeName: 'state',
    })

    await store.update<{ count: number }>('counter', (current) => ({
      count: (current?.count ?? 0) + 1,
    }))
    await store.update<{ count: number }>('counter', (current) => ({
      count: (current?.count ?? 0) + 1,
    }))

    expect(await store.get('counter')).toEqual({ count: 2 })
  })
})
