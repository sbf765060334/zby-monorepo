# @zby/pro

## 6.1.0

### Minor Changes

- - components/pro-table/search-region/components/SearchFields.tsx：接入 MultiInput 内置自适应筛选控件，统一在自适应筛选控件根节点挂载过渡类并在连续输入、容器缩放、密度切换与折叠校准期抑制过渡，支持多选 Select 溢出自动响应式折叠与过渡解耦
  - components/pro-table/search-region/search-control-layout.ts：新增 MultiInput 文本与标签双态测宽、Select 大号字号/前缀/labelInValue 测宽及响应式标记辅助，将日期后缀测宽间距与 paddingXS 对齐
  - components/pro-table/style/index.ts：统一自适应筛选控件根节点 width/min-width 过渡并兼容 prefers-reduced-motion，移除响应式 Select 对宽度过渡的高权重覆盖，将日期筛选后缀左侧间距调整为 paddingXS
  - components/pro-table/interface.ts：更新 ProTableFilter.render 注释，明确内置自适应筛选控件清单与自管宽度控件边界
  - components/pro-table/README.md：新增筛选控件宽度与过渡说明及内置控件对照表
  - components/pro-table/utils/tag-label-resolver.ts：多值筛选标签分隔符改为在渲染时按当前语言环境动态读取
  - components/pro-table/**tests**/ProTable.test.tsx：补充 MultiInput 内联筛选、根节点宽度过渡类、显式宽度让位、自管宽度控件及输入/密度抑制过渡回归测试
  - components/pro-table/search-region/**tests**/search-control-layout.test.ts：补充 MultiInput、Select 响应式标签/前缀/大号字号及日期后缀间距测算单测
  - components/pro-table/utils/**tests**/search-tags.test.tsx：补充多语言切换下多值标签分隔符动态更新测试
  - components/pro-layout/header/PageTabs.tsx：统一页签固定上限与拖拽限制提示的默认文案表达
  - components/pro-layout/theme/ThemeSeedConfigDialog.tsx：复用抽离的主题提示词默认常量
  - components/pro-layout/**tests**/ProLayout.test.tsx：同步更新固定页签上限提示文案断言
  - locale/theme-seed-defaults.ts：抽离主题种子配置提示词与引导语默认值常量
  - locales/zh_CN.ts：同步页签提示文案、引用主题提示词默认常量并补充筛选多值分隔符资源
  - locales/en_US.ts：更新页签、主题与筛选标点英文译文并补充多值分隔符资源
  - locales/vi_VN.ts：校对并完善越南语译文与筛选多值分隔符资源
  - locales/my_MM.ts：校对并完善缅甸语译文与筛选多值分隔符资源
  - locales/**tests**/keys.test.ts：切换为共用多语言键、插值变量与译文质量校验工具

### Patch Changes

- Updated dependencies
  - @zby/ui@0.7.0

## 6.0.2

### Patch Changes

- a735a1b: - components/pro-view-management/adapters.ts：IndexedDB 开库、排队和 SSR 降级改为调用 @zby/toolkit，视图库名和 load/update 契约保持不变
  - components/pro-layout/locale/useLocalePreference.ts：语言偏好改为通过 toolkit 读写，继续按裸字符串保存
  - components/pro-layout/theme/useThemePreference.ts：主题偏好改为通过 toolkit 读写，继续兼容旧版裸字符串并保存原 JSON 结构
  - components/pro-layout/theme/useThemeSeedPreference.ts：主题种子改为通过 toolkit 读写，继续保存原 JSON 和 nested config
  - components/pro-layout/search/RouteSearch.tsx：最近搜索改为通过 toolkit 读写，继续保存原 JSON 字符串数组
  - package.json：增加 @zby/toolkit 依赖，移除直接依赖 idb-keyval
  - tsdown.config.ts：将 @zby/toolkit 列为外部依赖，避免打进包内
- Updated dependencies [a735a1b]
- Updated dependencies [a735a1b]
  - @zby/router-core@0.2.1
  - @zby/toolkit@0.2.0

## 6.0.1

### Patch Changes

- 81df864: - components/pro-table/style/index.ts：统一操作按钮与更多入口的垂直顶部对齐，修复常驻图标槽位改变行内基线后产生的高低差，保持横向、多行网格及 loading 切换时对齐。

## 6.0.0

### Major Changes

