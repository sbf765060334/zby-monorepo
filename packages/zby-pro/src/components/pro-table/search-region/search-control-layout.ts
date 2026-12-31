import type { CSSProperties } from 'react'

import { hasSearchValue } from '../utils/search'

export { hasSearchValue }

export type AutoWidthKind = 'input' | 'picker' | 'select'

export type SearchControlFieldNames = {
  children?: string
  label?: string
  title?: string
  value?: string
}

export type SearchControlProps = {
  'aria-labelledby'?: string
  className?: string
  disabled?: boolean | [boolean, boolean]
  deduplicate?: boolean
  readOnly?: boolean
  allowClear?: unknown
  fieldNames?: SearchControlFieldNames
  labelInValue?: boolean
  maxTagCount?: unknown
  maxTagTextLength?: unknown
  maxTagPlaceholder?: unknown
  mode?: unknown
  multiple?: boolean
  format?: unknown
  options?: unknown
  placeholder?: unknown
  prefix?: unknown
  formatter?: unknown
  showTime?: unknown
  size?: string
  style?: CSSProperties
  treeData?: unknown
}

export type SearchSizeToken = {
  controlHeight: number
  fontFamily: string
  fontSize: number
  controlPaddingHorizontalSM?: number
  controlPaddingHorizontal?: number
  /** 大号 Select 和范围选择器分隔符的字号，缺省时按 fontSize + 2。 */
  fontSizeLG?: number
  fontSizeIcon: number
  lineWidth: number
  marginXXS: number
  marginXS: number
  paddingSM: number
  paddingXS: number
  paddingXXS: number
}

export type SelectMeasurePlan = {
  labels: string[]
  mode: 'single' | 'tags'
  restCount: number
}

const CASCADER_PATH_SEPARATOR = ' / '
const SELECT_SEARCH_MIN_WIDTH = 4
const SELECT_TAG_CLOSE_SIZE = 10
const SELECT_TAG_LAYOUT_SLACK = 1

let measureContext: CanvasRenderingContext2D | null | undefined
let measureFont = ''

export function getElementName(type: unknown) {
  if (typeof type === 'string') {
    return type
  }

  if (type && (typeof type === 'function' || typeof type === 'object')) {
    const named = type as { displayName?: string; name?: string }
    return named.displayName ?? named.name ?? ''
  }

  return ''
}

export function getAutoWidthKind(name: string): AutoWidthKind | null {
  if (
    name === 'Input' ||
    name === 'MultiInput' ||
    name === 'Search' ||
    name === 'Password' ||
    name === 'TextArea' ||
    name.startsWith('Input.')
  ) {
    return 'input'
  }

  if (
    name === 'DatePicker' ||
    name === 'TimePicker' ||
    name === 'RangePicker' ||
    name === 'WeekPicker' ||
    name === 'MonthPicker' ||
    name === 'QuarterPicker' ||
    name === 'YearPicker'
  ) {
    return 'picker'
  }

  if (name === 'Select' || name === 'Cascader' || name === 'TreeSelect') {
    return 'select'
  }

  return null
}

export function hasExplicitWidth(width: CSSProperties['width']) {
  return width != null && width !== '' && width !== 'auto'
}

export function getSelectMeasurePlan(
  props: SearchControlProps,
  value: unknown,
  elementName: string,
): SelectMeasurePlan | undefined {
  if (!hasSearchValue(value)) {
    return undefined
  }

  const options = collectOptions(props)
  const names = getFieldNames(props, elementName)

  if (isMultipleControl(props)) {
    const items = Array.isArray(value)
      ? value.filter((item) => item != null && item !== '')
      : []
    const labeled = elementName === 'Select' && hasResponsiveTags(props) && props.labelInValue
    const labels = items
      .map((item) => {
        const entry = labeled ? asRecord(item) : undefined
        if (typeof entry?.label === 'string' || typeof entry?.label === 'number') {
          return String(entry.label)
        }
        return formatSelectItem(entry ? entry.value : item, options, names, elementName, true)
      })
      .filter(Boolean)
    if (labels.length === 0) {
      return undefined
    }

    const limit = resolveVisibleTagLimit(props.maxTagCount, labels.length)
    return {
      labels: labels.slice(0, limit),
      mode: 'tags',
      restCount: labels.length - limit,
    }
  }

  const text = formatSelectItem(value, options, names, elementName, false)
  if (!text) {
    return undefined
  }

  return {
    labels: [text],
    mode: 'single',
    restCount: 0,
  }
}

