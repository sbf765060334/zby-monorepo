---
"@zby/router-core": patch
---

- src/storage.ts：默认 IndexedDB Adapter 改为调用 @zby/toolkit，库名、storageKey 和 load/update 契约保持不变
- src/persistence.ts：自定义 Adapter 的同 key 串行改为使用 toolkit 写队列
- package.json：增加 @zby/toolkit 依赖，移除直接依赖 idb-keyval
- tsdown.config.ts：将 @zby/toolkit 列为外部依赖，避免打进包内
