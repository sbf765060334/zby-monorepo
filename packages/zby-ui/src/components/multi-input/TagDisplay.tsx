import { CloseOutlined } from '@ant-design/icons'
import { ConfigProvider, theme } from 'antd'
import type { InputProps, SelectProps } from 'antd'
import * as React from 'react'

export type TagOptions = Pick<SelectProps<string[]>, 'maxTagCount' | 'maxTagPlaceholder' | 'maxTagTextLength' | 'tagRender'>

interface TagDisplayProps extends TagOptions {
  values: string[]
  disabled: boolean
  readOnly: boolean
  size?: InputProps['size']
  onRemove: (index: number) => void
}

// 标签自身有可见性过渡，收纳时在外层立即隐藏，仍保留测量宽度。
const hidden: React.CSSProperties = {
  position: 'absolute',
  visibility: 'hidden',
  opacity: 0,
  pointerEvents: 'none',
}
const minItemWidth = 16

export function TagDisplay({
  values,
  disabled,
  readOnly,
  onRemove,
  maxTagCount = 'responsive',
  maxTagPlaceholder,
  maxTagTextLength,
  tagRender,
  size,
}: TagDisplayProps) {
  const { getPrefixCls } = React.useContext(ConfigProvider.ConfigContext)
  const { componentSize } = ConfigProvider.useConfig()
  const { token } = theme.useToken()
  const selectPrefixCls = getPrefixCls('select')
  const row = React.useRef<HTMLSpanElement>(null)
  const reserve = React.useRef({ available: 0, values, maxTagPlaceholder, tagRender, width: 0 })
  const [width, setWidth] = React.useState(0)
  const [visible, setVisible] = React.useState<number>()
  const limit = typeof maxTagCount === 'number' ? Math.max(0, Math.floor(maxTagCount)) : values.length
  // 只挂载一行可能容纳的标签，避免 Excel 大批量粘贴创建大量节点。
  const capacity = Math.min(limit, values.length, width ? Math.ceil(width / minItemWidth) + 1 : 10)
  const count = Math.min(visible ?? capacity, capacity)
  const rest = values.slice(count)
  const effectiveSize = size ?? componentSize
  const controlHeight = effectiveSize === 'small'
    ? token.controlHeightSM
    : effectiveSize === 'large'
      ? token.controlHeightLG
      : token.controlHeight
  const itemHeight = Math.min(
    controlHeight - token.paddingXXS * 2,
    controlHeight - token.lineWidth * 2,
  )
  const fixedItemMargin = Math.floor(token.paddingXXS / 2)
  const itemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    lineHeight: `${itemHeight - token.lineWidth * 2}px`,
    border: `${token.lineWidth}px ${token.lineType} transparent`,
    marginBlock: fixedItemMargin,
    marginInlineEnd: fixedItemMargin * 2,
    background: token.colorFillSecondary,
    borderRadius: effectiveSize === 'small'
      ? token.borderRadiusXS
      : effectiveSize === 'large'
        ? token.borderRadius
        : token.borderRadiusSM,
    paddingInlineStart: token.paddingXS,
    paddingInlineEnd: token.paddingXXS,
    color: disabled ? token.colorTextDisabled : token.colorText,
  }
  const contentStyle: React.CSSProperties = {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    marginInlineEnd: token.paddingXXS,
  }
  const removeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    color: token.colorIcon,
    fontWeight: 'bold',
    fontSize: 10,
    lineHeight: 'inherit',
    cursor: 'pointer',
  }
  function renderDefaultTag(label: React.ReactNode, closable: boolean, onClose?: (event: React.MouseEvent<HTMLElement>) => void) {
    return (
      <span className={`${selectPrefixCls}-selection-item`} style={itemStyle}>
        <span className={`${selectPrefixCls}-selection-item-content`} style={contentStyle}>{label}</span>
        {closable ? (
          <span
            aria-hidden
            className={`${selectPrefixCls}-selection-item-remove`}
            style={removeStyle}
            onClick={onClose}
            onMouseDown={(event) => {
              event.preventDefault()
              event.stopPropagation()
            }}
          >
            <CloseOutlined />
          </span>
        ) : null}
      </span>
    )
  }
  function renderRest() {
    const label = typeof maxTagPlaceholder === 'function'
      ? maxTagPlaceholder(rest.map((value) => ({ value, label: value })))
      : maxTagPlaceholder ?? `+${rest.length}`
    return tagRender
      ? tagRender({ label, isMaxTag: true, disabled, closable: false, value: undefined, index: count, onClose: () => {} })
      : renderDefaultTag(label, false)
  }

  React.useLayoutEffect(() => {
    const container = row.current!
    function measure() {
      const available = container.clientWidth
      if (!available) return
      setWidth(available)
      const items = Array.from(container.children, (node) => node.getBoundingClientRect().width)
      const measured = rest.length ? items.pop() ?? 0 : 0
      // 自定义折叠文案可能随剩余数量变短，保留本轮最大宽度，避免两个数量之间反复切换。
      const previous = reserve.current
      const overflow = previous.available === available && previous.values === values &&
        previous.maxTagPlaceholder === maxTagPlaceholder && previous.tagRender === tagRender
        ? Math.max(previous.width, measured)
        : measured
      reserve.current = { available, values, maxTagPlaceholder, tagRender, width: overflow }
      let used = 0
      let fit = 0
      for (const size of items) {
        used += size
        if (used + overflow <= available) fit++
      }
      if (items.length === values.length && used <= available) fit = items.length
      setVisible(fit)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    Array.from(container.children).forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [capacity, count, disabled, maxTagPlaceholder, maxTagTextLength, readOnly, rest.length, tagRender, values])

  const closable = !disabled && !readOnly
  return (
    <span
      ref={row}
      style={{
        flex: 1,
        minWidth: 0,
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        overflow: 'hidden',
        cursor: disabled ? 'not-allowed' : 'text',
      }}
    >
      {values.slice(0, capacity).map((value, index) => {
        const label = maxTagTextLength != null && value.length > maxTagTextLength
          ? `${value.slice(0, maxTagTextLength)}…`
          : value
        const onClose = (event?: React.MouseEvent<HTMLElement>) => {
          event?.preventDefault()
          event?.stopPropagation()
          if (closable) onRemove(index)
        }
        return (
          <span
            key={index}
            title={label === value ? undefined : value}
            style={{ display: 'inline-flex', flex: 'none', minWidth: minItemWidth, paddingInlineEnd: tagRender ? 4 : 0, ...(index >= count && hidden) }}
          >
            {tagRender
              ? tagRender({ value, index, label, disabled, closable, onClose, isMaxTag: false })
              : renderDefaultTag(label, closable, onClose)}
          </span>
        )
      })}
      {rest.length > 0 && (
        <span title={rest.join('\n')} style={{ display: 'inline-flex', flex: 'none' }}>
          {renderRest()}
        </span>
      )}
    </span>
  )
}
