---
"@zby/ui": patch
---

- components/table/RcTableInner/Table.tsx：按表体实际可用宽度更新列拖拽填充列，修复 fill 模式下数据加载、滚动条切换及自定义表体挂载或替换后出现多余横向滚动的问题，合并尺寸通知并清理观察器与待执行帧。
- components/table/RcTableInner/hooks/useColumnResize.tsx：在拖拽暂停期间同步可用宽度与填充列结构变化，保留用户列宽、真实横向溢出及固定表头和底部合计对齐。
- components/table/__tests__/index.test.tsx：补充空表与非空表切换、不同密度、可用宽度变化、StrictMode 清理、自定义表体及拖拽期间容器缩放的回归测试。
