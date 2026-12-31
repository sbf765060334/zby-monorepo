# MultiInput

Edit multiple identifiers in one input. Blur to display tags and focus to recover the original text. Use this control with array-valued filters.

```tsx
import { MultiInput } from '@zby/ui'

<MultiInput
  value={value}
  onChange={setValue}
  allowClear
  deduplicate
  tokenSeparators={defaults => [...defaults, '|']}
  placeholder="Enter purchase orders"
/>
```

| Prop | Type | Default |
| --- | --- | --- |
| value / defaultValue | `string[]` | Uncontrolled when value is omitted |
| onChange | `(values: string[]) => void` | Fires for array changes, including `[]` on clear |
| deduplicate | `boolean` | `false` |
| tokenSeparators | `string[]` or `(defaults: string[]) => string[]` | ASCII and full-width commas, semicolons and spaces, ideographic comma, line breaks and tabs |
| formatter | `(values: string[]) => string` | Join with a comma and a space |
| maxTagCount | number or `'responsive'` | `'responsive'` |
| maxTagTextLength | number | Full label |
| maxTagPlaceholder / tagRender | Same as Ant Design Select | +N with a native title for hidden values |

Common Input props and the Input ref are supported. Deduplication is case-sensitive and preserves first occurrence order. Removing a tag removes one occurrence by default or all matching values when deduplication is enabled. Folding tags never caps the result. Parsing waits for IME composition to finish.

An array replaces the default separators. A callback can extend them. Excel rows and columns are converted to a single line on paste. Custom sets use the first inline separator, falling back to a comma for line breaks and tabs alone. For example, `tokenSeparators={['|']}` displays two pasted rows as `A|B`.

Restoring an array after remounting cannot recover the original delimiters. The output of a custom formatter should parse back to the same array. In ProTable, pass the field value and setValue to the control and size it for the filter area.
