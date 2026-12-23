/**
 * 文件职责：把自定义视图状态落到本地 IndexedDB。
 *
 * Adapter 对外只有 load 和 update(latest => next)。开库、排队和 SSR 降级交给
 * @zby/toolkit；本文件只保留视图库名、字段清洗和 Adapter 契约。同一个
 * instanceId 的读写仍会排队。
 */
import { createIndexedDBStore } from '@zby/toolkit'

import type {
  ProViewManagementAdapter,
  ProViewManagementStorageState,
} from './interface'
import { normalizeCustomViews } from './utils'

/** 默认 IndexedDB 数据库与 object store，和旧的分条视图库相互隔离。 */
const DB_NAME = 'zby-pro-view-management'
const STATE_STORE = 'view-state'

/** 模块级复用同一个 store，保证不同 Adapter 实例仍按 instanceId 串行读写。 */
const viewStateStore = createIndexedDBStore({
  dbName: DB_NAME,
  storeName: STATE_STORE,
})

/**
 * 将外部或部分持久化数据转换成组件可以安全消费的完整结构。
 *
 * 返回值始终使用新的数组，避免调用方后续修改 Adapter 持有的原始引用。
 */
export function normalizeProViewManagementStorageState<TSnapshot = unknown>(
  state?: Partial<ProViewManagementStorageState<TSnapshot>> | null,
): ProViewManagementStorageState<TSnapshot> {
  return {
    views: normalizeCustomViews(
      Array.isArray(state?.views) ? state.views : [],
    ),
    activeViewId:
      typeof state?.activeViewId === 'string' && state.activeViewId
        ? state.activeViewId
        : undefined,
  }
}

/** 创建浏览器默认使用的 IndexedDB 视图存储适配器。 */
export function createIndexedDBProViewManagementAdapter<
  TSnapshot = unknown,
>(): ProViewManagementAdapter<TSnapshot> {
  return {
    async load(instanceId) {
      // SSR 或没有 IndexedDB 时，toolkit 会返回 undefined，这里再补成空视图状态。
      const current = await viewStateStore.get<
        Partial<ProViewManagementStorageState<TSnapshot>>
      >(instanceId)
      return normalizeProViewManagementStorageState(current)
    },
    update(instanceId, recipe) {
      // recipe 始终对着清洗后的完整状态执行，避免旧记录缺字段时把脏数据写回去。
      return viewStateStore.update<ProViewManagementStorageState<TSnapshot>>(
        instanceId,
        (current) => recipe(normalizeProViewManagementStorageState(current)),
      )
    },
  }
}
