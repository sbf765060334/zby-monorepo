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
  const [measureRoot, setMeasureRoot] = React.useState<HTMLDivElement | null>(null)
  const [outerScroll, setOuterScroll] = React.useState(false)

  React.useEffect(() => {
    const root = measureRoot
    if (!root) return
    const modal = root.closest(`.${getPrefixCls('modal')}`)
    const container = root.querySelector<HTMLElement>(`.${getPrefixCls('modal-container')}`)
    const body = root.querySelector<HTMLElement>(`.${getPrefixCls('modal-body')}`)
    if (!(modal instanceof HTMLElement) || !container || !body) return
    const update = () => {
      // offsetHeight excludes the opening animation's scale transform.
      const chromeHeight = container.offsetHeight - body.offsetHeight
      const computed = getComputedStyle(modal)
      const expression = computed.getPropertyValue(maxHeightVar).trim() || computed.maxHeight
      let budget = Number.parseFloat(expression)
      if (!/^[\d.]+px$/.test(expression)) {
        // Let CSS resolve percentages, calc(), min() and theme variables. Fixing the
        // result in pixels also prevents inherited percentage limits compounding.
        const probe = document.createElement('div')
        Object.assign(probe.style, {
          position: 'fixed',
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
        budget = probe.offsetHeight
        probe.remove()
      }
      if (Number.isFinite(budget)) modal.style.setProperty(`--${prefixCls}-resolved-max-height`, `${budget}px`)
      const viewportHeight = modal.parentElement?.clientHeight || Number.POSITIVE_INFINITY
      const edgeSpace = Number.parseFloat(computed.paddingBottom) || 0
      setOuterScroll(Number.isFinite(budget) && Math.min(budget, viewportHeight - edgeSpace * 2) < chromeHeight + 96)
    }
    const observer = new ResizeObserver(update)
    observer.observe(container)
    observer.observe(body)
    observer.observe(modal)
    window.addEventListener('resize', update)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [measureRoot, rest.open, viewportMaxHeight, getPrefixCls, maxHeightVar, prefixCls])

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
        ...(viewportMaxHeight == null
          ? null
          : { [maxHeightVar]: toCssSize(viewportMaxHeight) }),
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
