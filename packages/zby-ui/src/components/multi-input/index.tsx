import { ConfigProvider, Input } from 'antd'
import type { InputProps, InputRef } from 'antd'
import * as React from 'react'

import { TagDisplay } from './TagDisplay'
import type { TagOptions } from './TagDisplay'
import { createParser, sameValues, unique } from './values'
import type { TokenSeparators } from './values'

export interface MultiInputProps extends Omit<InputProps, 'value' | 'defaultValue' | 'onChange' | 'type'>, TagOptions {
  value?: string[]
  defaultValue?: string[]
  /** 仅在解析结果发生变化时触发，清空返回空数组。 */
  onChange?: (values: string[]) => void
  /** 数组覆盖默认分隔符，函数可在默认集合上追加。 */
  tokenSeparators?: TokenSeparators
  /** 按完整字符串去重，保留首次出现顺序。 */
  deduplicate?: boolean
  /** 从外部数组恢复编辑文本。 */
  formatter?: (values: string[]) => string
}

export const MultiInput = React.forwardRef<InputRef, MultiInputProps>((props, ref) => {
  const {
    value,
    defaultValue,
    onChange,
    tokenSeparators,
    deduplicate = false,
    formatter,
    maxTagCount,
    maxTagTextLength,
    maxTagPlaceholder,
    tagRender,
    prefix,
    styles,
    onPaste,
    onFocus,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
    ...inputProps
  } = props
  const { componentDisabled } = ConfigProvider.useConfig()
  const disabled = props.disabled ?? componentDisabled ?? false
  const parser = React.useMemo(() => createParser(tokenSeparators), [tokenSeparators])
  const controlled = 'value' in props
  const [focused, setFocused] = React.useState(false)
  const composing = React.useRef(false)
  if (disabled && focused) setFocused(false)

  function fromExternal(items: string[] = []) {
    return {
      text: formatter ? formatter(items) : items.join(parser.joiner),
      values: unique(items, deduplicate),
    }
  }
  const [draft, setDraft] = React.useState(() => fromExternal(controlled ? value : defaultValue))
  const [previousDeduplicate, setPreviousDeduplicate] = React.useState(deduplicate)

  // 表格可能在每次渲染时创建等值数组。仅当外部输入真正改变时才格式化。
  const external = controlled ? unique(value ?? [], deduplicate) : undefined
  const current = previousDeduplicate === deduplicate ? draft.values : unique(draft.values, deduplicate)
  if (external && !sameValues(external, current)) {
    setPreviousDeduplicate(deduplicate)
    setDraft(fromExternal(value))
  }

  function update(text: string) {
    if (composing.current) {
      setDraft({ ...draft, text })
      return
    }
    const values = unique(parser.parse(text), deduplicate)
    setDraft({ text, values })
    if (!sameValues(values, draft.values)) onChange?.(values)
  }

  React.useEffect(() => {
    if (previousDeduplicate !== deduplicate) {
      setPreviousDeduplicate(deduplicate)
      update(draft.text)
    }
  })

  // 保持前缀节点和原生 input 常驻，切换展示时只转移它们占据的宽度。
  const showTags = !focused && draft.values.length > 0
  return (
    <Input
      {...inputProps}
      ref={ref}
      value={draft.text}
      prefix={(
        <>
          {prefix}
          {showTags && (
            <TagDisplay
              values={draft.values}
              disabled={disabled}
              readOnly={!!props.readOnly}
              size={props.size}
              maxTagCount={maxTagCount}
              maxTagTextLength={maxTagTextLength}
              maxTagPlaceholder={maxTagPlaceholder}
              tagRender={tagRender}
              onRemove={(index) => update(parser.remove(draft.text, index, deduplicate ? draft.values[index] : undefined))}
            />
          )}
        </>
      )}
      styles={(info) => {
        const base = typeof styles === 'function' ? styles(info) : styles
        return {
          ...base,
          prefix: {
            ...base?.prefix,
            ...(!prefix && { marginInlineEnd: 0 }),
            ...(showTags && { flex: 1, minWidth: 0, gap: 4, marginInlineEnd: 0, height: 0, alignSelf: 'center' }),
          },
          // 两个状态都要覆盖 antd 的 transition: all，避免原文和标签在切换时重叠。
          input: {
            ...base?.input,
            transition: 'none',
            ...(showTags && { flex: 'none', width: 0, minWidth: 0, opacity: 0 }),
          },
        }
      }}
      onFocus={(event) => {
        setFocused(true)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        setFocused(false)
        onBlur?.(event)
      }}
      onCompositionStart={(event) => {
        composing.current = true
        onCompositionStart?.(event)
      }}
      onCompositionEnd={(event) => {
        if (composing.current) {
          composing.current = false
          update(event.currentTarget.value)
        }
        onCompositionEnd?.(event)
      }}
      onChange={(event) => {
        // count 截断时，antd 先通过 compositionend 事件传回截断后的文本。
        if (event.type === 'compositionend') composing.current = false
        update(event.target.value)
      }}
      onPaste={(event) => {
        onPaste?.(event)
        if (event.defaultPrevented || disabled || props.readOnly) return
        const text = event.clipboardData.getData('text/plain')
        if (!/[\r\n\t]/.test(text)) return
        event.preventDefault()
        const input = event.currentTarget
        const start = input.selectionStart ?? 0
        const end = input.selectionEnd ?? start
        let insertion = parser.paste(text)
        if (input.maxLength >= 0) {
          const remaining = input.maxLength - input.value.length + end - start
          if (remaining <= 0) return
          insertion = insertion.slice(0, remaining).replace(/[\uD800-\uDBFF]$/u, '')
        }
        if (!insertion) return
        input.setRangeText(insertion, start, end, 'end')
        // setRangeText 不触发 input，补发后沿用 antd 的 count 和 onChange 处理。
        input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: insertion }))
      }}
    />
  )
})

MultiInput.displayName = 'MultiInput'
