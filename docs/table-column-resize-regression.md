# columnResize 表体可用宽度回归

## 根因

表体宽度通过 `clientWidth` 传给列拖拽布局，填充列使用剩余空间。
固定表头的空表使用 `overflow-y: auto`，非空表使用 `scroll`；
切换时可能出现滚动条占宽，但表体边界框和 offset 尺寸不变。

`@rc-component/resize-observer@1.1.2` 会按边界框和 offset 尺寸去重，
过滤这次 content box 变化。原有布局 effect 也没有空／非空状态依赖，
使填充列保留加载前的宽度。

## 修复

- 空／非空切换、scroll.y 和 thinScrollbar 更新后，在布局 effect 中重新测量。
- columnResize 的原生表体改用局部原生 ResizeObserver，检查 clientWidth；
  只在宽度变化时安排一次动画帧，合并通知，并在卸载时取消。
- 复用同一次测量结果；只在尺寸变化时提交状态。
- 每次提交只比较表体 DOM 引用，节点实际改变时才重新绑定观察器；
  延迟挂载或替换自定义表体时，按新节点的初始可用宽度更新布局。
- 拖拽未结束时同步重建临时布局，以当前拖拽结构判断填充列增删；
  生命周期内直接提交结构更新，不调用 flushSync，不提前提交用户列宽。
- 保留隐藏表格的有效宽度，继续共享表头、表体、合计的列布局。

填充列算法、业务列宽、纵向滚动策略保持原有语义。
业务列超宽时不添加填充列，横向滚动继续工作。

## 自动测试

```sh
pnpm --filter @zby/ui test
pnpm --filter @zby/ui typecheck
pnpm --filter @zby/ui build
pnpm --filter @zby/pro test -- src/components/pro-table/__tests__/summary.test.tsx src/components/pro-table/__tests__/ProTable.test.tsx src/components/pro-table/table-region/__tests__/useProTableColumnResize.test.tsx
```

Table 新增的回归通过公开组件输入和 DOM 输出验证：

- 外框始终为 1248px，空表加载数据后，表体可用宽度降为 1238px；
  填充列由 80px 降为 70px，清空后恢复。覆盖 large 和 small。
- 无 React 更新，仅 clientWidth 改变时重新布局，覆盖滚动条出现／消失、
  可用空间增大／缩小，以及小于 1168px 业务列总宽时保留真实横向滚动。

两类测试都先在修复前的相应代码路径上确认失败，再验证通过。
jsdom 的尺寸模拟只验证触发与布局计算，实际滚动溢出由浏览器测试验证。

## 真实浏览器回归

先启动独立端口的 Playground：

```sh
pnpm --filter playground dev --host 127.0.0.1 --port 5189 --strictPort
node apps/playground/tests/table-resize.mjs
```

脚本需要 Playwright 和 Chrome。可通过 `TABLE_PLAYWRIGHT_MODULE` 指定环境提供的
Playwright 模块绝对路径，通过 `TABLE_CHROME_PATH` 指定 Chrome 可执行文件，
通过 `TABLE_REGRESSION_ORIGIN` 指定服务地址。

脚本取消无头浏览器默认的 `--hide-scrollbars` 参数，保证验证原生滚动条实际占宽。
测试页位于 `/tests/table-resize.html`，不加入产品页面或导航。

覆盖 Table／ProTable、普通／紧凑尺寸、普通／细滚动条、足宽／超宽的 16 组组合：
每组依次验证空表、2 行、40 行、清空，并直接修改宿主 DOM 宽度至 1400、1000、1248px。
另外验证拖拽中和释放后的布局、恢复窄列、横向滚动同步、底部合计、右固定列及布局稳定性。
对齐断言计入合计末格按组件契约合并的实测 gutter，不要求合计重复生成滚动条单元格。

本次 Chrome 验证 127 项检查通过，细滚动条实测占宽 10px，
业务列 1168px 在 1248px 宿主内加载后满足 clientWidth = scrollWidth = 1238px，
填充列 70px。无浏览器错误或 ResizeObserver 循环错误。

最终 UI 测试 208 项、ProTable 定向测试 133 项通过；UI 类型检查、构建和改动测试的 lint 通过。
当前 checkout 未找到 AGENTS.md，检查依据包脚本及现有 ESLint 配置执行；
RcTableInner 属于仓库明确排除 lint 的上游 fork，已通过其独立 TypeScript 构建检查。

## 自检补充

按代码规范和原始需求分别审查，未发现硬性规范违反。确认并修正了：

- 本次改动遗漏的自定义表体延迟挂载、替换节点初始宽度变化；
  新增回归先失败，再修正为绑定实际节点并测量其初始宽度。
- 既有的拖拽暂停期间可用宽度变化问题：旧拖拽布局覆盖重新计算的静态布局。
  补充单元测试及真实浏览器中按住鼠标将容器变宽、缩窄、恢复的检查。
- 测试预期不再从拖拽距离大小推断是否溢出，改为显式给出预期。

新增 StrictMode 回归检查多次通知只安排一帧、宽度不变不重复安排、卸载取消待执行帧。
React 驱动的数据和高度变化在布局 effect 中测量；纯 DOM 尺寸变化按帧合并，
可能在下一动画帧修正，不能承诺任意外部变化都零帧延迟。

设计依据：[React useLayoutEffect](https://react.dev/reference/react/useLayoutEffect)、
[MDN ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver)。
flushSync 只用于原有需要同步的外部通知／拖拽结构提交路径，并按尺寸或结构变化去重；
新增布局 effect 避免调用它，遵循 [React flushSync 注意事项](https://react.dev/reference/react-dom/flushSync)。
真实浏览器验证范围为 Chrome，未将结果外推为 Firefox／Safari 的实测结论。
