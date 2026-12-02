---
"@zby/pro": patch
---

- components/pro-modal/style/index.ts：将主题 token 合并及视口高度表达式准备移入样式生成回调。
- components/pro-view-management/style/index.ts：将主题 token 合并及组件选择器准备移入样式生成回调。
- components/pro-table/style/index.ts：将主题 token 合并、选择器及间距准备移入样式生成回调。
- components/pro-layout/styles/index.ts：将纯样式表达式准备移入注册回调，按主色复用侧栏色板，保留布局尺寸和根节点 CSS 变量的动态更新。
- components/pro-layout/__tests__/styles.test.tsx：补充主色、密度及嵌套前缀变化时的样式更新回归测试。