export function measureContentWidth(
  kind: AutoWidthKind,
  props: SearchControlProps,
  value: unknown,
  token: SearchSizeToken,
  elementName: string,
  focused = false,
) {
  if (kind === 'select') {
    const plan = getSelectMeasurePlan(props, value, elementName)
    if (!plan) {
      return undefined
    }

    if (plan.mode === 'tags') {
      return measureTagListWidth(plan.labels, plan.restCount, token)
    }

    return measureText(plan.labels[0] ?? '', token)
  }

  if (kind === 'picker') {
    const format = pickerMeasureFormat(props)
    const texts = (Array.isArray(value) ? value : [value])
      .map((item) => formatPickerMeasureText(item, format))
      .filter(Boolean)
    if (texts.length === 0) {
      return undefined
    }

    return texts.reduce((sum, text) => sum + measureText(text, token), 0)
  }

  if (elementName === 'MultiInput' && Array.isArray(value)) {
    if (focused) {
      const text = typeof props.formatter === 'function'
        ? props.formatter(value)
        : value.filter((item) => item != null && item !== '').join(', ')
      return typeof text === 'string' ? measureText(text, token) : undefined
    }

    const items = value.filter((item) => item != null && item !== '').map(String)
    const values = props.deduplicate ? Array.from(new Set(items)) : items
    if (values.length === 0) {
      return undefined
    }

    return measureMultiInputTagListWidth(values, token, props)
  }

  if (Array.isArray(value)) {
    const texts = value
      .map((item) => (item == null || item === '' ? '' : String(item)))
      .filter(Boolean)
    if (texts.length === 0) {
      return undefined
    }

    return texts.reduce((sum, text) => sum + measureText(text, token), 0)
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return measureText(String(value), token)
  }

  return undefined
}

export function resolveInlineSearchControlStyle(
  kind: AutoWidthKind,
  props: SearchControlProps,
  value: unknown,
  token: SearchSizeToken,
  elementName: string,
  componentSize?: string,
  focused = false,
  editingText?: string,
) {
  const style = props.style
  if (hasExplicitWidth(style?.width) || hasExplicitWidth(style?.maxWidth)) {
    return style
  }

  const responsive = elementName === 'Select' && hasResponsiveTags(props)
  // 大号 Select 只放大文字，箭头和标签间距仍使用原主题尺寸。
  const effectiveSize = props.size ?? componentSize
  const textToken = (responsive || elementName === 'MultiInput') && effectiveSize === 'large'
    ? { ...token, fontSize: token.fontSizeLG ?? token.fontSize + 2 }
    : token
  const prefix = responsive ? props.prefix : undefined
  const prefixWidth = (typeof prefix === 'string' && prefix !== '') || typeof prefix === 'number'
    ? measureText(String(prefix), textToken) + selectMultipleInset(token) + token.paddingXXS
    : 0
  const inputPrefix = kind === 'input' && ((typeof props.prefix === 'string' && props.prefix !== '') || typeof props.prefix === 'number')
    ? measureText(String(props.prefix), textToken) + token.paddingXXS + (elementName === 'MultiInput' && !focused ? 4 : 0)
    : 0
  const extra = controlExtraWidth(kind, props, token, elementName, effectiveSize) + prefixWidth + inputPrefix
  const userMin = toPx(style?.minWidth)
  const minContent = token.fontSize * 2
  // 输入法确认前，原文已有内容，查询数组可能仍为空。
  const displayValue = elementName === 'MultiInput' && focused ? editingText ?? value : value
  const contentWidth = measureContentWidth(kind, props, displayValue, textToken, elementName, focused)
  const placeholderWidth = measurePlaceholderWidth(props.placeholder, textToken)
  // 有前缀时，antd 会取消多选占位符的起始缩进。
  const placeholderInset =
    kind === 'select' && isMultipleControl(props) && !prefixWidth ? selectMultipleInset(token) : 0
  const placeholderSlack = kind === 'select' ? SELECT_TAG_LAYOUT_SLACK : 0
  const autoWidth = hasSearchValue(displayValue)
    ? Math.max(
        Math.ceil((contentWidth ?? 0) + (contentWidth ? extra : 0)),
        userMin,
        minContent,
      )
    : Math.max(
        placeholderWidth != null
          ? Math.ceil(placeholderWidth + extra + placeholderInset + placeholderSlack)
          : Math.ceil(token.controlHeight * 4 + prefixWidth),
        userMin,
      )

  // 输入框和选择器用测量宽度封顶。像素写进 minWidth 会压过 max-width。
  // 时间日期不写死 width：面板预选时输入框里的文字已经变了，但筛选值还没提交，
  // 固定宽度会把预选文字挤住。最小宽度只做底，实际宽度仍由内容撑开。
  const nextStyle: CSSProperties = {
    ...style,
    maxWidth: style?.maxWidth ?? '100%',
    minWidth: style?.minWidth ?? (kind === 'picker' ? autoWidth : 0),
  }
  if (kind !== 'picker') {
    nextStyle.width = autoWidth
  }

  return nextStyle
}

