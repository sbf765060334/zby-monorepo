# zby-monorepo 开发约定

本仓库维护子不语内部使用的 React 物料库。组件基于 Ant Design 6 扩展，业务应用可以同时使用 antd 和 `@zby/*`。包的定位和组合示例见 [物料库说明](packages/index.zh-CN.md)。

## 开始修改前

1. 在仓库根目录查看 `git status --short`，对准备修改的文件查看已有差异。保留工作区中与本次任务无关的改动。
2. 从调用方的 import 找到包入口、实现和最近的测试。涉及公开 API 时，再搜索其他包和 Playground 中的调用，确认哪些使用方式需要保持兼容。
3. 修复问题先复现，记录触发条件、实际表现和预期结果。调整组件行为时，先看组件目录的使用文档。涉及表格交互术语和已有设计决策时，查 [术语表](GLOSSARY.md) 和 [ADR](docs/adr)。

## 功能放在哪里

| 工作区 | 负责的内容 | 边界 |
| --- | --- | --- |
| `packages/zby-ui` · `@zby/ui` | 输入、操作、滚动、Table 等基础组件及语言包合并 | 单独放进 antd Form 或普通页面也能使用 |
| `packages/zby-pro` · `@zby/pro` | ProTable、ProLayout、视图管理、弹窗等组合能力 | 在这里处理组件之间的布局、查询和状态协作 |
| `packages/zby-intl` · `@zby/intl` | 国际化实例、Provider、资源合并、日期和数字格式化 | 具体组件的文案归组件所在包 |
| `packages/hooks` · `@zby/hooks` | 跨包复用的 React Hook | 入口是 `packages/hooks/index.ts`，组件专用 Hook 就近维护 |
| `packages/toolkit` · `@zby/toolkit` | localStorage、IndexedDB、写入队列 | 存储键、数据结构和迁移策略由使用方定义 |
| `packages/router-core` · `@zby/router-core` | 路由、页签、KeepAlive、持久化及 React 绑定 | 核心状态与 ProLayout 的菜单、页签显示分开维护 |
| `packages/request` · `@zby/request` | 请求客户端、业务错误、下载、TanStack Query 适配 | 具体接口、登录跳转和提示 UI 留给业务应用 |
| `apps/playground` · `playground` | 组件示例、组合场景和浏览器复现入口 | 使用公开 API 和本地示例数据，独立构建，不参与发包 |

例如，多值输入框解析粘贴内容、保留编辑原文的逻辑属于 `@zby/ui`。筛选胶囊如何分配宽度属于 `@zby/pro`。采购单号最终映射到哪个后端字段由业务页面决定。

## 工具和代码风格

- 在根目录用 pnpm 执行命令。Node 版本范围和 pnpm 版本看 [package.json](package.json)，工作区和依赖覆盖看 [pnpm-workspace.yaml](pnpm-workspace.yaml)。需要安装依赖时运行 `pnpm install`。
- TypeScript 开启严格检查。组件和公开类型用 PascalCase，如 `MultiInput`、`MultiInputProps`。类型导入和导出显式标记 `type`。公共属性用中文 JSDoc 说明默认行为、单位或触发时机。
- 以 [ESLint 配置](eslint.config.js) 为准。TS/TSX 使用两空格、单引号、无分号、LF。按改动路径运行 ESLint，根脚本 `pnpm format` 会自动修改整个仓库。
- 包内使用相对路径，跨包从包名或 `exports` 声明的子路径导入。内部包依赖在使用方的 `package.json` 中声明，沿用 `workspace:*`。运行时共享的 React、antd 等依赖按目标包的 peer 和打包配置处理。
- 修改源文件和构建配置，由构建命令生成 `dist` 和声明产物。依赖变化时同步检查 `pnpm-lock.yaml` 的差异。

## 新增或修改组件

