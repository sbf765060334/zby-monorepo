/**
 * 文件职责：定义 @zby/toolkit 根入口允许公开的 API。
 *
 * 第一期只导出浏览器端存取原语。领域 key、数据库名和字段清洗不属于这个包。
 */
export {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from './localStorage'
export {
  createIndexedDBStore,
} from './indexedDB'
export type {
  CreateIndexedDBStoreOptions,
  IndexedDBStore,
} from './indexedDB'
export { createStorageWriteQueue } from './writeQueue'
export type { StorageWriteQueue } from './writeQueue'
