# Table 阴影滚动边界回归

## 原因及修复边界

`style/fixed.ts` 的 `sharedShadowStyle` 同时用于固定单元格和表格容器。
`bottom: -lineWidth` 让单元格阴影跨越其底部分隔线，在相邻行之间保持连续；
容器本身已包含这些分隔线，再向下延伸会扩大祖先的 scrollable overflow。
透明的伪元素仍然有布局边界，因此无固定列、无 scroll 的表格也会触发问题。

容器伪元素覆盖 `bottom: 0`，固定单元格保留负偏移。
不改变阴影显示状态、表格边框、业务容器 padding 或 overflow。

## 自动回归

```sh
pnpm --filter @zby/ui test -- src/components/table/__tests__/index.test.tsx
```

`Table shadow boundaries` 的 18 组测试经过真实 Table 的样式注册和 CSS 输出，
覆盖三种 size、明暗主题和 0/1/3px lineWidth，断言容器阴影停在底部边界，
固定单元格仍保留跨边框的负偏移。修复前这 18 组均失败，修复后均通过。
jsdom 不计算真实布局，不能用其中的 clientHeight/scrollHeight 作为滚动回归依据。

## 浏览器回归入口

运行 `pnpm dev`，打开 `/demo/ui/table` 的「阴影与滚动边界回归」卡片。
这是无分页的两行表格，父容器只有 maxHeight 和 overflow: auto，没有底部补偿。

| 配置轴 | 值 |
| --- | --- |
| size | large、medium、small |
| 主题 | 明色、暗色 |
| lineWidth | 0、1、3 |
| bordered | 关闭、开启 |
| 布局 | 普通、固定列、横向滚动、固定列加横向滚动 |

共 144 组组合，内容未超高时应始终满足：

```js
const host = document.querySelector('[data-testid="table-shadow-overflow-host"]')
console.assert(host.scrollHeight === host.clientHeight)
```

开启「真实纵向溢出」后应满足 `host.scrollHeight > host.clientHeight`，
设置 `host.scrollTop = 20` 应能实际滚动。

横向滚动的起点应只有末端阴影，中间应有两侧阴影，终点应只有起始侧阴影。
固定列阴影位于固定列边缘，普通横向滚动的阴影位于容器边缘。
检查各行交界和末行底边，阴影应连续，边框应保持对应 lineWidth。

## 本次浏览器验证

使用真实 Chrome 和同等最小 Table 场景测量，修复前父容器
`clientHeight=162, scrollHeight=163`，修复后均为 `162`。
144 组组合均满足自适应父容器 `scrollHeight === clientHeight`。
另外 72 组横向滚动组合验证了三个滚动位置的阴影状态、固定单元格边框补偿和真实超高内容可滚动。

`@zby/ui` 全部 190 项测试通过，改动文件的 ESLint 检查通过。
UI 包类型检查受未改动的 `src/locale/__tests__/mergeLocales.test.ts:78` 的 TS2352 阻塞；
Playground 类型检查也存在未改动文件的错误，包括 FormattingExample、ProTable 和 RcTableInner。