- f289419: - components/pro-table/table-actions/ProTableActions.tsx：常态和 loading 共用图标槽位与宽度预算，图标展示时只压缩列内文案；分离按钮点击区域与列宽，修复链接确认前跳转及菜单确认项失效后无法收起的问题，统一操作控件的 border-box 盒模型。
  - components/pro-table/table-actions/measurement.ts：新增操作尺寸测量，统一采用包含图标、间距和文案的 4em 最小列宽，计入显式最小宽度、图标外框、语义样式及链接尺寸，并响应字体和异步图片变化。此行为替代原有 3em 文字阈值及短文案豁免，窄容器可能更早收纳操作；需要保持旧版外露数量时，应增大操作区宽度或调整布局。未移除或改名公开 API。
  - components/pro-table/table-actions/layout.ts：按列合并自然宽度预算，保持 loading 切换前后的网格轨道和相邻操作位置稳定。
  - components/pro-table/style/index.ts：集中注册操作栏、固定图标槽位、文字省略和字体测量样式，支持操作栏脱离表格单独使用。
  - components/pro-table/table-actions/README.md：说明统一最小列宽、loading 空间回收、语义样式、链接确认和盒模型规则，并链接浏览器回归说明。
  - components/pro-table/table-actions/**tests**/ProTableActions.test.tsx：补充 loading 布局、交互区域、样式优先级、尺寸变化与确认后链接跳转的回归覆盖。
  - components/pro-table/table-actions/**tests**/measurement.test.ts：覆盖最小列宽、显式宽度、图标外框、语义内容盒模型和浏览器尺寸解析。
  - components/pro-table/table-actions/**tests**/layout.test.ts：验证自然列宽聚合与统一最小列宽下的收纳、恢复行为。

## 5.3.7

### Patch Changes

- 61b0bdb: - components/pro-modal/ProModal.tsx：移除动态高度测量、探针、观察器及额外包装，恢复 Modal 属性和自定义渲染的直接透传。
  - components/pro-modal/style/index.ts：视口高度不超过 600px 时收缩上下留白，不超过 360px 时让整个弹窗滚动；正常高度保留 body 滚动和两种高度模式。
  - components/pro-modal/interface.ts：说明 CSS 高度断点与自定义内联样式的优先级。
  - components/pro-modal/**tests**/ProModal.test.tsx：保留属性透传与渲染测试，补充自定义渲染和无 ResizeObserver 环境的验证。

## 5.3.6

### Patch Changes

- Updated dependencies [3b684f8]
  - @zby/ui@0.6.4

## 5.3.5

### Patch Changes

- Updated dependencies [c7b368d]
  - @zby/ui@0.6.3

## 5.3.4

### Patch Changes

- 718083f: - components/pro-modal/style/index.ts：将主题 token 合并及视口高度表达式准备移入样式生成回调。
  - components/pro-view-management/style/index.ts：将主题 token 合并及组件选择器准备移入样式生成回调。
  - components/pro-table/style/index.ts：将主题 token 合并、选择器及间距准备移入样式生成回调。
  - components/pro-layout/styles/index.ts：将纯样式表达式准备移入注册回调，按主色复用侧栏色板，保留布局尺寸和根节点 CSS 变量的动态更新。
  - `components/pro-layout/__tests__/styles.test.tsx`：补充主色、密度及嵌套前缀变化时的样式更新回归测试。
- Updated dependencies [718083f]
  - @zby/ui@0.6.2

## 5.3.3

### Patch Changes

- `table-actions/ProTableActions.tsx`：操作栏隐藏或脱离文档时跳过尺寸测量并保留有效布局，恢复可见或重新挂载后重新计算，仍正常收纳参与布局的零宽度操作栏。
- `table-actions/__tests__/ProTableActions.test.tsx`：补充隐藏、首次显示、零宽度、重新挂载、隐藏期间更新操作，以及语言和主题切换后的测量回归测试。

## 5.3.2

### Patch Changes

- Updated dependencies
  - @zby/intl@0.2.0
  - @zby/ui@0.6.1

## 5.3.1

### Patch Changes

- 优化 ProTableActions 尺寸监听生命周期，复用观察器并合并重复测量通知，消费同步测量已覆盖的 DOM 变更，保留窄宽度收纳、恢复以及语言、主题和字体变化后的测量。

  统一外露按钮与更多菜单的 loading 状态，支持延迟、自定义图标、图标位置和加载期间的操作拦截。修复修改延迟后错误恢复点击、外露与收纳切换重新计时，以及并发计时更新被覆盖的问题；保留异步确认和现有公开参数，并补充回归测试及使用说明。

