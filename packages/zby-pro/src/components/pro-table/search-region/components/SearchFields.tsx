import {
  cloneElement,
  Fragment,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { FocusEvent, FormEvent, ReactElement, ReactNode, Ref } from 'react'
import { LockOutlined } from '@ant-design/icons'
import { composeRef, getNodeRef } from '@rc-component/util'
import { Cascader, ConfigProvider, DatePicker, Drawer, Flex, Input, Select, theme as antdTheme, TimePicker, TreeSelect } from 'antd'
import type { RefSelectProps } from 'antd'
import { clsx } from 'clsx'
import { useIntl } from '@zby/intl'
import { MultiInput } from '@zby/ui'

import { shallow, useControllerSelector } from '../../hooks'
import type { ProTableController, ProTableFilter, ProTableFilterRenderContext, ProTableQueryRecord } from '../../interface'
import {
  getAutoWidthKind,
  getElementName,
  hasExplicitWidth,
  resolveAutoWidthTagProps,
  resolveInlineSearchControlStyle,
} from '../search-control-layout'
import type { AutoWidthKind, SearchControlProps, SearchSizeToken } from '../search-control-layout'

type SearchFieldsProps<RecordType, Query extends ProTableQueryRecord, Summary> = {
  controller: ProTableController<RecordType, Query, Summary>
  filters: ProTableFilter<Query>[]
  prefixCls: string
}

type SearchControlFocusProps = {
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  onInput?: (event: FormEvent<HTMLElement>) => void
}

const AUTO_WIDTH_TYPES = new Map<unknown, { kind: AutoWidthKind; name: string }>([
  [Input, { kind: 'input', name: 'Input' }],
  [MultiInput, { kind: 'input', name: 'MultiInput' }],
  [Input.Password, { kind: 'input', name: 'Input.Password' }],
  [Input.Search, { kind: 'input', name: 'Search' }],
  [Input.TextArea, { kind: 'input', name: 'TextArea' }],
  [DatePicker, { kind: 'picker', name: 'DatePicker' }],
  [DatePicker.RangePicker, { kind: 'picker', name: 'RangePicker' }],
  [TimePicker, { kind: 'picker', name: 'TimePicker' }],
  [TimePicker.RangePicker, { kind: 'picker', name: 'RangePicker' }],
  [Select, { kind: 'select', name: 'Select' }],
  [Cascader, { kind: 'select', name: 'Cascader' }],
  [TreeSelect, { kind: 'select', name: 'TreeSelect' }],
])

const DRAWER_FOCUSABLE = { trap: false }
const OVERLAY_ROOT_STYLE = { overflow: 'hidden' } as const
const OVERLAY_DRAWER_STYLES = {
  wrapper: { height: 'auto', maxHeight: '90%', boxShadow: 'none' },
  section: { height: 'auto', maxHeight: '90%', boxShadow: 'none' },
  body: { paddingTop: 0, paddingInline: 0 },
} as const

function resolveControlMeta(type: ReactElement['type']) {
  const mapped = AUTO_WIDTH_TYPES.get(type)
  if (mapped) {
    return mapped
  }

  const name = getElementName(type)
  return { kind: getAutoWidthKind(name), name }
}

const CONTAINER_RESIZE_SETTLE_MS = 120

function getSearchRowContainer(select: HTMLElement, prefixCls: string) {
  const control = select.parentElement
  const field = control?.parentElement
  if (!field) {
    return undefined
  }

  const fieldsContainer = field.parentElement
  return fieldsContainer?.classList.contains(`${prefixCls}-search-fields`)
    ? fieldsContainer.parentElement
    : fieldsContainer
}

function getAvailableSelectWidth(select: HTMLElement, prefixCls: string) {
  const control = select.parentElement
  const field = control?.parentElement
  const row = getSearchRowContainer(select, prefixCls)
  if (!field || !row || row.clientWidth <= 0) {
    return undefined
  }

  const rowStyle = getComputedStyle(row)
  const fieldStyle = getComputedStyle(field)
  const rowInnerWidth =
    row.clientWidth -
    Number.parseFloat(rowStyle.paddingLeft || '0') -
    Number.parseFloat(rowStyle.paddingRight || '0')
  const fieldChrome =
    Number.parseFloat(fieldStyle.paddingLeft || '0') +
    Number.parseFloat(fieldStyle.paddingRight || '0') +
    Number.parseFloat(fieldStyle.borderLeftWidth || '0') +
    Number.parseFloat(fieldStyle.borderRightWidth || '0')
  const label = field.firstElementChild as HTMLElement | null
  const labelWidth = label && label !== control ? label.getBoundingClientRect().width : 0
  return Math.max(0, rowInnerWidth - fieldChrome - labelWidth)
}

function applySearchControlLayout(
  node: ReactNode,
  {
    componentSize,
    disabled,
    focused,
    editingText,
    labelId,
    noTransition,
    prefixCls,
    autoResponsive,
    responsiveWidth,
    selectRef,
    token,
    value,
  }: {
    componentSize?: string
    disabled?: boolean
    focused?: boolean
    editingText?: string
    labelId: string
    noTransition?: boolean
    prefixCls: string
    autoResponsive?: boolean
    responsiveWidth?: number
    selectRef?: Ref<RefSelectProps>
    token: SearchSizeToken
    value: unknown
  },
) {
  if (!isValidElement(node) || node.type === Fragment) {
    return node
  }

  const element = node as ReactElement<SearchControlProps>
  const controlProps: SearchControlProps = {
    'aria-labelledby': element.props['aria-labelledby'] ?? labelId,
    ...(disabled ? { disabled: true } : {}),
  }
  const { kind, name: elementName } = resolveControlMeta(element.type)
  if (!kind) {
    return cloneElement(element, controlProps)
  }

  const autoWidthControl =
    !hasExplicitWidth(element.props.style?.width) &&
    !hasExplicitWidth(element.props.style?.maxWidth)
  const nextProps: SearchControlProps = {
    ...controlProps,
    ...(selectRef ? { ref: selectRef } : {}),
    ...(autoWidthControl
      ? {
          className: clsx(
            element.props.className,
            `${prefixCls}-search-control-auto-width`,
            noTransition && `${prefixCls}-search-control-no-transition`,
          ),
        }
      : {}),
    style: resolveInlineSearchControlStyle(
      kind,
      { ...element.props, ...controlProps },
      value,
      token,
      elementName,
      componentSize,
      focused,
      editingText,
    ),
  }

  if (responsiveWidth !== undefined && nextProps.style) {
    nextProps.style = { ...nextProps.style, width: responsiveWidth }
  }

  if (kind === 'select') {
    Object.assign(nextProps, resolveAutoWidthTagProps(element.props, value, element.type === Select))
  }

  if (autoResponsive && element.type === Select && element.props.maxTagCount == null) {
    Object.assign(nextProps, {
      'data-responsive-tags': true,
      maxTagCount: 'responsive',
    })
  }

  return cloneElement(element, nextProps)
}

function SearchFieldControl<Query extends ProTableQueryRecord>({
  field,
  labelId,
  prefixCls,
  query,
  setValue,
  token,
  value,
}: {
  field: ProTableFilter<Query>
  labelId: string
  prefixCls: string
  query: Query
  setValue: ProTableFilterRenderContext<Query>['setValue']
  token: SearchSizeToken
  value: ProTableFilterRenderContext<Query>['value']
}) {
  const { componentSize, componentDisabled } = ConfigProvider.useConfig()
  const rawNode = field.render({ query, setValue, value } as Parameters<ProTableFilter<Query>['render']>[0])
  const selectRef = useRef<RefSelectProps>(null)
  const typingRef = useRef(false)
  const [autoResponsive, setAutoResponsive] = useState(false)
  const [responsiveWidthState, setResponsiveWidthState] = useState<{ key: string; width: number }>()
  const layoutTokenKey = `${token.controlHeight}-${token.fontSize}-${token.paddingSM}-${token.paddingXS}-${token.paddingXXS}-${componentSize ?? ''}`
  const prevLayoutTokenKeyRef = useRef(layoutTokenKey)
  const isLayoutTokenChanged = prevLayoutTokenKeyRef.current !== layoutTokenKey
  useLayoutEffect(() => {
    prevLayoutTokenKeyRef.current = layoutTokenKey
  }, [layoutTokenKey])

  const controlKind = isValidElement(rawNode) && rawNode.type !== Fragment
    ? resolveControlMeta(rawNode.type).kind
    : null
  const isSelectWithMultipleTags = isValidElement<SearchControlProps>(rawNode) &&
    rawNode.type === Select &&
    (rawNode.props.mode === 'multiple' || rawNode.props.mode === 'tags') &&
    !hasExplicitWidth(rawNode.props.style?.width) &&
    !hasExplicitWidth(rawNode.props.style?.maxWidth)
  const isResponsiveSelect = isSelectWithMultipleTags && rawNode.props.maxTagCount === 'responsive'
  // 未指定展示策略时，先展示全部标签，只有实际宽度不足才启用响应式折叠。
  const isAutoResponsiveSelect = isSelectWithMultipleTags && rawNode.props.maxTagCount == null
  const shouldObserveResponsiveSelect = isResponsiveSelect || isAutoResponsiveSelect
  const originalRef = shouldObserveResponsiveSelect ? getNodeRef<RefSelectProps>(rawNode) : null
  const mergedRef = composeRef(selectRef, originalRef)
  const valueKey = useMemo(() => {
    if (value === undefined) {
      return '__undefined__'
    }
    try {
      return JSON.stringify(value) ?? String(value)
    } catch {
      return String(value)
    }
  }, [value])
  const responsiveWidth =
    responsiveWidthState && responsiveWidthState.key === valueKey
      ? responsiveWidthState.width
      : undefined

  useEffect(() => {
    if (!shouldObserveResponsiveSelect) {
      setAutoResponsive(false)
      setResponsiveWidthState(undefined)
      return
    }

    if (!isAutoResponsiveSelect) {
      setAutoResponsive(false)
    }

    const select = selectRef.current?.nativeElement
    if (!select) return

    let frame = 0
    const measure = () => {
      frame = 0
      const content = select.querySelector<HTMLElement>('[class$="-select-content"]')
      const requestedWidth = Number.parseFloat(select.style.width)
      const selectWidth = select.getBoundingClientRect().width
      const availableWidth = getAvailableSelectWidth(select, prefixCls)
      const targetWidth =
        availableWidth != null && Number.isFinite(requestedWidth)
          ? Math.min(requestedWidth, availableWidth)
          : requestedWidth
      const isSettled = !Number.isFinite(targetWidth) || Math.abs(selectWidth - targetWidth) <= 1.5
      const contentOverflowing = content != null && content.scrollWidth > content.clientWidth + 1
      const overflowing = availableWidth != null && Number.isFinite(requestedWidth)
        ? requestedWidth > availableWidth + 1 || (isSettled && contentOverflowing)
        : (Number.isFinite(requestedWidth) && requestedWidth > selectWidth + 1) || contentOverflowing
      if (isAutoResponsiveSelect) {
        setAutoResponsive((previous) => previous === overflowing ? previous : overflowing)
      }

      const folding = isResponsiveSelect
      if (!folding || !isSettled) return

      if (!content) return

      const visibleItems = [...content.querySelectorAll<HTMLElement>('[class*="-select-content-item"]')]
        .filter((item) => item.getAttribute('aria-hidden') !== 'true' && getComputedStyle(item).position !== 'absolute')
      if (!visibleItems.some((item) => item.className.includes('-rest')) ||
        !visibleItems.some((item) => !item.className.includes('-rest'))) return

      const contentRect = content.getBoundingClientRect()
      const selectRect = select.getBoundingClientRect()
      const occupied = Math.max(...visibleItems.map((item) => item.getBoundingClientRect().right)) - contentRect.left
      const nextWidth = Math.ceil(occupied + selectRect.width - contentRect.width + 6)
      if (nextWidth > 0 && nextWidth < selectRect.width - 1) {
        setResponsiveWidthState((previous) =>
          previous?.key === valueKey && previous.width === nextWidth
            ? previous
            : { key: valueKey, width: nextWidth },
        )
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.target === select && event.propertyName === 'width') {
        schedule()
      }
    }
    const mutationObserver = new MutationObserver(schedule)
    mutationObserver.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'class', 'style'] })
    let lastObservedWidth: number | undefined
    const handleResize = () => {
      setResponsiveWidthState(undefined)
      schedule()
    }
    select.addEventListener('transitionend', handleTransitionEnd)
    window.addEventListener('resize', handleResize)
    const resizeTarget = getSearchRowContainer(select, prefixCls) ?? select.parentElement ?? select
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width
          if (width === undefined) return
          if (lastObservedWidth === undefined) {
            lastObservedWidth = width
            return
          }
          if (Math.abs(width - lastObservedWidth) <= 0.5) return
          lastObservedWidth = width
          handleResize()
        })
    resizeObserver?.observe(resizeTarget)
    requestAnimationFrame(schedule)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      mutationObserver.disconnect()
      resizeObserver?.disconnect()
      select.removeEventListener('transitionend', handleTransitionEnd)
      window.removeEventListener('resize', handleResize)
    }
  }, [autoResponsive, isAutoResponsiveSelect, isResponsiveSelect, prefixCls, shouldObserveResponsiveSelect, valueKey])

  const editingInput = useRef<HTMLInputElement | null>(null)
  const [editingText, setEditingText] = useState<string>()
  // 外部回填、重置以及 count 截断都可能改变原文而不触发新的 input 事件。
  useLayoutEffect(() => {
    const input = editingInput.current
    if (!input) return
    if (input.disabled || !input.isConnected) {
      editingInput.current = null
      setEditingText(undefined)
    } else if (input.value !== editingText) {
      setEditingText(input.value)
    }
  })
  const noTransition =
    isLayoutTokenChanged ||
    (controlKind === 'input' && typingRef.current) ||
    (isResponsiveSelect && responsiveWidth !== undefined)
  const node = applySearchControlLayout(
    rawNode,
    {
      componentSize,
      disabled: field.disabled || (isValidElement<SearchControlProps>(rawNode) &&
        rawNode.type === MultiInput && rawNode.props.disabled === undefined && componentDisabled),
      editingText,
      focused: editingText !== undefined,
      labelId,
      noTransition,
      prefixCls,
      autoResponsive: isAutoResponsiveSelect ? autoResponsive : undefined,
      responsiveWidth: isResponsiveSelect ? responsiveWidth : undefined,
      selectRef: shouldObserveResponsiveSelect ? mergedRef : undefined,
      token,
      value,
    },
  )

  const renderedNode = !isValidElement(node) || node.type !== MultiInput
    ? node
    : (() => {
        const element = node as ReactElement<SearchControlProps & SearchControlFocusProps>
        return cloneElement(element, {
          onFocus: (event) => {
            editingInput.current = event.currentTarget as HTMLInputElement
            setEditingText(editingInput.current.value)
            element.props.onFocus?.(event)
          },
          onBlur: (event) => {
            editingInput.current = null
            setEditingText(undefined)
            element.props.onBlur?.(event)
          },
          onInput: (event) => {
            setEditingText((event.currentTarget as HTMLInputElement).value)
            element.props.onInput?.(event)
          },
        })
      })()

  return (
    <span
      className={`${prefixCls}-search-field-control`}
      onInputCapture={() => {
        if (controlKind !== 'input') return
        typingRef.current = true
        queueMicrotask(() => {
          typingRef.current = false
        })
      }}
      onBlurCapture={() => {
        typingRef.current = false
      }}
    >
      {renderedNode}
    </span>
  )
}