1. 在目标包的 `src/components/<kebab-case>/` 下组织实现、类型、样式和 `__tests__`。简单组件可直接写在 `index.tsx`。文件较多时用目录入口集中导出，参考 [InputNumberRange](packages/zby-ui/src/components/input-number-range/index.tsx)。
2. 在组件目录入口和包的 `src/index.ts` 导出组件及使用方需要的类型。内部测量、样式和状态辅助函数留在组件内。改名时一并检查 `displayName`、文档链接、示例路由、菜单键及测试。
3. 新增独立导入路径时，核对目标包的 `package.json#exports`、`tsdown.config.ts`、[TS 路径映射](tsconfig.base.json) 和 [Playground 别名](apps/playground/vite.config.ts)。Playground 直接引用源码，页面能运行仍需验证构建后的入口和类型声明。
4. 组件文档沿用所在目录的 `index.zh-CN.md`、`index.en-US.md` 或专用 README。公开属性改动同步更新类型、默认值、示例和测试。新增包级能力时检查 [中文总览](packages/index.zh-CN.md) 和 [英文总览](packages/index.en-US.md)。
5. 为有交互的组件补可操作的示例。先复用现有页面，需要独立页面时按下文接入 Playground。

## 多语言与翻译

### 文案归属

| 文案来源 | 维护位置 | 使用方式 |
| --- | --- | --- |
| UI 组件内置文案 | [UI 语言包](packages/zby-ui/src/locales) | `zby.ui.<组件>.*` |
| Pro 组件内置文案 | [Pro 语言包](packages/zby-pro/src/locales) | `zby.pro.<模块>.*` |
| Playground 菜单和示例专用文案 | [playgroundIntl.ts](apps/playground/src/playgroundIntl.ts) | 路由保存标题描述符，渲染时翻译 |
| 调用方提供的标题、单号、名称和用户输入 | 调用方 | 按属性约定渲染，保留原始数据和标识符 |

组件通过 `useIntl()` 取得 `intl`，用 `intl.getMessage(key, 中文回退文案, values)` 读取内置文案。覆盖按钮、占位符、空状态、加载与失败提示、确认框、`title` 和 `aria-label`。显式传入的文案优先，沿用现有属性对空字符串和 `null` 的约定。

### 新增或修改译文

1. 先看文案出现的位置、指向的对象和触发后的结果，再检索同模块四种语言的已有表达。区分“清空输入”“重置筛选”“删除视图”。同一动作沿用同一术语，中文相同但语境不同的文案可保留独立的键。
2. 以简体中文为语义基准，同步维护 `zh_CN.ts`、`en_US.ts`、`vi_VN.ts`、`my_MM.ts`，对应 `zh-CN`、`en-US`、`vi-VN`、`my-MM`。中文回退文案与中文资源一致。按钮使用简短动作词，确认框说明作用对象和后果，错误提示只提供可执行的恢复方式。
3. 按完整语义翻译，允许调整词序，保持数字、否定、范围和插值变量含义一致。例如 `zby.pro.table.batchActions` 把“批量操作（已选 {{count}} 个）”作为一条消息。标点、空格和量词由语言包决定，修改 `tagOverflow`、`tagLabelSeparator` 这类片段时核对拼接后的成品。
4. 切换语言时更新已打开的菜单、页签、列标题、弹层和无障碍名称，保留选中值与编辑状态。缓存译文的 `useMemo`、`useCallback` 依赖中包含 `intl`，同一语言的资源更新也要生效。批量格式化日期与数字时按语言和选项复用 [格式化器](packages/zby-intl/src/index.zh-CN.md)。

检查 [UI 键测试](packages/zby-ui/src/locales/__tests__/keys.test.ts) 或 [Pro 键测试](packages/zby-pro/src/locales/__tests__/keys.test.ts) 后，另核对非空译文、插值变量及实际含义。使用真实参数切换四种语言，检查中文回退是否掩盖漏译、长文案是否挤掉操作、缅甸文字形上下是否被裁切。无法确认的译法在交付时标明具体键和语境。

涉及语言包接入时，从 `@zby/ui/locale/zh_CN` 等公开子路径按语言导入。按 [合并规则](packages/zby-ui/src/locale/index.zh-CN.md) 和 [Playground 入口](apps/playground/src/main.tsx) 组合相同语言的资源，后传入的包可覆盖同名键。包内 `src/locale/intl-resources.ts` 保持内部使用。

## 视觉设计与主题