## 5.3.0

### Minor Changes

- 8c9459e: 为 Table 和 ProTable 的自定义 summary 增加显示列上下文及公开类型，提供应用列可见性、顺序、固定和视图配置后的业务叶子与系统列索引。自动协调列宽填充和滚动条空间，保留单参数回调、旧自定义单元格及 Fragment 的兼容性，并在普通数据更新时稳定上下文引用。

  补充列设置、视图保存恢复、动态行选择、展开列、分组、固定合计及列宽拖拽的回归测试与中英文文档，同时修正项目 ESLint 和 TypeScript 检查中的类型声明、测试类型、项目引用及 ES2020 兼容问题。

### Patch Changes

- Updated dependencies [8c9459e]
  - @zby/ui@0.6.0

## 5.2.1

### Patch Changes

- Updated dependencies [66b8707]
  - @zby/ui@0.5.2

## 5.2.0

### Minor Changes

- 5209ff9: - types.ts：新增可选属性 searchHistoryLimit，允许业务侧配置路由搜索历史记录上限。
  - ProLayout.tsx：将 searchHistoryLimit 传递给内置路由搜索组件。
  - search/RouteSearch.tsx：默认历史记录上限由 8 条调整为 20 条，支持自定义上限、禁用历史及运行时裁剪持久化记录。
  - **tests**/ProLayout.test.tsx：覆盖默认上限、自定义上限、边界值、去重及动态调整行为。
  - index.zh-CN.md：补充 searchHistoryLimit 的中文说明、默认值和使用方式。
  - index.en-US.md：同步 searchHistoryLimit 的英文说明及 API 文档。

## 5.1.0

### Minor Changes

- 9d9b997: 金额列新增 fieldProps.intlProps 格式化选项透传，支持独立配置 minimumFractionDigits 和 maximumFractionDigits，以及分组等 Intl.NumberFormatOptions。显式小数位优先于 precision，只调整未显式配置的另一侧位数，保留默认固定两位及原有币种、符号行为；统一调用 @zby/intl 的 formatNumber，补充配置类型提示、使用文档和回归测试。

## 5.0.1

### Patch Changes

- 2253c45: 将 ProTableActions 长文案最小可见宽度从 2em 提高到 3em，避免只剩一个汉字和省略号时仍保持外露；数量模式和网格模式均更早收纳，保留短文案完整显示及更多入口裁剪规则。补充 14px、16px 字号下的阈值边界、网格减列和变宽恢复测试，并同步使用文档和 ADR。

## 5.0.0

### Major Changes

- components/pro-table/interface.ts：将 ProTableActions 的 layout 收窄为 maxRows、maxColumns，移除 direction 和 layout.visibleCount，新增顶层 maxVisibleCount；同时配置时以 layout 为准，不再支持 'all'。
- components/pro-table/table-actions/layout.ts：统一文字阈值、末尾逐项收纳及恢复流程；网格在行列上限内减少列数，普通横向布局保留短文案优先的宽度分配。
- components/pro-table/table-actions/ProTableActions.tsx：默认入口统一为本地化的“更多”和向下图标，文字至少保留 2em，极窄时省略或裁剪更多入口，避免撑出操作列；保留权限过滤、Tooltip 和异步确认行为。
- `components/pro-table/table-actions/__tests__`：覆盖配置优先级、逐项收纳、单列排列、动态文案、极窄入口和宽度恢复，共 73 项测试通过。
- components/pro-table/table-actions/README.md：更新新 API、宽度约束约定及迁移说明；Playground 为操作入口设置 width="100%"。
- docs/adr/0002-pro-table-actions-simplified-layout.md：记录收窄配置及统一收纳策略，替代 ADR-0001。

## 4.1.0

### Minor Changes