function SearchFieldItem<RecordType, Query extends ProTableQueryRecord, Summary>({
  controller,
  field,
  prefixCls,
  token,
}: {
  controller: ProTableController<RecordType, Query, Summary>
  field: ProTableFilter<Query>
  prefixCls: string
  token: SearchSizeToken
}) {
  const intl = useIntl()
  const query = useControllerSelector(controller, (state) => state.query, shallow)
  const key = field.key
  const value = query[key]
  const setValue: ProTableFilterRenderContext<Query>['setValue'] = (next) => {
    if (!field.disabled) {
      controller.setQueryField(key, next as Query[typeof key])
    }
  }
  const labelId = `${prefixCls}-search-field-${String(key)}`

  return (
    <span
      aria-disabled={field.disabled || undefined}
      className={clsx(`${prefixCls}-search-field`, {
        [`${prefixCls}-search-field-disabled`]: field.disabled,
      })}
    >
      <span id={labelId} className={`${prefixCls}-search-field-label`}>
        {field.disabled ? <LockOutlined aria-hidden className={`${prefixCls}-search-field-lock`} /> : null}
        {field.label}
        {intl.getMessage('zby.pro.table.tagLabelSeparator', '：')}
      </span>
      <SearchFieldControl
        field={field}
        labelId={labelId}
        prefixCls={prefixCls}
        query={query}
        setValue={setValue}
        token={token}
        value={value}
      />
    </span>
  )
}

