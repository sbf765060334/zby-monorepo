# ProTableActions loading 布局回归

操作最小列宽统一为 `4em`，属于槽位预算。进入 loading 只在槽位内部展示图标并压缩文案；常态文案回收隐藏图标的空间，普通按钮的留白仍不参与点击。

本次修复的七项问题：

1. 自然布局把最小列宽写到按钮上，扩大短按钮的点击、Tooltip 和 Popconfirm 区域。现在由网格轨道或横向槽位持有预算，按钮按内容收缩。
2. 默认内联 width 和 columnGap 覆盖 `styles.root`。默认样式现由 CSS-in-JS 注册，Ant Design 继续合并操作项及 ConfigProvider 的对象、函数形式配置；CSS 类和逻辑尺寸使用浏览器的计算值，`max-content` 等固有宽度不计入 loading 的列宽预算。
3. 只测量内部图标，漏掉外框 width、padding、border、margin。现在读取完整外框；`display: none` 时不回收不存在的空间。
4. 异步图片的内部宽度变化没有触发外框的 ResizeObserver。现在复用一个观察器监听图标和文字后代的内部尺寸，并捕获图片 load/error，自定义标签自行改变宽度也会更新。
5. 固定宽度后，纯 CSS 字号变化可能不改变按钮外框。使用隐藏的生成文本测量节点通知固有文字尺寸变化，不重复渲染业务 ReactNode；测量节点位于零尺寸裁剪容器内，避免 transform 容器或极长文案引入滚动溢出。
6. `href` 渲染为 a，被 button 选择器跳过。两种元素现在共用测量、最小列宽和收纳规则，隐藏图标偏移也使用有效的计算值。
7. `block` 的百分比宽度参与父槽位固有宽度，loading 推动相邻操作。现在百分比宽度只填满已分配的槽位，保持加载前后位置稳定。

样式统一维护在 `packages/zby-pro/src/components/pro-table/style/index.ts`；独立的 `useProTableActionsStyle` 只注册操作栏规则，支持组件单独使用。

后续自检确认的四项必修也已纳入回归：链接二次确认成功前阻止跳转；菜单确认项失效后释放保持展开状态；固定长度的 `minWidth` / `minInlineSize` 同时参与自然宽度和最小列宽；操作控件统一使用 `border-box`，避免 `block` 加 padding、边框撑出槽位。

单元与交互测试：

```sh
pnpm --filter @zby/pro exec vitest run src/components/pro-table/table-actions/__tests__
```

真实浏览器检查沿用 playground 现有的 Playwright 脚本模式：

```sh
pnpm --filter playground exec vite --host 127.0.0.1 --port 5187 --strictPort
node apps/playground/tests/pro-table-actions.mjs
```

脚本使用本机 Chrome，可通过 `TABLE_ACTIONS_PLAYWRIGHT_MODULE` 或现有的 `TABLE_PLAYWRIGHT_MODULE` 指定 Playwright 模块路径，`TABLE_CHROME_PATH` 指定浏览器，`TABLE_ACTIONS_REGRESSION_ORIGIN` 指定服务地址。测试页面为 `/tests/pro-table-actions.html`，不加入产品导航。

浏览器检查覆盖留白点击、对象与函数语义样式、全局配置、CSS 类与逻辑宽度、viewport 相对单位、固有宽度关键字、图标与文案盒模型、异步图片、自定义标签内部尺寸、CSS 字号、链接、block、14px/16px 字号、横向/网格、两侧图标和 RTL；还检查 transform 容器中的测量隔离及 CSSOM 回退的焦点保持。单元测试保留原有隐藏、重挂载、合并测量、权限、延迟 loading 和异步确认场景。修复前已确认七类回归会失败，修复后使用同一脚本验证。