- components/pro-table/ProTable.tsx：接入挂载时恢复所选视图策略，并向 ref 和 onReady 暴露同一个 restoreActiveView 方法。
- components/pro-table/interface.ts：新增 views.restoreOnMount、autoRequest="onMount" 及 restoreActiveView 类型，补充默认行为、调用时机与异常约定。
- components/pro-table/hooks/useResolvedProTableConfig.ts：解析新增的自动查询策略，保持默认不查询。
- components/pro-table/hooks/useAutoRequest.ts：支持每轮成功初始化后自动查询一次，覆盖缓存重挂，保留原首次查询及补查规则。
- components/pro-table/hooks/useProTableReady.ts：在就绪通知中提供 restoreActiveView，继续避免回调同步查询与自动查询重复执行。
- components/pro-table/hooks/useRestoreActiveView.ts：提供稳定的恢复入口，读取最新已提交上下文，在未就绪、视图关闭或卸载后拒绝调用。
- components/pro-table/hooks/useViewInitialization.ts：显式开启恢复时应用所选视图的完整保存快照，缓存重挂丢弃临时条件及旧 queryOverlay。
- components/pro-table/hooks/index.ts：导出内部主动恢复 hook。
- components/pro-table/view-management/useViewPersistence.ts：统一快照恢复逻辑，主动恢复只还原条件、排序及列和筛选偏好，不隐式查询或保存。
- components/pro-table/controller.ts：恢复视图时立即作废在途请求，防止忽略 AbortSignal 的旧请求晚返回后覆盖或回滚新状态。
- components/pro-table/store/view-store.ts：增加临时恢复轮次标识，通知表格清除未写入视图偏好的拖拽列宽。
- components/pro-table/table-region/useProTableColumnResize.ts：恢复视图时清除非受控临时列宽，同时保留业务受控列宽的优先级。
- `components/pro-table/__tests__/ProTable.test.tsx`：覆盖缓存重挂恢复、默认视图、主动恢复、初始化及卸载边界、请求失败和竞态、StrictMode 去重与临时列宽恢复。

## 4.0.0

### Major Changes

- components/pro-table/hooks/useResolvedProTableConfig.ts：将 autoRequest 默认值由 true 改为 false，属于破坏性行为变更；依赖进入页面自动查询的用法须显式传入 autoRequest，手动查询可在 onReady 中调用 controller.submitQuery()。
- components/pro-table/ProTable.tsx：新增 onReady 就绪通知，在默认或视图状态提交后、首次自动查询及初始化补查前执行，保留 onControllerReady 的原有时机。
- components/pro-table/hooks/useProTableReady.ts：每轮成功初始化仅通知一次，支持缓存重挂与 StrictMode，并识别回调同步发起的请求以避免重复自动查询。
- components/pro-table/hooks/useAutoRequest.ts：统一调度首次查询与视图初始化补查，读取最新请求状态，按初始化作用域去重，避免重新开启开关时重放已关闭的补查。
- components/pro-table/hooks/useViewInitialization.ts：按 controller、适配器及作用域保留视图运行态，缓存复用不再重复消费 queryOverlay 或覆盖查询；就绪后再调度补查，重试使用独立轮次，异步加载采用最新已提交字段配置，并正确处理加载失败及同步异常。
- components/pro-table/view-management/useViewPersistence.ts：临时视图随 controller 存活并按作用域隔离，避免卸载后丢失或切换作用域时串用。
- components/pro-table/search-region/components/ProTableViewManagement.tsx：比较脏态时按当前字段配置规范化双方快照，避免默认偏好差异导致误脏，同时保留原始保存快照。
- components/pro-table/search-region/components/SearchViewManagementMount.tsx：传递当前字段配置的快照规范化函数。
- components/pro-table/search-region/SearchRegion.tsx：接入视图快照规范化函数并补齐记忆化依赖。
- components/pro-table/search-region/types.ts：补充视图快照规范化函数的内部类型。
- components/pro-table/interface.ts：导出 ProTableReadyInfo 并声明 onReady，补齐组件属性及嵌套配置的默认值、生命周期和 controller 管理约定注释。
- components/pro-table/hooks/index.ts：导出内部就绪通知 hook。
- components/pro-table/index.ts：导出 ProTableReadyInfo 类型。
- index.ts：从包入口导出 ProTableReadyInfo 类型。
- `components/pro-table/__tests__/ProTable.test.tsx`：覆盖默认关闭自动查询、缓存复用、视图脏态、就绪通知、请求去重、失败重试、异步字段配置和 StrictMode 等回归场景。
- components/pro-layout/theme/ThemeSeedPreview.tsx：显式开启自动查询，保持主题预览的初始数据展示。

## 3.1.2

### Patch Changes

- components/pro-table/search-region/search-control-layout.ts：将 Select 的 tags 模式纳入多选宽度测量，修复多个自由输入标签被当作单选文本计算导致的裁切。
- `components/pro-table/search-region/__tests__/search-control-layout.test.ts`：覆盖自由输入标签、标签折叠、占位符、标签增删、紧凑主题和显式宽度的回归测试。

