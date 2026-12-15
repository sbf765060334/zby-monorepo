import type { ActionSize } from './layout'

const MIN_COLUMN_WIDTH_EM = 4
const MIN_READABLE_LABEL_EM = 2
const INTRINSIC_WIDTHS = new Set(['auto', 'max-content', 'min-content', 'fit-content', 'stretch', 'contain', 'calc-size'])

export interface ActionMeasurement extends ActionSize {
  iconSpace: number
  labelText: string
}

const pixels = (value: string) => Number.parseFloat(value) || 0

function inlineChrome(style: CSSStyleDeclaration) {
  return pixels(style.paddingLeft) + pixels(style.paddingRight) + pixels(style.borderLeftWidth) + pixels(style.borderRightWidth)
}

function preferredWidth(control: HTMLElement) {
  if (typeof control.computedStyleMap === 'function') {
    return control.computedStyleMap().get('width')?.toString() ?? 'auto'
  }
  // 无盒子时 CSSOM 返回计算值，保留 auto/百分比等信息，而不是已受列宽限制的使用值。
  const display = control.style.getPropertyValue('display')
  const priority = control.style.getPropertyPriority('display')
  control.style.setProperty('display', 'none', 'important')
  try {
    return getComputedStyle(control).width
  } finally {
    if (display) control.style.setProperty('display', display, priority)
    else control.style.removeProperty('display')
  }
}

// CSS 类、逻辑尺寸与内联声明共用浏览器的尺寸解析；百分比和固有尺寸只约束按钮内容。
function explicitWidth(control: HTMLElement, style: CSSStyleDeclaration) {
  const width = preferredWidth(control)
  if (!width || width.includes('%') || INTRINSIC_WIDTHS.has(width.split('(')[0].trim())) return 0
  const removeLimit = !control.style.maxWidth && style.maxWidth === '100%'
  if (removeLimit) control.style.maxWidth = 'none'
  try {
    return control.getBoundingClientRect().width || pixels(getComputedStyle(control).width)
  } finally {
    if (removeLimit) control.style.removeProperty('max-width')
  }
}

export function measureAction(slot: HTMLElement): ActionMeasurement {
  const control = slot.querySelector<HTMLElement>('button, a')
  if (!control) return { natural: 0, minimum: 0, iconSpace: 0, labelText: '' }
  const style = getComputedStyle(control)
  const gap = pixels(style.columnGap || style.gap)
  const chrome = inlineChrome(style)
  const label = control.querySelector<HTMLElement>('[data-action-label]')
  if (!label) {
    const children = Array.from(control.children) as HTMLElement[]
    const content = children.reduce((sum, child) => sum + Math.max(child.scrollWidth, child.getBoundingClientRect().width), 0)
    const natural = content + Math.max(0, children.length - 1) * gap + chrome
    return { natural, minimum: natural, iconSpace: 0, labelText: '' }
  }

  const labelStyle = getComputedStyle(label)
  const labelChrome = inlineChrome(labelStyle)
  const labelBorders = pixels(labelStyle.borderLeftWidth) + pixels(labelStyle.borderRightWidth)
  const labelWidth = Math.max(label.scrollWidth + labelBorders, label.getBoundingClientRect().width)
  const textWidth = Math.max(0, labelWidth - labelChrome)
  const fontSize = pixels(labelStyle.fontSize) || pixels(style.fontSize) || 14
  const icon = control.querySelector<HTMLElement>('[data-action-icon]')
  const iconWrapper = icon?.parentElement
  let iconSpace = 0
  if (iconWrapper) {
    const iconStyle = getComputedStyle(iconWrapper)
    if (iconStyle.display !== 'none') {
      const iconWidth = iconWrapper.getBoundingClientRect().width ||
        (pixels(iconStyle.width) || Math.max(fontSize, icon?.getBoundingClientRect().width ?? 0)) + inlineChrome(iconStyle)
      iconSpace = iconWidth + pixels(iconStyle.marginLeft) + pixels(iconStyle.marginRight) + gap
    }
  }
  const explicitMinimum = style.minWidth.endsWith('px') ? pixels(style.minWidth) : 0
  const minimum = Math.max(explicitMinimum, fontSize * MIN_COLUMN_WIDTH_EM, iconSpace + Math.min(textWidth, fontSize * MIN_READABLE_LABEL_EM) + labelChrome + chrome)
  const natural = Math.max(minimum, labelWidth + (icon?.dataset.normalIcon === 'true' ? iconSpace : 0) + chrome, explicitWidth(control, style))
  return { natural, minimum, iconSpace, labelText: label.textContent ?? '' }
}

export function actionMeasurementTargets(root: HTMLElement): Set<Element> {
  const targets = new Set<Element>(root.querySelectorAll(
    '[data-action-control], [data-more-slot] button, [data-more-slot] a, [data-action-label], [data-action-label] *, [data-action-icon], [data-action-icon] img',
  ))
  root.querySelectorAll('[data-action-icon]').forEach((icon) => {
    if (icon.parentElement) targets.add(icon.parentElement)
  })
  return targets
}
