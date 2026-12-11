---
"@zby/pro": patch
---

- components/pro-modal/ProModal.tsx：统一内联 maxHeight 与视口高度预算，修复百分比、不限高及动态 modalRender 的测量；合并逐帧测量、复用探针并在关闭后清理监听。
- components/pro-modal/style/index.ts：低视口高度下收缩上下留白，空间不足时切换整体滚动，两种内容高度模式均可自动恢复。
- components/pro-modal/interface.ts：补充低视口高度预算和整体滚动兜底的属性说明。
- components/pro-modal/__tests__/ProModal.test.tsx：增加两种高度模式的兜底切换与恢复回归测试。