## 3.1.1

### Patch Changes

- Updated dependencies
  - @zby/ui@0.5.1

## 3.1.0

### Minor Changes

- components/pro-table/interface.ts：新增筛选项 disabled 可选属性，明确禁用优先级及自定义控件透传约定。
- components/pro-table/search-region/components/SearchFields.tsx：将筛选项禁用状态传给控件，保留当前值，阻止禁用项通过 setValue 编辑，并展示锁图标及禁用语义。
- components/pro-table/search-region/search-control-layout.ts：补充控件 disabled 类型，兼容日期和时间范围的单端禁用配置。
- components/pro-table/style/index.ts：使用主题 token 展示胶囊禁用背景、虚线边框、禁用光标与占位符颜色，保留控件自身禁用和筛选项禁用的区别。
- `components/pro-table/__tests__/ProTable.test.tsx`：覆盖保留筛选值、动态恢复编辑、控件独立禁用及更多筛选中的日期范围禁用。

## 3.0.1

### Patch Changes

- components/pro-table/table-actions/ProTableActions.tsx：修复网格及普通纵向布局中按钮铺满槽位导致右侧留白可点击的问题，按钮默认按内容收缩并限制最大宽度，保留显式 width/block 配置。
- `components/pro-table/table-actions/__tests__/ProTableActions.test.tsx`：增加短按钮槽位留白、确认框触发边界和显式按钮宽度的回归测试。
- components/pro-table/table-actions/README.md：补充槽位宽度与按钮点击区域的说明。

## 3.0.0

### Major Changes

- components/pro-table/interface.ts：移除 ProTableActions 顶层 visibleCount、showAll，改用互斥的 layout 数量/网格配置，新增整体 width。
- components/pro-table/table-actions/ProTableActions.tsx：支持按行或列排列、自然列宽、受限宽度下文案省略及极窄收纳，修复 padding 测量、动态文案更新和异步确认 Promise 透传；按模式展示省略号或更多文案与向下箭头。
- components/pro-table/table-actions/layout.ts：新增短按钮按需占用、长按钮反复均分剩余空间的宽度分配算法。
- `components/pro-table/table-actions/__tests__/ProTableActions.test.tsx`：覆盖网格容量、尺寸变化、异步确认、定制入口及四种语言在明暗主题下的表现。
- `components/pro-table/table-actions/__tests__/layout.test.ts`：覆盖宽度分配、空间充足和零空间边界。
- components/pro-table/table-actions/README.md：补充新配置用法、旧 API 迁移说明和异步确认示例。
- components/pro-table/table-actions/index.ts：导出 ProTableActionsLayout 类型。
- components/pro-table/index.ts：导出 ProTableActionsLayout 类型。
- index.ts：从包入口导出 ProTableActionsLayout 类型。
- locales/zh_CN.ts：增加更多入口的简体中文文案。
- locales/en_US.ts：增加更多入口的英文文案。
- locales/vi_VN.ts：增加更多入口的越南文文案。
- locales/my_MM.ts：增加更多入口的缅甸文文案。

## 2.0.5

### Patch Changes

- pro-layout/lazyPage.ts：区分请求失败和 lazy 实例报废，渲染失败后的 preload 不再挡住错误边界重试
- `pro-layout/__tests__/LazyRoutes.test.tsx`：覆盖预取成功、进行中、再次失败后的重试，以及预取失败后的渲染错误重试
- pro-layout/index.zh-CN.md：补充渲染失败后 preload 不阻挡重试，并复用进行中的预取
- pro-layout/index.en-US.md：补充渲染失败后 preload 不阻挡重试，并复用进行中的预取

## 2.0.4

### Patch Changes

- content-container/style.ts：footer 内边距改为上下 paddingXS、左右 padding，与 Drawer footer 一致
- `__tests__/ContentContainer.test.tsx`：断言 footer 使用 paddingXS 和 padding

## 2.0.3

### Patch Changes

- Updated dependencies
  - @zby/ui@0.5.0

## 2.0.2

### Patch Changes

- interface.ts：columnEmptyText 改为传给 Table，列 emptyText 继承 Table
- table-region/TableRegion.tsx：把 columnEmptyText 传给 Table
- utils/columns.ts：列 emptyText 保留在传给 Table 的列定义上
- `utils/__tests__/columns.test.ts`：断言列 emptyText 仍留在列定义上
- Updated dependencies
  - @zby/ui@0.4.0

## 2.0.1

### Patch Changes

