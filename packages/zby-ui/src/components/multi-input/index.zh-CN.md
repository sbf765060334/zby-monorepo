# MultiInput 多值输入

单行编辑多个单号。失焦后显示标签，重新聚焦恢复输入原文。适用于查询字段为 `string[]` 的筛选项。

```tsx
import { MultiInput } from '@zby/ui'

<MultiInput
  value={value}
  onChange={setValue}
  allowClear
  deduplicate
  tokenSeparators={defaults => [...defaults, '|']}
  placeholder="请输入采购单号"
/>
```

| 属性 | 类型 | 默认值 |
| --- | --- | --- |
| value / defaultValue | `string[]` | 未传 value 时使用初始值 |
| onChange | `(values: string[]) => void` | 数组改变时触发，清空返回 `[]` |
| deduplicate | `boolean` | `false` |
| tokenSeparators | `string[]` 或 `(defaults: string[]) => string[]` | 中英文逗号、分号、顿号、半角和全角空格、换行和制表符 |
| formatter | `(values: string[]) => string` | 默认以英文逗号和空格连接 |
| maxTagCount | 数字或 `'responsive'` | `'responsive'` |
| maxTagTextLength | 数字 | 不截断 |
| maxTagPlaceholder / tagRender | 同 Ant Design Select | 折叠项显示 +N，原生 title 展示详情 |
| maxLength | 数字 | 限制编辑原文长度，包含分隔符。多行粘贴按转换后的剩余可用长度截取 |
| count | 同 Ant Design Input | 按编辑原文计数。配置 exceedFormatter 后，粘贴和输入法确认时也会应用超限处理 |

其他常用属性及 ref 沿用 antd Input。去重区分大小写，保留第一次出现的顺序。关闭标签默认只删对应位置，去重时删除所有同值项。标签折叠不限制查询数量。输入法组合期间暂停解析。

传入分隔符数组会覆盖默认集合，传入函数可以追加。粘贴 Excel 数据时，行列边界转为单行分隔符。自定义集合使用首个可在单行展示的分隔符，若仅有换行或 Tab，则补充英文逗号。例：`tokenSeparators={['|']}` 将两行单号回填为 `A|B`。

表单回填或重挂载时仅凭数组无法还原原始分隔符。自定义 formatter 的结果应能按当前规则解析回原数组。ProTable 可直接将字段 value 和 setValue 传给组件，按筛选区布局设置宽度。接口仅支持单个字符串时需要先确认多值契约。
