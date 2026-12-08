---
"@zby/ui": patch
---

- table/hooks/useTableFillLayout.ts：仅在 ResizeObserver 已创建后记录实际订阅节点，修复初始化已有数据时容器缩放不更新表体高度的问题。
- table/__tests__/fill-observer.test.tsx：新增初始及延迟加载数据、StrictMode、分页替换、fill 开关和卸载清理的五项回归测试。