- Updated dependencies
  - @zby/router-core@0.2.0

## 2.0.0

### Major Changes

- ProModal.tsx：去掉内部 ScrollArea，内容直接交给 Modal，由内容区 CSS 滚动
- interface.ts：删除 scrollAreaProps，保留 bodyHeightMode 和 viewportMaxHeight
- pro-modal/style/index.ts：内容区改回 overflow auto，fill 模式用 flex-basis 0 传递剩余高度
- ProModal.test.tsx：去掉 ScrollArea 断言，改为检查内容直接位于 modal body
- pro-table/style/index.ts：筛选面板按 1fr 铺满 fill 内容区
- pro-view-management/style/index.ts：去掉视图列表自己的 overflow，改由弹窗内容区滚动
- `pro-view-management/__tests__/index.test.tsx`：断言列表样式不再包含 overflow-y:auto

## 1.0.1

### Patch Changes

- pro-modal/style/index.ts：fill 模式把确定高度传过 ScrollArea，两种模式都把内容宽度限制在 viewport 内
- Updated dependencies
  - @zby/ui@0.3.3

## 1.0.0

### Major Changes

- IconDrawerMenu.tsx：一级菜单停留阈值改为 100ms，短暂掠过不切换 Drawer
- styles/index.ts：页签未固定图标在移入 100ms 后才露出，页签变色和点击仍立即生效
- ProModal.tsx：内容区改由 ScrollArea 滚动，并支持 viewportMaxHeight
- interface.ts：bodyHeightMode 的 height 改为 fill，新增 scrollAreaProps 和 viewportMaxHeight
- style/index.ts：弹窗滚动交给 ScrollArea，fill 模式撑满视口预算
- ColumnSettings.tsx：列设置弹窗改用 fill
- TableSettings.tsx：表格设置弹窗改用 fill
- ViewManagementModal.tsx：视图管理弹窗改用 fill

## 0.3.12

### Patch Changes

- 页签文案禁止选中

## 0.3.11

### Patch Changes

- ProLayoutContentContainer.showBreadcrumb 改为 hideBreadcrumb

## 0.3.10

### Patch Changes

- Updated dependencies
  - @zby/ui@0.3.2

## 0.3.9

### Patch Changes

- ProLayout 优化调整

## 0.3.8

### Patch Changes

- 给容器组件增加了最小宽度

## 0.3.7

### Patch Changes

- 移出更多按钮上的 title

## 0.3.6

### Patch Changes

- Updated dependencies
  - @zby/ui@0.3.1

## 0.3.5

### Patch Changes

- ProTable 导出 useControllerSelector 和 shallow

## 0.3.4

### Patch Changes

- 去掉 ProTableActions 暴露按钮的左右内边距

## 0.3.3

### Patch Changes

- ProTableActions 增加 showAll

## 0.3.2

### Patch Changes

- 修改 ProTableActions 的 hidden 为 show

## 0.3.1

### Patch Changes

- 新增 layout.header

## 0.3.0

### Minor Changes

- 移除 ZbyConfigProvider。应用根节点改由 ReactRouterProLayout 包裹 ConfigProvider、App 和 ZbyIntlProvider；不用布局的页面自行组合这三层。

### Patch Changes

- Updated dependencies
  - @zby/ui@0.3.0

## 0.2.12

### Patch Changes

- 移出 tag、progress、code、jsonCode 列值类型

## 0.2.11

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.5

## 0.2.10

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.4

## 0.2.9

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.3

## 0.2.8

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.2

## 0.2.7

### Patch Changes

- 修改页签圆角

## 0.2.6

### Patch Changes

- 修改时间控件宽度计算异常问题

## 0.2.5

### Patch Changes

- 允许没有索引签名的 interface 作为 ProTable 的 Query。已声明的查询字段类型保持不变。

## 0.2.4

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.1

## 0.2.3

### Patch Changes

- Updated dependencies
  - @zby/router-core@0.1.1

## 0.2.2

### Patch Changes

- 1. 修复筛选区长内容撑出页面，以及日期时间框预选时宽度不更新的问题。2. ：允许没有索引签名的 interface 作为请求体和查询参数。

## 0.2.1

### Patch Changes

- 修复个性化预设锁定明暗主题的问题。

## 0.2.0

### Minor Changes

- 新增越南语和缅甸语，主题配置里的预设按钮改为自动换行

### Patch Changes

- Updated dependencies
  - @zby/ui@0.2.0
