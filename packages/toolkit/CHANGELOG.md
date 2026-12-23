# @zby/toolkit

## 0.2.0

### Minor Changes

- a735a1b: - src/index.ts：新增浏览器端存取入口，导出 localStorage、IndexedDB 和写队列能力
  - src/localStorage.ts：提供字符串级读写删，存储不可用时读取返回空、写入返回失败
  - src/indexedDB.ts：按库名和仓库名提供排队的 get/update，无 IndexedDB 时按空存储处理
  - src/writeQueue.ts：提供按命名空间串行的 Promise 队列，前序失败不阻断后续任务
