# ProTable 自定义合计与显示列

`summary(rows, context)` 的 `rows` 保持 Table 原有含义：当前页经过表格处理的数据，不扩大为全量数据。组件不计算业务合计。旧的 `summary={(rows) => ...}` 继续可用；旧代码若遍历原始 `columns`，需迁移后才会跟随列设置。

公开类型 `ProTableSummaryContext<RecordType>`、`ProTableSummaryColumn<RecordType>`、`ProTableSummaryDataColumn<RecordType>`、`ProTableSummarySystemColumn` 可从 `@zby/pro` 导入。ProTable 沿用 `@zby/ui` 的正式 Table summary 能力，在应用列偏好、视图、排序和列宽后，由 Table 生成最终位置映射。

| 属性 | 含义 |
| --- | --- |
| `context.columns` | 实际显示顺序的叶子描述，包含业务列及独立选择、展开列，不包含分组节点和内部占位列 |
| `context.leafColumns` | 仅业务叶子列，与 `columns` 中相应描述共享引用 |
| `column.type` | `'data'`、`'selection'` 或 `'expand'`，用判别联合访问业务字段 |
| `column.index` | 直接传给 `Table.Summary.Cell` 的物理位置，已包含系统列影响，内部填充存在时可能不连续；不能用数组下标替代 |
| `column.key` | 叶子的 key；建议业务列显式提供稳定且唯一的 key |
| `column.dataIndex` | 仅业务列提供，保留字段或字段路径，用于选择业务合计内容 |
| `column.title / align / width / fixed` | 业务标题（仅业务列，不含排序/筛选/提示装饰）、对齐、布局列宽快照与固定方向；固定方向规范为 `start/end` |

`width` 是最近一次渲染的布局快照，不保证是 DOM 实测像素。拖拽过程中通过共用 colgroup 实时同步表体与合计宽度，不保证每帧调用 summary；松手提交后上下文反映新列宽。普通数据更新且描述内容不变时保持上下文引用，列配置或系统列位置变化时同步更新，不维护额外 React state。

系统列与占位约定：

- 遍历 `context.columns`，为 `selection`、`expand` 输出空 Cell，直接使用 `column.index`。动态选择、固定选择列以及 `Table.SELECTION_COLUMN` 自定义位置均沿用 Table 配置。
- 仅独立展开列产生 `expand` 描述；树形数据嵌入业务列的展开图标不额外占位。`Table.EXPAND_COLUMN`、`showExpandColumn`、展开列固定和位置配置继续有效。
- 分组只返回最终可见叶子，不返回列树；父组固定已合并到叶子。原始业务列仍由调用方 `columns` 定义。
- 使用 `Table.Summary.Row` 与直接的 `Table.Summary.Cell` 子元素，支持数组和 Fragment。Row 自动补未覆盖的列宽填充，末尾 Cell 自动合并滚动条空间。不要补占位 Cell 或识别内部字段。
- 旧的自定义单元格组件和原生 `td` 子元素保留原有布局，不自动推测其内部跨度；需要自动填充时使用直接的 `Summary.Cell` 子元素。
- 合并跨度按物理位置计算：`colSpan = end.index - start.index + 1`，系统列及中间填充计入跨度，不重复补已覆盖的填充。
- 固定偏移、固定合计行、滚动及宽度同步仍由 Table 管理，不需要业务自行处理 fixed。

下面是完整示例。标签跟随供应商字段，金额跟随金额字段，金额移到第一列也保留合计。实际页面保留原有金额精度、币种分组与格式化逻辑，只替换合计单元格的遍历来源。

```tsx
import { useState } from 'react'
import { ProTable, type ProTableColumnsType } from '@zby/pro'
import { Table } from '@zby/ui'
import { Switch } from 'antd'

type Settlement = {
  id: string
  supplier: string
  currency: string
  due: number
  paid: number
}
const data: Settlement[] = [
  { id: '1', supplier: '甲公司', currency: 'CNY', due: 100, paid: 30 },
  { id: '2', supplier: '乙公司', currency: 'CNY', due: 200, paid: 80 },
]
const columns: ProTableColumnsType<Settlement> = [
  { key: 'supplier', dataIndex: 'supplier', title: '供应商', width: 160 },
  { key: 'currency', dataIndex: 'currency', title: '币种', width: 100 },
  { key: 'due', dataIndex: 'due', title: '应结算金额', width: 160, align: 'right' },
  { key: 'paid', dataIndex: 'paid', title: '已结算金额', width: 160, align: 'right' },
]

export default function SettlementTable() {
  const [batch, setBatch] = useState(false)
  return (
    <ProTable<Settlement>
      columns={columns}
      autoRequest
      controllerConfig={{
        rowKey: 'id',
        queryRequest: async () => ({ data, total: data.length }),
      }}
      persistenceKey="settlement-summary-example"
      views
      toolbar={{ actions: <Switch checked={batch} onChange={setBatch} checkedChildren="批量操作" unCheckedChildren="普通模式" /> }}
      rowSelection={batch ? { fixed: true } : undefined}
      columnResize
      scroll={{ x: 900, y: 320 }}
      summary={(rows, context) => {
        const totals = {
          due: rows.reduce((sum, row) => sum + row.due, 0),
          paid: rows.reduce((sum, row) => sum + row.paid, 0),
        }
        return (
          <Table.Summary fixed>
            <Table.Summary.Row>
              {context.columns.map((column) => {
                let content = ''
                if (column.type === 'data') {
                  if (column.dataIndex === 'supplier') content = '本页合计'
                  if (column.dataIndex === 'due') content = totals.due.toFixed(2)
                  if (column.dataIndex === 'paid') content = totals.paid.toFixed(2)
                }
                return (
                  <Table.Summary.Cell key={column.key} index={column.index} align={column.align}>
                    {content}
                  </Table.Summary.Cell>
                )
              })}
            </Table.Summary.Row>
          </Table.Summary>
        )
      }}
    />
  )
}
```

