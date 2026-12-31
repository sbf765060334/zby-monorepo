---
status: accepted
---

# ProTable 筛选控件的自适应宽度边界与统一过渡

ProTable 筛选胶囊区分为**自适应筛选控件**与**自管宽度控件**。自适应筛选控件采用封闭内置白名单（`Input`、`Input.Password`、`Input.Search`、`Input.TextArea`、`MultiInput`、`Select`、`Cascader`、`TreeSelect`、`DatePicker`、`DatePicker.RangePicker`、`TimePicker`、`TimePicker.RangePicker`），暂不对外暴露注册 API 或声明式接入；后续需要支持新控件时统一在组件库内部补充，以保持测量逻辑、样式契约和升级成本可控。调用方显式指定 `style.width` 或 `style.maxWidth` 时，自适应宽度与过渡让位于调用方设置。

未在白名单内的控件（包括 `Switch`、`Radio.Group`、未纳入的输入组件以及业务二次封装的组件）作为自管宽度控件按原样透传，不施加宽度接管，也不输出运行时 `console.warn`（避免对本就无需自动宽度的控件产生误报噪音）。通过 `ProTableFilter['render']` 的 JSDoc 与 ProTable 文档明确两类控件的边界和内置清单。

自适应筛选控件的宽度动画统一通过挂在控件根节点的内部语义 `className` 与纯 CSS `transition` 实现，不引入外层容器的 JS FLIP 动画，也不修改原控件源码。使用 `className` 而非 `data-*` 属性是因为 `@rc-component/input` 在包含 `allowClear`、`prefix` 或 `suffix` 时会把 `data-*` 透传到内层 `<input>`，而 `className` 与 `style` 始终落在同一个根 DOM 节点。

默认过渡节奏采用 `token.motionDurationMid` 与 `token.motionEaseOut`，同时响应主题 `motion: false` 与 `@media (prefers-reduced-motion: reduce)`。为避免光标滞后、布局拖影和测量误差，在连续键盘输入、容器缩放、主题密度切换以及响应式多选 `Select` 的折叠校准期间通过无过渡修饰 class 抑制动画，仅在离散状态变化（选值、删标签、清空、重置、视图恢复、`MultiInput` 聚焦/失焦切换）时平滑过渡。

两类特例保持克制处理：响应式多选 `Select` 将溢出判断改为基于容器可用宽度与目标计算宽度，不再依赖读取过渡中的自身 DOM 宽度，从而与统一宽度过渡兼容；日期与时间选择器继续只写入 `minWidth` 而不锁死 `width`，保证面板悬停预选日期时内容不被裁切，仅在 `minWidth` 变化时应用过渡。