- **对照同类控件**。先选最接近的 antd 控件或仓库组件，在相同字号、尺寸、变体和容器内并排检查高度、文字基线、内边距、图标与清空按钮。复合控件在 Form 和 ProTable 中分别验证，容器特有的样式留在容器层。
- **使用主题值**。通过 `theme.useToken()` 取色彩、字号、行高、间距、圆角、阴影和动效。状态色按用途选择语义 token。注册样式时沿用 `cssVar ?? token`，需要数值运算或测量时用 `token` 或实际 DOM 尺寸。避免把默认主题下测得的像素值当成所有密度的尺寸。
- **限定样式范围**。简单布局可用 `style`。伪类、嵌套选择器和 antd 覆盖参考 [InputNumberRange](packages/zby-ui/src/components/input-number-range/style/index.ts) 与 [ProModal](packages/zby-pro/src/components/pro-modal/style/index.ts)。用 `getPrefixCls` 获取前缀，注册路径区分包、组件及前缀。开放定制时沿用 `classNames`、`styles` 等语义节点，保留调用方样式。
- **适配可用空间**。先确定哪些内容可收缩、哪些操作要保留。宽度计算包含图标、间距、内边距和边框。容器变窄时按组件约定省略、折叠或换行，变宽后恢复。省略只改变显示，保留完整值和查看途径。
- **控制动效**。过渡只作用于需要动画的属性。编辑和展示内容互换时检查中间帧，避免文字重叠、焦点丢失或相邻控件跳动。局部问题在对应节点修复，保留外层焦点反馈。自定义动效遵循主题的 `motion` 设置，关闭动画时也要正确完成状态切换。

## UI 交互与可访问性

按改动涉及的交互选择下列检查，先用鼠标操作，再用键盘走同一路径。

| 场景 | 实现与验收 |
| --- | --- |
| 表单控件 | 沿用 antd 的尺寸、变体、校验状态和 ref 约定。显式属性优先，未传时尊重 `ConfigProvider`、`Form.Item`。只读保留适用的聚焦与复制能力，禁用时鼠标和键盘均不能修改值 |
| 输入与编辑 | 区分受控值、初始值和编辑原文，说明清空值与回调时机。验证输入法组合、选区粘贴、清空、回填、重置和父组件等值重渲染。多值输入见 [ADR-0003](docs/adr/0003-multi-input.md) |
| 按钮与快捷操作 | 优先使用原生按钮语义，非提交操作避免误提交表单。纯图标操作提供本地化的 `aria-label`，`title` 只作补充。验证 Tab 焦点可见、Enter 或空格激活一次，重要操作可通过键盘找到。参考 [ActionIcon](packages/zby-ui/src/components/action-icon/index.zh-CN.md) |
| 展开、弹层与复合控件 | 区分焦点在控件内部移动和真正离开。按组件约定检查打开后的焦点、Escape 关闭、关闭后的焦点去向。点击清空、关闭标签或行内按钮时，验证不会意外触发外层点击、行选择或提交 |
| 异步操作 | 区分加载中、成功无数据和请求失败。加载生效后防止重复执行，结束或失败后恢复可操作状态。检查外露按钮与更多菜单行为一致，加载图标出现时不挤走相邻操作。参考 [操作列规则](packages/zby-pro/src/components/pro-table/table-actions/README.md) |

## Table 和 ProTable

先用最小示例判断问题出现在哪一层。普通 `@zby/ui` Table 也能复现时先查表格层，只有 ProTable 组合场景出现时再查控制器、筛选和视图配置。

