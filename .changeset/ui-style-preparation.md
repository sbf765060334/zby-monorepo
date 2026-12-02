---
"@zby/ui": patch
---

- components/action-text/style/index.ts：将主题 token 合并移入样式生成回调，复用注册缓存以跳过重复准备。
- components/action-icon/style/index.ts：将主题 token 合并、按钮尺寸及图标字号派生移入样式生成回调。
- components/scroll-area/style/index.ts：将主题 token 合并移入样式生成回调，保留根节点 CSS 变量随渲染更新。
