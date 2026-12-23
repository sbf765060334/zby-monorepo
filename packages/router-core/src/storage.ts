/**
 * 文件职责：提供持久化数据的清洗规则，以及默认 IndexedDB 存储适配器。
 *
 * 它只解决“数据怎么读写”，不决定何时加载。Adapter 对外只有 load 和
 * update(latest => next)。开库、排队和 SSR 降级交给 @zby/toolkit；本文件
 * 只保留路由库名、字段清洗和 Adapter 契约。
 */
import { createIndexedDBStore } from '@zby/toolkit'

import type { RouterStorageAdapter, RouterStorageState } from './types'

/**
 * router-core 的持久化边界。
 *
 * 本模块只负责数据标准化和 Adapter 实现，不决定何时 hydration，也不直接修改
 * RouterCoreState。异步加载冲突由 createRouterCore 中的字段版本处理。
 */

/** 默认 IndexedDB 数据库与 object store，和旧 ProLayout 存储空间相互隔离。 */
const DB_NAME = 'zby-router-core'
const STATE_STORE = 'router-state'

/** 模块级复用同一个 store，保证不同 Adapter 实例仍按 storageKey 串行读写。 */
const routerStateStore = createIndexedDBStore({
  dbName: DB_NAME,
  storeName: STATE_STORE,
})

/**
 * 将外部、旧版本或部分持久化数据转换成 core 可以安全消费的完整结构。
 *
 * 返回值始终使用新的数组和对象，避免调用方后续修改 Adapter 持有的原始引用。
 */
export function normalizeRouterStorageState(
  state?: Partial<RouterStorageState> | null,
): RouterStorageState {
  return {
    fixedTabs: normalizeStringArray(state?.fixedTabs),
    fixedParamsPathMap: normalizeStringMap(state?.fixedParamsPathMap),
    favoriteRoutePaths: normalizeStringArray(state?.favoriteRoutePaths),
  }
}

/** 创建浏览器默认使用的 IndexedDB 存储适配器。 */
export function createIndexedDBRouterStorageAdapter(): RouterStorageAdapter {
  return {
    async load(storageKey) {
      // SSR、测试或禁用 IndexedDB 的浏览器按“尚无持久化状态”处理。
      const current = await routerStateStore.get<Partial<RouterStorageState>>(storageKey)
      return normalizeRouterStorageState(current)
    },
    update(storageKey, recipe) {
      // recipe 始终对着清洗后的完整状态执行，避免旧记录缺字段时把脏数据写回去。
      return routerStateStore.update<RouterStorageState>(
        storageKey,
        (current) => recipe(normalizeRouterStorageState(current)),
      )
    },
  }
}

/** 把不可信输入收敛为只含字符串的新数组。 */
function normalizeStringArray(value: unknown): string[] {
  // 非数组视为空状态；数组中只保留可以作为持久化路径的字符串。
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

/** 把不可信输入收敛为 key/value 都是字符串的新普通对象。 */
function normalizeStringMap(value: unknown): Record<string, string> {
  // 数组虽然属于 object，但不能作为 pathname 键值记录读取。
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return {}

  return Object.keys(value).reduce<Record<string, string>>((result, key) => {
    // Object.keys 不遍历原型链；非字符串 value 在边界直接丢弃。
    const item = (value as Record<string, unknown>)[key]
    if (typeof item === 'string')
      result[key] = item
    return result
  }, {})
}