- **Table 源码分叉**。改外层前读 [UPSTREAM.md](packages/zby-ui/src/components/table/UPSTREAM.md)，改内层或升级上游前读 [RC_TABLE_FORK.md](packages/zby-ui/src/components/table/RC_TABLE_FORK.md)。`RcTableInner` 仅供本库 Table 使用，保留上游风格。新增上游补丁同时更新对应清单，避免影响 antd 官方 Table。
- **列宽、滚动与合计**。按改动核对 [列宽拖拽](docs/table-column-resize-regression.md) 和 [固定列阴影](docs/table-shadow-overflow-regression.md)。合计单元格使用最终显示列的 `column.index`，选择列、展开列和内部填充会影响物理位置，见 [合计说明](packages/zby-pro/src/components/pro-table/README.md)。
- **筛选与查询**。从 [控制器](packages/zby-pro/src/components/pro-table/controller.ts) 区分编辑中的 `query` 与已提交的 `committedQuery`。改筛选时验证输入、提交、翻页、刷新、重置及视图恢复，避免未提交的条件提前进入请求。
- **筛选布局**。从 [SearchFields](packages/zby-pro/src/components/pro-table/search-region/components/SearchFields.tsx) 和 [宽度计算](packages/zby-pro/src/components/pro-table/search-region/search-control-layout.ts) 入手。保留调用方显式宽度，分别检查空值、长内容、空间不足和焦点切换时的表现。
- **操作列**。改按钮外露、折叠或加载态时，先看 [当前布局决策](docs/adr/0002-pro-table-actions-simplified-layout.md) 和 [加载态回归用例](docs/pro-table-actions-loading-regression.md)。

## 其他包的修改入口

- 改路由、页签恢复或缓存时，先读 [Router Core 说明](packages/router-core/src/index.zh-CN.md)。标题使用描述符，在渲染处翻译，切换语言时保持路由和页签状态。
- 改请求流程时，先读 [请求客户端说明](packages/request/src/index.zh-CN.md)。分别验证 HTTP 错误、业务 `errCode` 和登录失效。涉及取消或重试时，再验证 `@zby/request/react-query` 适配层。
- 改格式化、资源合并或语言切换时，查 [国际化说明](packages/zby-intl/src/index.zh-CN.md)。涉及格式化性能时按 [性能记录](docs/intl-formatters-performance.md) 对比改动前后的结果。

## Playground 和验收

新增示例页放在 `apps/playground/src/pages/<组件名>Playground/`，复用 [ComponentPlayground](apps/playground/src/components/ComponentPlayground.tsx)。在 [routes.tsx](apps/playground/src/routes.tsx) 通过 `lazyPage` 注册，用 `menuTitle` 声明标题，并在 [playgroundIntl.ts](apps/playground/src/playgroundIntl.ts) 补齐四种语言的菜单文案。

从根目录按改动范围选择检查。下表以 UI 包为例，其他包使用各自的包名。

| 场景 | 命令或验收方法 |
| --- | --- |
| 修改单个组件 | `pnpm --filter @zby/ui test multi-input`，将最后一项替换为目标测试路径片段，确认实际命中了用例 |
| 修改包内行为或类型 | `pnpm --filter @zby/ui test`、`pnpm --filter @zby/ui typecheck`，对改动文件运行 `pnpm exec eslint <路径>` |
| 变更公开 API 或依赖 | `pnpm --filter @zby/ui build`，核对 ESM、CJS、类型声明，并检查受影响的消费包 |
| 修改语言包 | `pnpm --filter @zby/ui test locales` 或 `pnpm --filter @zby/pro test locales`，再按上文核对四种语言的实际显示 |
| 修改布局、动画或交互 | `pnpm dev`，在真实浏览器复现并复验。按改动覆盖浅色与深色、默认与紧凑密度、自定义前缀、宽窄容器及相关交互状态。记录实际验证的组合 |
| 修改示例或路由 | `pnpm --filter playground build`，打开对应路由确认菜单、示例和交互可用 |
| 跨包改动 | `pnpm check` 执行类型检查和 ESLint，`pnpm test` 运行测试，`pnpm build` 构建 `@zby/*` 包。Playground 需单独构建 |

修复缺陷时，优先补能在修复前失败、修复后通过的回归用例。交付前核对 `git diff --check`、`git status --short` 和新增文件，说明改动范围、已验证结果以及未运行或未通过的检查和原因。

## 版本与发布

只有任务包含版本或发布操作时，才按 [发布说明](packages/publish.zh-CN.md) 和仓库的 [publish-packages 技能](.agents/skills/publish-packages/SKILL.md) 处理。按每个包的公开 API 兼容性判断版本级别，破坏性改动写明迁移方式。Playground 不参与发布。令牌和私有凭据留在本机配置中。