function hasResponsiveTags(props: SearchControlProps) {
  return props.maxTagCount === 'responsive' && (props.mode === 'multiple' || props.mode === 'tags')
}

export function resolveAutoWidthTagProps(props: SearchControlProps, _value: unknown, isSelect: boolean) {
  if (hasExplicitWidth(props.style?.width) || hasExplicitWidth(props.style?.maxWidth) || props.maxTagCount !== 'responsive') {
    return {}
  }

  // 原生 Select 保留调用方的 responsive 配置，只添加布局标记。
  if (isSelect && hasResponsiveTags(props)) {
    return { 'data-responsive-tags': true }
  }

  return {}
}

function isMultipleControl(props: SearchControlProps) {
  return props.mode === 'multiple' || props.mode === 'tags' || props.multiple === true
}

function collectOptions(props: SearchControlProps) {
  if (Array.isArray(props.options)) {
    return props.options
  }

  if (Array.isArray(props.treeData)) {
    return props.treeData
  }

  return []
}

function getFieldNames(props: SearchControlProps, elementName: string) {
  const isTree = elementName === 'TreeSelect'
  return {
    children: props.fieldNames?.children ?? 'children',
    label: props.fieldNames?.label ?? (isTree ? 'title' : 'label'),
    title: props.fieldNames?.title ?? 'title',
    value: props.fieldNames?.value ?? 'value',
  }
}

function asRecord(value: unknown) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
}

function optionText(option: Record<string, unknown>, names: ReturnType<typeof getFieldNames>) {
  const raw = option[names.label] ?? option[names.title]
  if (typeof raw === 'string' || typeof raw === 'number') {
    return String(raw)
  }
}

function fallbackText(value: unknown) {
  if (value == null || value === '') {
    return ''
  }

  return String(value)
}

function findOptionLabel(
  list: unknown[],
  value: unknown,
  names: ReturnType<typeof getFieldNames>,
): string | undefined {
  for (const item of list) {
    const rec = asRecord(item)
    if (!rec) {
      if (item === value) {
        return fallbackText(item)
      }
      continue
    }

    if (rec[names.value] === value) {
      return optionText(rec, names) ?? fallbackText(value)
    }

    const nested = rec[names.children] ?? rec.options
    if (Array.isArray(nested)) {
      const found = findOptionLabel(nested, value, names)
      if (found) {
        return found
      }
    }
  }
}

function pathLabels(
  options: unknown[],
  path: unknown[],
  names: ReturnType<typeof getFieldNames>,
) {
  const labels: string[] = []
  let current: unknown[] | undefined = options

  for (const segment of path) {
    const rec: Record<string, unknown> | undefined = Array.isArray(current)
      ? current
          .map(asRecord)
          .find((item): item is Record<string, unknown> => item != null && item[names.value] === segment)
      : undefined

    if (rec) {
      labels.push(optionText(rec, names) ?? fallbackText(segment))
      const children: unknown = rec[names.children]
      current = Array.isArray(children) ? children : undefined
      continue
    }

    labels.push(fallbackText(segment))
    current = undefined
  }

  return labels.filter(Boolean)
}

function formatSelectItem(
  item: unknown,
  options: unknown[],
  names: ReturnType<typeof getFieldNames>,
  elementName: string,
  multiple: boolean,
) {
  if (Array.isArray(item)) {
    const labels = pathLabels(options, item, names)
    if (labels.length === 0) {
      return ''
    }

    if (elementName === 'Cascader' && multiple) {
      return labels[labels.length - 1] ?? ''
    }

    return labels.join(CASCADER_PATH_SEPARATOR)
  }

  return findOptionLabel(options, item, names) ?? fallbackText(item)
}