export function SearchFields<RecordType, Query extends ProTableQueryRecord, Summary>({
  controller,
  filters,
  prefixCls,
}: SearchFieldsProps<RecordType, Query, Summary>) {
  const { token } = antdTheme.useToken()
  const fieldsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = fieldsRef.current
    const parent = container?.parentElement
    if (!container || !parent || typeof ResizeObserver === 'undefined') {
      return
    }

    let lastWidth: number | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const noTransitionCls = `${prefixCls}-search-fields-no-transition`
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width === undefined) return
      if (lastWidth === undefined) {
        lastWidth = width
        return
      }
      if (Math.abs(width - lastWidth) <= 0.5) return
      lastWidth = width
      container.classList.add(noTransitionCls)
      if (timer !== undefined) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        container.classList.remove(noTransitionCls)
      }, CONTAINER_RESIZE_SETTLE_MS)
    })
    observer.observe(parent)

    return () => {
      observer.disconnect()
      if (timer !== undefined) clearTimeout(timer)
      container.classList.remove(noTransitionCls)
    }
  }, [prefixCls, filters.length])

  if (filters.length === 0) {
    return null
  }

  return (
    <div ref={fieldsRef} className={`${prefixCls}-search-fields`}>
      {filters.map((field) => (
        <SearchFieldItem
          key={String(field.key)}
          controller={controller}
          field={field}
          prefixCls={prefixCls}
          token={token}
        />
      ))}
    </div>
  )
}

export function SearchMorePanel<RecordType, Query extends ProTableQueryRecord, Summary>({
  controller,
  filters,
  onClose,
  open,
  prefixCls,
}: SearchFieldsProps<RecordType, Query, Summary> & {
  onClose: () => void
  open: boolean
}) {
  const [mounted, setMounted] = useState(open)

  if (open && !mounted) {
    setMounted(true)
  }

  if (!mounted || filters.length === 0) {
    return null
  }

  return (
    <Drawer
      closable={false}
      focusable={DRAWER_FOCUSABLE}
      getContainer={false}
      open={open}
      placement="top"
      rootClassName={`${prefixCls}-search-overlay`}
      rootStyle={OVERLAY_ROOT_STYLE}
      styles={OVERLAY_DRAWER_STYLES}
      onClose={onClose}
    >
      <Flex
        className={`${prefixCls}-search-overlay-body`}
        align="center"
        gap="small"
        wrap="wrap"
      >
        <SearchFields controller={controller} filters={filters} prefixCls={prefixCls} />
      </Flex>
    </Drawer>
  )
}
