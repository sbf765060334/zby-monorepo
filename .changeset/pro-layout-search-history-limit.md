---
"@zby/pro": minor
---

- types.ts：新增可选属性 searchHistoryLimit，允许业务侧配置路由搜索历史记录上限。
- ProLayout.tsx：将 searchHistoryLimit 传递给内置路由搜索组件。
- search/RouteSearch.tsx：默认历史记录上限由 8 条调整为 20 条，支持自定义上限、禁用历史及运行时裁剪持久化记录。
- __tests__/ProLayout.test.tsx：覆盖默认上限、自定义上限、边界值、去重及动态调整行为。
- index.zh-CN.md：补充 searchHistoryLimit 的中文说明、默认值和使用方式。
- index.en-US.md：同步 searchHistoryLimit 的英文说明及 API 文档。