function resolveVisibleTagLimit(maxTagCount: unknown, total: number) {
  if (typeof maxTagCount === 'number' && Number.isFinite(maxTagCount)) {
    return Math.min(total, Math.max(0, Math.floor(maxTagCount)))
  }

  return total
}

function measureTagListWidth(labels: string[], restCount: number, token: SearchSizeToken) {
  let width = 0

  for (const text of labels) {
    width += measureSelectTagWidth(text, token, true)
  }

  if (restCount > 0) {
    width += measureSelectTagWidth(formatRestTagLabel(restCount), token, false)
  }

  return width + SELECT_SEARCH_MIN_WIDTH
}

function formatMultiInputTagLabel(value: unknown, maxTagTextLength: unknown) {
  if (value == null || value === '') {
    return ''
  }

  const text = String(value)
  if (typeof maxTagTextLength === 'number' && Number.isFinite(maxTagTextLength) && text.length > maxTagTextLength) {
    return `${text.slice(0, Math.max(0, Math.floor(maxTagTextLength)))}…`
  }

  return text
}

function measureMultiInputTagListWidth(values: string[], token: SearchSizeToken, props: SearchControlProps) {
  const limit = resolveVisibleTagLimit(props.maxTagCount, values.length)
  const closable = !props.disabled && !props.readOnly
  let width = 0

  for (const value of values.slice(0, limit)) {
    const text = formatMultiInputTagLabel(value, props.maxTagTextLength)
    width += measureSelectTagWidth(text, token, closable) + (closable ? 0 : token.paddingXXS)
  }

  if (limit < values.length) {
    const label = formatMultiInputRestLabel(props.maxTagPlaceholder, values.slice(limit))
    width += measureSelectTagWidth(label, token, false) + token.paddingXXS
  }

  return width
}

function formatMultiInputRestLabel(maxTagPlaceholder: unknown, rest: string[]) {
  if (typeof maxTagPlaceholder === 'function') {
    const label = maxTagPlaceholder(rest.map((value) => ({ value, label: value })))
    if (typeof label === 'string' || typeof label === 'number') {
      return String(label)
    }
  }

  if (typeof maxTagPlaceholder === 'string' || typeof maxTagPlaceholder === 'number') {
    return String(maxTagPlaceholder)
  }

  return `+${rest.length}`
}

function formatRestTagLabel(restCount: number) {
  return `+ ${restCount} ...`
}

function measureSelectTagWidth(text: string, token: SearchSizeToken, closable: boolean) {
  const itemMargin = Math.floor(token.paddingXXS / 2)
  const closeChrome = closable ? SELECT_TAG_CLOSE_SIZE + token.paddingXXS : 0
  return (
    Math.ceil(
      measureText(text, token) +
        token.paddingXS +
        token.paddingXXS +
        closeChrome +
        itemMargin * 2 +
        token.lineWidth,
    ) + SELECT_TAG_LAYOUT_SLACK
  )
}

function placeholderTexts(placeholder: unknown) {
  if (typeof placeholder === 'string' && placeholder) {
    return [placeholder]
  }

  if (Array.isArray(placeholder)) {
    return placeholder.filter((item): item is string => typeof item === 'string' && item.length > 0)
  }

  return []
}

function pickerMeasureFormat(props: SearchControlProps) {
  if (typeof props.format === 'string' && props.format) {
    return props.format
  }

  return props.showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'
}

function padDatePart(value: number) {
  return String(value).padStart(2, '0')
}

function formatNativeDate(value: Date, format: string) {
  return format
    .replace(/YYYY/g, String(value.getFullYear()))
    .replace(/MM/g, padDatePart(value.getMonth() + 1))
    .replace(/DD/g, padDatePart(value.getDate()))
    .replace(/HH/g, padDatePart(value.getHours()))
    .replace(/mm/g, padDatePart(value.getMinutes()))
    .replace(/ss/g, padDatePart(value.getSeconds()))
}

