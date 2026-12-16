import type { CSSProperties } from 'react'
import { useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ConfigProvider, theme } from 'antd'
import type { ButtonProps } from 'antd'
import { ProTableActions } from '@zby/pro'
import { ZbyIntlProvider } from '@zby/intl'
import { zbyProIntlResources } from '../../../packages/zby-pro/src/locale/intl-resources'

type Options = {
  width?: number
  grid: boolean
  loading: boolean
  short: boolean
  block: boolean
  anchor: boolean
  fontSize: number
  iconPlacement: 'start' | 'end'
  ordinaryIcon: boolean
  iconStyle?: CSSProperties
  rootStyle?: CSSProperties
  contentStyle?: CSSProperties
  semanticFunction: boolean
  rootLoadingWidth?: number
  contextStyles: boolean
  dynamicIcon: boolean
  rtl: boolean
  dark: boolean
  longLabel: boolean
  className?: string
  customLabel: boolean
  confirm: boolean
  hideFirst: boolean
  visibleCount: number
  actionCount: number
  maxRows: number
}

declare global {
  interface Window {
    tableActionsHarness: {
      update: (next: Partial<Options>, reset?: boolean) => void
      clicks: number
      resizeLabel: (width: number) => void
    }
  }
}

const root = createRoot(document.getElementById('root')!)
const defaults: Options = {
  width: 120,
  grid: true,
  loading: false,
  short: false,
  block: false,
  anchor: false,
  fontSize: 14,
  iconPlacement: 'start',
  ordinaryIcon: false,
  semanticFunction: false,
  contextStyles: false,
  dynamicIcon: false,
  rtl: false,
  dark: false,
  longLabel: false,
  customLabel: false,
  confirm: false,
  hideFirst: false,
  visibleCount: 2,
  actionCount: 2,
  maxRows: 1,
}
let options = defaults
let version = 0
const labelResizers = new Set<(width: number) => void>()

function SelfSizingLabel() {
  const [width, setWidth] = useState(80)
  useLayoutEffect(() => {
    labelResizers.add(setWidth)
    return () => {
      labelResizers.delete(setWidth)
    }
  }, [])
  return <span style={{ display: 'inline-block', width }}>保存</span>
}

window.tableActionsHarness = {
  clicks: 0,
  resizeLabel(width) {
    flushSync(() => labelResizers.forEach((resize) => resize(width)))
  },
  update(next, reset = false) {
    options = { ...(reset ? defaults : options), ...next }
    if (reset) {
      version += 1
      window.tableActionsHarness.clicks = 0
    }
    const semanticStyles = { root: options.rootStyle, icon: options.iconStyle, content: options.contentStyle }
    const styles: ButtonProps['styles'] = options.semanticFunction
      ? ({ props }) => ({ ...semanticStyles, root: { ...semanticStyles.root, ...(props.loading && options.rootLoadingWidth ? { width: options.rootLoadingWidth } : {}) } })
      : semanticStyles
    flushSync(() => root.render(
      <ZbyIntlProvider locale="zh-CN" resources={zbyProIntlResources}>
        <ConfigProvider
          direction={options.rtl ? 'rtl' : 'ltr'}
          theme={{ algorithm: options.dark ? theme.darkAlgorithm : theme.defaultAlgorithm, token: { motion: false, fontSize: options.fontSize } }}
          button={{
            styles: options.contextStyles ? styles : undefined,
            loadingIcon: options.dynamicIcon ? <img src="./slow-loading.svg" alt="" style={{ height: 14 }} /> : undefined,
          }}
        >
          <div id="host" style={{ margin: 24, width: 'max-content' }}>
            <ProTableActions
              key={version}
              width={options.width}
              maxVisibleCount={options.visibleCount}
              layout={options.grid ? { maxRows: options.maxRows, maxColumns: 2 } : undefined}
              actions={Array.from({ length: options.actionCount }, (_, key) => ['保存较长文案', '查看较长文案'][key % 2]).map((label, key) => ({
                key,
                show: !options.hideFirst || key !== 0,
                label: options.customLabel ? <SelfSizingLabel /> : options.short ? ['看', '编'][key % 2] : options.longLabel ? label.repeat(100) : options.dynamicIcon ? `${label}额外文案` : label,
                loading: options.loading,
                block: options.block,
                href: options.anchor ? '#target' : undefined,
                popconfirm: options.confirm && key === 0 ? {
                  title: '确定执行该操作吗？',
                  onConfirm: () => new Promise<void>((resolve) => {
                    window.tableActionsHarness.clicks += 1
                    setTimeout(resolve, 100)
                  }),
                } : undefined,
                icon: options.ordinaryIcon ? <span>+</span> : undefined,
                iconPlacement: options.iconPlacement,
                styles: options.contextStyles ? undefined : styles,
                className: options.className,
                onClick: () => { window.tableActionsHarness.clicks += 1 },
              }))}
            />
          </div>
        </ConfigProvider>
      </ZbyIntlProvider>,
    ))
  },
}
window.tableActionsHarness.update({})
