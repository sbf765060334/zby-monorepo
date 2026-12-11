import { ConfigProvider, Modal } from 'antd'
import { clsx } from 'clsx'
import * as React from 'react'

import type { ProModalProps } from './interface'
import useStyle from './style'

function toCssSize(value: React.CSSProperties['maxHeight']) {
  return typeof value === 'number' ? `${value}px` : value
}

export function ProModal({
  bodyHeightMode = 'max-height',
  prefixCls: customizePrefixCls,
  rootClassName,
  style,
  viewportMaxHeight,
  modalRender,
  ...rest
}: ProModalProps) {
  const { getPrefixCls } = React.useContext(ConfigProvider.ConfigContext)
  const prefixCls = getPrefixCls('pro-modal', customizePrefixCls)
  const [hashId, cssVarCls] = useStyle(prefixCls)
  const maxHeightVar = `--${prefixCls}-max-height`
  // Keep the inline style's existing precedence, but route it through the same
  // budget as fill height and overflow detection (including percentage values).
  const effectiveMaxHeight = style?.maxHeight ?? viewportMaxHeight
  const [measureRoot, setMeasureRoot] = React.useState<HTMLDivElement | null>(null)
  const [outerScroll, setOuterScroll] = React.useState(false)

  React.useEffect(() => {
    const root = measureRoot
    if (!root || !rest.open) return
    const modal = root.closest(`.${getPrefixCls('modal')}`)
    const container = root.querySelector<HTMLElement>(`.${getPrefixCls('modal-container')}`)
    const body = root.querySelector<HTMLElement>(`.${getPrefixCls('modal-body')}`)
    if (!(modal instanceof HTMLElement) || !container || !body) return
    let probe: HTMLDivElement | undefined
    let frame: number | undefined
    let lastOuterScroll: boolean | undefined
    let observer: ResizeObserver | undefined
    let probeExpression: string | undefined
    const update = () => {
      // offsetHeight excludes the opening animation's scale transform.
      const chromeHeight = container.offsetHeight - body.offsetHeight
      const computed = getComputedStyle(modal)
      const expression = computed.getPropertyValue(maxHeightVar).trim() || computed.maxHeight
      let budget = expression === 'none' ? Number.POSITIVE_INFINITY : Number.parseFloat(expression)
      if (expression !== 'none' && !/^[\d.]+px$/.test(expression)) {
        // Let CSS resolve percentages, calc(), min() and theme variables. Fixing the
        // result in pixels also prevents inherited percentage limits compounding.
        if (!probe) {
          probe = document.createElement('div')
          Object.assign(probe.style, {
            position: 'fixed',
            top: '0',
            left: '0',
            height: expression,
            width: '0',
            visibility: 'hidden',
            pointerEvents: 'none',
            padding: '0',
            border: '0',
            overflow: 'hidden',
          })
          // Keep the probe outside the animated modal: transforms establish a
          // containing block and would make fixed percentage heights self-referential.
          modal.parentElement?.append(probe)
          observer?.observe(probe)
        }
        if (probeExpression !== expression) {
          probe.style.height = expression
          probeExpression = expression
        }
        budget = probe.offsetHeight
      }
      const viewportHeight = modal.parentElement?.clientHeight || Number.POSITIVE_INFINITY
      const edgeSpace = Number.parseFloat(computed.paddingBottom) || 0
      const nextOuterScroll = !Number.isNaN(budget) && Math.min(budget, viewportHeight - edgeSpace * 2) < chromeHeight + 96
      const resolvedVar = `--${prefixCls}-resolved-max-height`
      const resolvedHeight = `${budget}px`
      if (Number.isFinite(budget) && modal.style.getPropertyValue(resolvedVar) !== resolvedHeight) {
        modal.style.setProperty(resolvedVar, resolvedHeight)
      } else if (expression === 'none' && modal.style.getPropertyValue(resolvedVar)) {
        modal.style.removeProperty(resolvedVar)
      }
      if (lastOuterScroll !== nextOuterScroll) {
        lastOuterScroll = nextOuterScroll
        setOuterScroll(nextOuterScroll)
      }
    }
    const schedule = () => {
      if (frame !== undefined) return
      frame = window.requestAnimationFrame(() => {
        frame = undefined
        update()
      })
    }
    // Environments without ResizeObserver still get initial and viewport-resize
    // measurements; element-only changes require the native API or a polyfill.
    observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined
    observer?.observe(container)
    observer?.observe(body)
    observer?.observe(modal)
    window.addEventListener('resize', schedule)
    update()
    return () => {
      observer?.disconnect()
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      probe?.remove()
      window.removeEventListener('resize', schedule)
    }
  }, [measureRoot, rest.open, effectiveMaxHeight, modalRender, getPrefixCls, maxHeightVar, prefixCls])

  return (
    <Modal
      {...rest}
      modalRender={(node) => (
        <div ref={setMeasureRoot} className={`${prefixCls}-measure`}>
          {modalRender ? modalRender(node) : node}
        </div>
      )}
      style={{
        ...style,
        maxHeight: undefined,
        ...(effectiveMaxHeight == null
          ? null
          : { [maxHeightVar]: toCssSize(effectiveMaxHeight) }),
      }}
      rootClassName={clsx(
        prefixCls,
        `${prefixCls}-body-height-mode-${bodyHeightMode}`,
        outerScroll && `${prefixCls}-outer-scroll`,
        hashId,
        cssVarCls,
        rootClassName,
      )}
    />
  )
}

ProModal.displayName = 'ProModal'

export default ProModal