迁移时删除只为合计同步而添加的 `onHeaderRow`、表头 ref、`summaryFields` state/effect，以及 `rowSelection ? index + 1 : index` 等手动偏移。把原 `columns.map(...)` 改为 `context.columns.map(...)`，按 `type/dataIndex/key` 选择原有内容，使用 `column.index`。如果 `onHeaderRow` 还承担其他业务行为，保留那些行为。

# ProTable 内置金额列

金额列通过 `fieldProps.intlProps` 接收 `Intl.NumberFormatOptions`，与数字列使用相同的配置入口。金额渲染调用 `@zby/intl` 的 `formatNumber(locale, value, options)`，与 `intl.formatNumber` 共用底层实现。

```tsx
{
  title: '金额',
  dataIndex: 'amount',
  valueType: { type: 'money', currency: 'CNY', locale: 'zh-CN' },
  fieldProps: {
    intlProps: {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
      useGrouping: true,
    },
  },
}
```

示例金额的数值部分：`1` 显示为 `1.00`，`1.234` 显示为 `1.234`，`1.23456` 显示为 `1.2346`。`fieldProps` 也可以是 `(value, record, index) => ({ intlProps: ... })`，按行决定选项。

未配置小数位选项时，仍使用 `valueType.precision ?? fieldProps.precision ?? 2` 同时设置最小、最大小数位。`intlProps` 中显式配置的小数位优先于 `precision`；只传最小位数时，最大位数至少为该值；只传最大位数时，最小位数最多为该值。只有隐式的默认位数会被调整，同时显式指定最小位数大于最大位数时由原生 Intl 抛出 `RangeError`。其他非法选项也保留 Intl 的校验行为。

`currency`、`locale` 继续使用 `valueType`、`fieldProps`、默认值的优先级；默认币种为 `CNY`、地区为 `zh-CN`。货币符号由 `showSymbol`、`moneySymbol` 控制，自定义前缀由 `fieldProps.customSymbol` 控制。三种符号模式都支持 `intlProps`；其中的 `style`、`currency` 不覆盖金额列原有币种和符号控制。其他选项（例如分组、符号展示、有效数字等）按 Intl 原生规则生效。

# ProTable 筛选控件宽度与过渡

筛选胶囊内的控件分为**自适应筛选控件**与**自管宽度控件**两类。

## 内置自适应筛选控件

当 `filters[].render` 返回以下内置控件且未显式指定 `style.width` 或 `style.maxWidth` 时，ProTable 会根据当前值与占位符自动计算展示宽度，并在控件根节点统一施加宽度过渡（离散状态变化平滑过渡，连续打字、容器缩放、主题密度切换与标签折叠校准期间瞬时到位，同时尊重主题 `motion: false` 与系统 `prefers-reduced-motion` 设置）：

| 类别 | 内置组件 | 宽度与过渡规则 |
| --- | --- | --- |
| 输入类 | `Input`、`Input.Password`、`Input.Search`、`Input.TextArea`、`MultiInput` | 写入计算后的 `width`，上限 `maxWidth: '100%'`；`MultiInput` 聚焦/失焦切标签、清空或重置时平滑过渡，连续输入时即时跟手 |
| 选择类 | `Select`、`Cascader`、`TreeSelect` | 按选中项或标签数量计算 `width`，上限 `maxWidth: '100%'`；多选 `Select` 在未溢出时统一过渡，空间不足自动折叠为汇总标签 |
| 日期与时间类 | `DatePicker`、`DatePicker.RangePicker`、`TimePicker`、`TimePicker.RangePicker` | 写入 `minWidth` 而不锁死 `width`，保证面板悬停预选日期时不裁切文字；有值与清空切换时平滑过渡 `min-width` |

## 显式宽度与自管宽度控件

- **显式让位**：对任意自适应筛选控件显式传入 `style={{ width: ... }}` 或 `style={{ maxWidth: ... }}` 时，ProTable 退出自动宽度计算与统一宽度过渡，完全以调用方样式为准。
- **自管宽度控件**：不在上述内置清单中的控件（如 `Switch`、`Radio.Group`、`InputNumber`、自定义组件以及业务对 antd 控件的二次封装组件）均按原样透传，仅合入 `aria-labelledby` 与筛选项禁用态 `disabled`，不参与自动宽度计算与过渡，也不会输出运行时警告。若需固定或自定义宽度，请在组件自身或 `style.width` 中控制。