function formatPickerMeasureText(value: unknown, format: string) {
  if (value == null || value === '') {
    return ''
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }

  if (typeof value === 'object' && typeof (value as { format?: unknown }).format === 'function') {
    const formatted = (value as { format: (template: string) => unknown }).format(format)
    return typeof formatted === 'string' ? formatted : ''
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatNativeDate(value, format)
  }

  return ''
}

function measurePlaceholderWidth(placeholder: unknown, token: SearchSizeToken) {
  const texts = placeholderTexts(placeholder)
  if (texts.length === 0) {
    return undefined
  }

  return texts.reduce((sum, text) => sum + measureText(text, token), 0)
}

function selectInlinePad(token: SearchSizeToken) {
  return Math.max(token.paddingSM - token.lineWidth, 0)
}

function selectArrowReserve(token: SearchSizeToken) {
  return Math.max(Math.ceil(token.fontSize * 1.25), token.fontSizeIcon)
}

function selectMultipleStartPad(token: SearchSizeToken) {
  const itemHeight = Math.min(
    token.controlHeight - token.paddingXXS * 2,
    token.controlHeight - token.lineWidth * 2,
  )
  return Math.max((token.controlHeight - itemHeight) / 2 - token.lineWidth, 0)
}

function selectMultipleInset(token: SearchSizeToken) {
  const itemMargin = Math.floor(token.paddingXXS / 2)
  return Math.max(
    selectInlinePad(token) - selectMultipleStartPad(token) + itemMargin - token.lineWidth * 2,
    0,
  )
}

function pickerSeparatorWidth(token: SearchSizeToken) {
  // antd 分隔符宽 1em（fontSizeLG），两侧再加 paddingXS。
  return (token.fontSizeLG ?? token.fontSize + 2) + token.paddingXS * 2
}

function pickerSuffixWidth(token: SearchSizeToken) {
  return token.fontSize + token.paddingXS
}

function controlExtraWidth(
  kind: AutoWidthKind,
  props: SearchControlProps,
  token: SearchSizeToken,
  elementName: string,
  size?: string,
) {
  const inlinePad = selectInlinePad(token)
  const borders = token.lineWidth * 2

  if (kind === 'select') {
    const arrowReserve = selectArrowReserve(token)
    if (isMultipleControl(props)) {
      return selectMultipleStartPad(token) + inlinePad + arrowReserve + borders
    }
    return inlinePad * 2 + arrowReserve + borders
  }

  if (kind === 'picker') {
    const suffix = pickerSuffixWidth(token)
    const separator = elementName === 'RangePicker' || Array.isArray(props.placeholder)
      ? pickerSeparatorWidth(token)
      : 0
    return inlinePad * 2 + separator + suffix + borders
  }

  if (kind === 'input') {
    const suffixChrome = props.allowClear ? token.fontSizeIcon + token.marginXXS : 0
    if (elementName === 'MultiInput') {
      // antd 小号 Input 沿用正常字号，缩小的是水平内边距。
      const padding = size === 'small'
        ? token.controlPaddingHorizontalSM ?? token.paddingXS
        : size === 'large' ? token.controlPaddingHorizontal ?? token.paddingSM : token.paddingSM
      return Math.max(0, padding - token.lineWidth) * 2 + suffixChrome
    }
    return inlinePad * 2 + suffixChrome
  }

  return inlinePad * 2 + token.fontSizeIcon + token.marginXXS
}

function toPx(value: CSSProperties['minWidth']) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.endsWith('px')) {
    const next = Number.parseFloat(value)
    return Number.isFinite(next) ? next : 0
  }

  return 0
}

function estimateTextWidth(text: string, fontSize: number) {
  let width = 0
  const latin = fontSize * (8 / 14)
  for (const char of text) {
    width += char.charCodeAt(0) > 255 ? fontSize : latin
  }
  return width
}

function measureText(text: string, token: SearchSizeToken) {
  if (!text) {
    return 0
  }

  const font = `${token.fontSize}px ${token.fontFamily}`

  try {
    if (typeof document !== 'undefined') {
      if (measureContext === undefined) {
        const context = document.createElement('canvas').getContext('2d')
        measureContext = context ?? null
      }

      if (measureContext) {
        if (measureFont !== font) {
          measureContext.font = font
          measureFont = font
        }
        const width = measureContext.measureText(text).width
        if (width > 0) {
          return width
        }
      }
    }
  } catch {
    measureContext = null
    measureFont = ''
  }

  return estimateTextWidth(text, token.fontSize)
}
