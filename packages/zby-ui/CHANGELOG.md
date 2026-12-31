# @zby/ui

## 0.7.0

### Minor Changes

- - index.ts：导出 MultiInput 组件与 MultiInputProps 类型
  - components/multi-input/index.tsx：新增 MultiInput 多值输入组件，聚焦编辑筛选原文、失焦展示标签，支持 Excel 粘贴解析、自定义分隔符、去重、格式化回填与受控/非受控模式
  - components/multi-input/TagDisplay.tsx：新增标签展示与响应式折叠实现，支持 maxTagCount、maxTagTextLength、maxTagPlaceholder、tagRender 与单项删除
  - components/multi-input/values.ts：新增分隔符解析、去重、粘贴规范化与按项删除原文工具
  - components/multi-input/index.zh-CN.md：补充 MultiInput 中文使用文档
  - components/multi-input/index.en-US.md：补充 MultiInput 英文使用文档
  - components/multi-input/**tests**/index.test.tsx：新增 MultiInput 解析、粘贴、去重、标签折叠与回填单元测试
  - locales/**tests**/keys.test.ts：切换为共用多语言键与译文质量校验工具

## 0.6.4

### Patch Changes

- 3b684f8: - `table/hooks/useTableFillLayout.ts`：仅在 ResizeObserver 已创建后记录实际订阅节点，修复初始化已有数据时容器缩放不更新表体高度的问题。
  - `table/__tests__/fill-observer.test.tsx`：新增初始及延迟加载数据、StrictMode、分页替换、fill 开关和卸载清理的五项回归测试。

## 0.6.3

### Patch Changes

- c7b368d: - components/table/RcTableInner/Table.tsx：按表体实际可用宽度更新列拖拽填充列，修复 fill 模式下数据加载、滚动条切换及自定义表体挂载或替换后出现多余横向滚动的问题，合并尺寸通知并清理观察器与待执行帧。
  - components/table/RcTableInner/hooks/useColumnResize.tsx：在拖拽暂停期间同步可用宽度与填充列结构变化，保留用户列宽、真实横向溢出及固定表头和底部合计对齐。
  - `components/table/__tests__/index.test.tsx`：补充空表与非空表切换、不同密度、可用宽度变化、StrictMode 清理、自定义表体及拖拽期间容器缩放的回归测试。

## 0.6.2

### Patch Changes

- 718083f: - components/action-text/style/index.ts：将主题 token 合并移入样式生成回调，复用注册缓存以跳过重复准备。
  - components/action-icon/style/index.ts：将主题 token 合并、按钮尺寸及图标字号派生移入样式生成回调。
  - components/scroll-area/style/index.ts：将主题 token 合并移入样式生成回调，保留根节点 CSS 变量随渲染更新。

## 0.6.1

### Patch Changes

- Updated dependencies
  - @zby/intl@0.2.0

## 0.6.0

### Minor Changes

- 8c9459e: 为 Table 和 ProTable 的自定义 summary 增加显示列上下文及公开类型，提供应用列可见性、顺序、固定和视图配置后的业务叶子与系统列索引。自动协调列宽填充和滚动条空间，保留单参数回调、旧自定义单元格及 Fragment 的兼容性，并在普通数据更新时稳定上下文引用。

  补充列设置、视图保存恢复、动态行选择、展开列、分组、固定合计及列宽拖拽的回归测试与中英文文档，同时修正项目 ESLint 和 TypeScript 检查中的类型声明、测试类型、项目引用及 ES2020 兼容问题。

## 0.5.2

### Patch Changes

- 66b8707: 修复 Table 容器阴影伪元素向下溢出边框宽度，导致 overflow: auto 的父容器出现多余纵向滚动条的问题；保留固定单元格阴影跨越行分隔线的补偿。

## 0.5.1

### Patch Changes

- components/table/hooks/useTableFillLayout.ts：修复 fill 模式固定合计行高度重复扣除造成的底部留白，排除已包含在合计容器或表头内的合计节点，保留普通合计及尺寸监听行为。
- `components/table/__tests__/index.test.tsx`：补充空数据、有数据、虚拟滚动、顶部和底部固定合计、合计高度变化、自定义前缀、嵌套表格及合计模式切换的回归测试。

## 0.5.0

### Minor Changes

- table/getTableScrollX.ts：新增普通列表 scroll.x 计算，未写宽度时使用默认宽度
- table/index.tsx：导出 getTableScrollX
- src/index.ts：从包入口导出 getTableScrollX
- table/index.zh-CN.md：说明 getTableScrollX 只给普通列表使用
- table/index.en-US.md：说明 getTableScrollX 只给普通列表使用
- table/**tests**/getTableScrollX.test.ts：覆盖列宽累加、默认宽度和占位列

## 0.4.0

### Minor Changes

- interface.ts：列增加 emptyText，表格增加 columnEmptyText，默认显示 -
- InternalTable.tsx：接入 columnEmptyText，并避免把该属性传给底层表格
- useColumnEnhance.tsx：空单元格显示空值文案；选择列和展开列保持原引用
- index.zh-CN.md：说明单元格空值文案
- index.en-US.md：说明单元格空值文案
- `__tests__/index.test.tsx`：覆盖默认 -、列级覆盖和 false 保留原值

## 0.3.3

### Patch Changes

- ScrollArea.tsx：scrollbar 默认值改为 always
- scroll-area/**tests**/index.test.tsx：默认滚动条断言改为 always
- scroll-area/index.zh-CN.md：文档默认值改为 always
- scroll-area/index.en-US.md：文档默认值改为 always

## 0.3.2

### Patch Changes

- --- │ │ "@zby/ui": patch │ │ --- │ │ │ │ ActionText 增加 type="primary"，文案使用主题色。ellipsis.rows 大于 1 时按行数省略，无 href 的可点击文本同样生效。 │ │ │ │ Table 列 ellipsis.rows 大于 1 时，表体按行数省略并保留原生 title。表头仍是单行。列上有自定义 render 时，表体省略不 │ │ 生效。

## 0.3.1

### Patch Changes

- 表格空白列也支持悬浮和点击变色了

## 0.3.0

### Minor Changes

- 移除 ZbyConfigProvider。应用根节点改由 ReactRouterProLayout 包裹 ConfigProvider、App 和 ZbyIntlProvider；不用布局的页面自行组合这三层。

## 0.2.5

### Patch Changes

- ActionText 改为原生单行省略和自定义操作，支持 type、strong；Table 去掉 shuzhi 前缀悬停名，并给单元格补上与表格背景相同的背景色，避免长内容溢出覆盖后面内容

## 0.2.4

### Patch Changes

- 单元格增加底色

## 0.2.3

### Patch Changes

- 增加 ActionText 语义色和加粗文本能力

## 0.2.2

### Patch Changes

- ：ActionText 改为原生单行省略和自定义操作，并让表格行悬停类名跟随 prefix。

## 0.2.1

### Patch Changes

- 优化 Table 单元格渲染逻辑

## 0.2.0

### Minor Changes

- 新增越南语和缅甸语，主题配置里的预设按钮改为自动换行
