/**
 * 文件职责：按数据库和 object store 提供 IndexedDB 键值读写。
 *
 * 底层使用 idb-keyval，不维护库版本。同一个库的同一个 key 会排队，保证后一次
 * load 能读到前一次已经提交的 update。没有 IndexedDB 的环境按空存储处理；
 * 真正的读写失败继续 reject，交给上层错误回调。
 */
import { createStore, get, update } from 'idb-keyval'

import { createStorageWriteQueue } from './writeQueue'

/** 创建一个 IndexedDB 键值 store 所需的库名和仓库名。 */
export interface CreateIndexedDBStoreOptions {
  /** IndexedDB 数据库名。相同库名和仓库名会复用同一个 store 实例。 */
  dbName: string
  /** 数据库中的 object store 名。 */
  storeName: string
}

/** 面向单个 IndexedDB object store 的异步键值接口。 */
export interface IndexedDBStore {
  /**
   * 读取指定 key。
   *
   * 没有记录或当前环境没有 IndexedDB 时返回 undefined。真实读取失败会 reject。
   */
  get: <T>(key: string) => Promise<T | undefined>
  /**
   * 对着当前磁盘值执行 recipe，并在同一笔事务中写回。
   *
   * 没有 IndexedDB 时直接完成，不打断调用方。真实写入失败会 reject。
   */
  update: <T>(
    key: string,
    recipe: (current: T | undefined) => T,
  ) => Promise<void>
}

/** 相同 dbName + storeName 复用同一个 store，保证跨调用方的同 key 队列仍然串行。 */
const stores = new Map<string, IndexedDBStore>()

/**
 * 创建或复用一个 IndexedDB 键值 store。
 *
 * 模块导入时不会立刻开库，SSR 和无 IndexedDB 环境可以安全加载。实际读写发生在
 * get / update 调用时。
 */
export function createIndexedDBStore(
  options: CreateIndexedDBStoreOptions,
): IndexedDBStore {
  const cacheKey = `${options.dbName}\0${options.storeName}`
  const cached = stores.get(cacheKey)
  if (cached)
    return cached

  const store = createIndexedDBStoreInstance(options)
  stores.set(cacheKey, store)
  return store
}

/** 为单个库/仓库创建带队列和懒开库的 store 实例。 */
function createIndexedDBStoreInstance(
  options: CreateIndexedDBStoreOptions,
): IndexedDBStore {
  const enqueue = createStorageWriteQueue()
  /** idb-keyval Store 延迟创建，保证 SSR 与无 IndexedDB 环境可以安全导入模块。 */
  let indexedDBStore: ReturnType<typeof createStore> | undefined

  /** 懒创建 idb-keyval Store；SSR 或不支持 IndexedDB 时返回 null。 */
  function getKeyvalStore() {
    if (typeof indexedDB === 'undefined')
      return null
    indexedDBStore ||= createStore(options.dbName, options.storeName)
    return indexedDBStore
  }

  return {
    async get<T>(key: string) {
      const keyvalStore = getKeyvalStore()
      if (!keyvalStore)
        return undefined

      let loaded: T | undefined
      // 与 update 共用同一把队列，避免刚写入的值被并发 load 读成旧快照。
      await enqueue(key, async () => {
        loaded = await get<T>(key, keyvalStore)
      })
      return loaded
    },
    update<T>(key: string, recipe: (current: T | undefined) => T) {
      const keyvalStore = getKeyvalStore()
      if (!keyvalStore)
        return Promise.resolve()

      // 队列保证提交顺序；idb-keyval update 保证对着磁盘最新值执行 recipe。
      return enqueue(
        key,
        () => update<T>(key, recipe, keyvalStore),
      )
    },
  }
}
