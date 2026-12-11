---
"@zby/pro": patch
---

- components/pro-modal/ProModal.tsx：移除动态高度测量、探针、观察器及额外包装，恢复 Modal 属性和自定义渲染的直接透传。
- components/pro-modal/style/index.ts：视口高度不超过 600px 时收缩上下留白，不超过 360px 时让整个弹窗滚动；正常高度保留 body 滚动和两种高度模式。
- components/pro-modal/interface.ts：说明 CSS 高度断点与自定义内联样式的优先级。
- components/pro-modal/__tests__/ProModal.test.tsx：保留属性透传与渲染测试，补充自定义渲染和无 ResizeObserver 环境的验证。
