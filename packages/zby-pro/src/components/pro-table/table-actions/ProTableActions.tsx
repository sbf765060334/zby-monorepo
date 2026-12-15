import * as React from 'react'
import { DownOutlined, LoadingOutlined } from '@ant-design/icons'
import { useIntl } from '@zby/intl'
import { Button, ConfigProvider, Dropdown, Popconfirm, Tooltip } from 'antd'
import type { MenuProps, TooltipProps } from 'antd'
import { clsx } from 'clsx'

import type { ProTableActionInfo, ProTableActionItem, ProTableActionsProps, ProTableActionTooltip } from '../interface'
import { useProTableActionsStyle } from '../style'
import { naturalGridWidths, normalizeActionCount, resolveActionLayout } from './layout'
import { actionMeasurementTargets, measureAction } from './measurement'
import type { ActionMeasurement } from './measurement'

const DEFAULT_MORE_ARROW = <DownOutlined aria-hidden />
const DEFAULT_LOADING_ICON = <LoadingOutlined />
const EXPOSED_BUTTON_STYLE = { paddingInline: 0, marginInline: 0 }

function getLoadingDelay(loading: ProTableActionItem['loading']): number {
  return typeof loading === 'object' && typeof loading.delay === 'number' && loading.delay > 0 ? loading.delay : 0
}

// 外露按钮与菜单共享加载状态；delay 仅控制首次进入，已加载时修改 delay 不退出。
function useActionLoading<RecordType>(items: ProTableActionItem<RecordType>[]) {
  const [active, setActive] = React.useState(() => new Set(items
    .filter((item) => item.loading && getLoadingDelay(item.loading) === 0)
    .map((item) => item.key)))
  const timers = React.useRef(new Map<React.Key, { delay: number; timer: ReturnType<typeof setTimeout> }>())
  React.useLayoutEffect(() => {
    const requested = new Map<React.Key, number>()
    items.forEach((item) => {
      if (item.loading) requested.set(item.key, getLoadingDelay(item.loading))
    })
    const cancelled = new Set<React.Key>()
    timers.current.forEach((entry, key) => {
      if (requested.get(key) === entry.delay && !active.has(key)) return
      clearTimeout(entry.timer)
      timers.current.delete(key)
      if (!active.has(key)) cancelled.add(key)
    })
    const immediate = [...requested].filter(([, delay]) => delay === 0).map(([key]) => key)
    if (cancelled.size || [...active].some((key) => !requested.has(key)) || immediate.some((key) => !active.has(key))) {
      // 保留其他操作的新更新，同时撤销旧计时器已入队但尚未提交的激活。
      setActive((prev) => new Set([...prev].filter((key) => requested.has(key) && !cancelled.has(key)).concat(immediate)))
    }
    requested.forEach((delay, key) => {
      if (delay === 0 || active.has(key) || timers.current.has(key)) return
      const timer = setTimeout(() => setActive((prev) => new Set(prev).add(key)), delay)
      timers.current.set(key, { delay, timer })
    })
  })
  React.useLayoutEffect(() => {
    const currentTimers = timers.current
    return () => {
      currentTimers.forEach(({ timer }) => clearTimeout(timer))
      currentTimers.clear()
    }
  }, [])
  return React.useCallback((item: ProTableActionItem<RecordType>) => Boolean(item.loading) &&
    (getLoadingDelay(item.loading) === 0 || active.has(item.key)), [active])
}

function isTooltipProps(tooltip: ProTableActionTooltip): tooltip is Omit<TooltipProps, 'children'> {
  return (
    typeof tooltip === 'object' &&
    tooltip !== null &&
    !Array.isArray(tooltip) &&
    !React.isValidElement(tooltip)
  )
}

function renderTooltip(node: React.ReactElement, tooltip: ProTableActionTooltip | undefined) {
  if (!tooltip) return node
  const tooltipProps: Omit<TooltipProps, 'children'> = isTooltipProps(tooltip)
    ? tooltip
    : { title: tooltip }
  if (!tooltipProps.title && !tooltipProps.overlay) return node
  return <Tooltip {...tooltipProps}>{node}</Tooltip>
}

function isActionShown<RecordType>(
  item: ProTableActionItem<RecordType>,
  record: RecordType | undefined,
  index: number | undefined,
) {
  const show = typeof item.show === 'function'
    ? item.show({ record, index, key: item.key })
    : item.show
  return show !== false
}

// 与文案省略场景一致：优先使用业务 title，否则从可读取的 children 提取全文。
// 自定义组件内部渲染的文案无法静态提取，需要业务显式提供 title。
function collectText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return collectText(node.props.children)
  return ''
}

export function ProTableActions<RecordType>({
  actions,
  record,
  index,
  layout,
  maxVisibleCount,
  width,
  moreText,
  moreButtonProps,
  dropdownProps,
  className,
  style,
  prefixCls: customizePrefixCls,
}: ProTableActionsProps<RecordType>) {
  const { getPrefixCls, button: buttonConfig } = React.useContext(ConfigProvider.ConfigContext)
  const prefixCls = getPrefixCls('pro-table', customizePrefixCls)
  const { token, hashId } = useProTableActionsStyle(prefixCls)
  const intl = useIntl()
  const moreHint = intl.getMessage('zby.pro.table.moreActions', '更多操作')
  // 先过滤权限/状态隐藏项，再计算外露数量，隐藏项不占网格槽位。
  const items = actions.filter((item): item is ProTableActionItem<RecordType> => {
    if (!item) return false
    return isActionShown(item, record, index)
  })
  const grid = layout?.maxRows !== undefined && layout.maxColumns !== undefined
  const maxRows = grid ? normalizeActionCount(layout.maxRows, 1) : 1
  const maxColumns = grid ? normalizeActionCount(layout.maxColumns, 1) : 1
  const capacity = maxRows * maxColumns
  // 数量模式只计算业务操作；网格容量包含更多入口，确有溢出时才预留最后一格。
  const visibleLimit = grid
    ? (items.length > capacity ? capacity - 1 : items.length)
    : Math.min(items.length, normalizeActionCount(maxVisibleCount))
  const resolvedMoreText = moreText === undefined
    ? intl.getMessage('zby.pro.table.more', '更多')
    : moreText
  const candidates = items.slice(0, visibleLimit)
  const hasCandidates = candidates.length > 0
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [measurement, setMeasurement] = React.useState<{ available: number; sizes: ActionMeasurement[]; more: number }>()
  const constrained = (width ?? style?.width) !== undefined
  const gap = grid ? token.marginXS : token.marginXXS
  const resolved = resolveActionLayout({
    actionCount: items.length,
    limit: visibleLimit,
    grid: grid ? { maxRows, maxColumns } : undefined,
    available: constrained && measurement?.sizes.length === candidates.length ? measurement.available : undefined,
    sizes: measurement?.sizes ?? [],
    more: measurement?.more ?? 0,
    gap,
  })
  const overflow = items.slice(resolved.visibleCount)
  const isActionLoading = useActionLoading(items)
  const activeGrid = grid && resolved.visibleCount > 0
  const gridWidths = activeGrid && !constrained && measurement?.sizes.length === candidates.length
    ? naturalGridWidths(measurement.sizes.slice(0, resolved.visibleCount), resolved.columns, overflow.length ? measurement.more : undefined)
    : undefined
  const measureRef = React.useRef<(() => void) | undefined>(undefined)

  // 无宽度约束时也保持自然列宽稳定；全部收纳且无约束时无需测量。
  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || (!constrained && !hasCandidates)) return
    let disposed = false
    let pending = false
    let observer: ResizeObserver | undefined
    let contentObserver: MutationObserver | undefined
    const targets = new Set<Element>()
    const measure = () => {
      pending = false
      // 隐藏或脱离文档时保留有效布局；仍参与布局的真实零宽度需正常收纳。
      if (!root.isConnected || root.getClientRects().length === 0) return
      // 本次会读取完整当前 DOM，消费已覆盖的变更，避免随后重复测量。
      contentObserver?.takeRecords()
      // 自定义标签也可能自行替换节点，按当前 DOM 增减观察目标。
      const nextTargets = actionMeasurementTargets(root)
      targets.forEach((target) => {
        if (nextTargets.has(target)) return
        observer?.unobserve(target)
        targets.delete(target)
      })
      nextTargets.forEach((target) => {
        if (targets.has(target)) return
        observer?.observe(target)
        targets.add(target)
      })
      const slots = Array.from(root.querySelectorAll<HTMLElement>('[data-action-slot]'))
      const more = root.querySelector<HTMLElement>('[data-more-slot]')
      const rootStyle = getComputedStyle(root)
      const next = {
        // clientWidth 已排除边框，但包含 padding；两种盒模型都需扣除实际内边距。
        available: Math.max(0, root.clientWidth - (Number.parseFloat(rootStyle.paddingLeft) || 0) -
          (Number.parseFloat(rootStyle.paddingRight) || 0)),
        sizes: slots.map(measureAction),
        more: more ? measureAction(more).natural : 0,
      }
      // 宽度不变时复用状态，避免“测量 → setState → 测量”的重复渲染。
      setMeasurement((prev) => prev?.available === next.available && prev.more === next.more &&
        prev.sizes.length === next.sizes.length && prev.sizes.every((size, i) => size.natural === next.sizes[i].natural && size.minimum === next.sizes[i].minimum && size.iconSpace === next.sizes[i].iconSpace && size.labelText === next.sizes[i].labelText) ? prev : next)
    }
    // 合并同一轮通知，不将首帧及提交后的同步测量延后一帧。
    const scheduleMeasure = () => {
      if (disposed || pending) return
      pending = true
      queueMicrotask(() => {
        if (!disposed && pending) measure()
      })
    }
    observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(scheduleMeasure)
    observer?.observe(root)
    contentObserver = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(scheduleMeasure)
    // 只监听文本和节点增删，不监听本组件计算后写回的 style，避免宽度更新反复触发测量。
    contentObserver?.observe(root, { subtree: true, childList: true, characterData: true })
    document.fonts?.addEventListener('loadingdone', scheduleMeasure)
    window.addEventListener('resize', scheduleMeasure)
    root.addEventListener('load', scheduleMeasure, true)
    root.addEventListener('error', scheduleMeasure, true)
    measureRef.current = measure
    return () => {
      disposed = true
      measureRef.current = undefined
      observer?.disconnect()
      contentObserver?.disconnect()
      document.fonts?.removeEventListener('loadingdone', scheduleMeasure)
      window.removeEventListener('resize', scheduleMeasure)
      root.removeEventListener('load', scheduleMeasure, true)
      root.removeEventListener('error', scheduleMeasure, true)
    }
  }, [constrained, hasCandidates])
  // 输入变化后同步测量；测量状态自身的提交不重复读取，内部尺寸交给观察器通知。
  React.useLayoutEffect(() => {
    measureRef.current?.()
  }, [actions, record, index, layout, maxVisibleCount, width, moreText, moreButtonProps, dropdownProps, className, style, prefixCls, token, intl, buttonConfig, isActionLoading])
  // 菜单内确认框打开期间阻止非受控 Dropdown 收起，避免点击确认前触发器被卸载。
  // ref 供事件同步读取，state 驱动 open 的渲染。
  const confirmingKeyRef = React.useRef<React.Key | undefined>(undefined)
  const [confirmingKey, setConfirmingKey] = React.useState<React.Key>()
  const [moreOpen, setMoreOpen] = React.useState(false)
  const holdingConfirm = confirmingKey !== undefined && overflow.some((item) => item.key === confirmingKey && item.popconfirm)
  React.useLayoutEffect(() => {
    if (confirmingKey === undefined || holdingConfirm) return
    confirmingKeyRef.current = undefined
    setConfirmingKey(undefined)
    setMoreOpen(false)
  }, [confirmingKey, holdingConfirm])
  const isOpenControlled = Boolean(dropdownProps && 'open' in dropdownProps)
  const info = (item: ProTableActionItem<RecordType>): ProTableActionInfo<RecordType> => ({ record, index, key: item.key })
  const executeClick = (item: ProTableActionItem<RecordType>, loading = false) => {
    if (!item.disabled && !loading) void item.onClick?.(info(item))
  }
  // 配置二次确认时只在确认后执行；专用 onConfirm 优先，否则回退到 onClick。
  // 由 Popconfirm 管理异步确认；链接只在确认成功后执行原生跳转。
  const executeConfirm = (item: ProTableActionItem<RecordType>, loading = false) => {
    if (item.disabled || loading || !item.popconfirm) return
    const result = item.popconfirm.onConfirm ? item.popconfirm.onConfirm(info(item)) : item.onClick?.(info(item))
    const href = item.href
    if (!href) return result
    return Promise.resolve(result).then(() => {
      const link = document.createElement('a')
      link.href = href
      if (item.target) link.target = item.target
      if (item.rel) link.rel = item.rel
      link.click()
    })
  }
  const wrapAction = (
    item: ProTableActionItem<RecordType>,
    trigger: React.ReactElement,
    overlay?: boolean,
    loading = false,
  ) => {
    const popconfirm = item.popconfirm
    const content = popconfirm ? (
      <Popconfirm
        {...popconfirm}
        disabled={popconfirm.disabled || loading}
        onOpenChange={(open) => {
          popconfirm.onOpenChange?.(open)
          if (!overlay) return
          if (open) {
            confirmingKeyRef.current = item.key
            setConfirmingKey(item.key)
          } else if (confirmingKeyRef.current === item.key) {
            confirmingKeyRef.current = undefined
            setConfirmingKey(undefined)
            setMoreOpen(false)
          }
        }}
        onConfirm={() => executeConfirm(item, loading)}
      >
        {trigger}
      </Popconfirm>
    ) : trigger
    return renderTooltip(content, item.tooltip)
  }
  const menuItems: MenuProps['items'] = overflow.map((item) => {
    const loading = isActionLoading(item)
    const loadingIcon = (typeof item.loading === 'object' && item.loading.icon) || buttonConfig?.loadingIcon
    const icon = item.icon && !loading ? item.icon : (item.loading && loadingIcon) || (loading ? DEFAULT_LOADING_ICON : item.icon)
    return {
      key: String(item.key),
      label: wrapAction(
        item,
        <span
          style={{ display: 'inline-flex', alignItems: 'center', gap: token.marginXS, flexDirection: (item.iconPlacement ?? item.iconPosition) === 'end' ? 'row-reverse' : undefined }}
          onClick={item.popconfirm ? (event) => event.stopPropagation() : undefined}
        >
          {icon}
          <span>{item.label}</span>
        </span>,
        true,
        loading,
      ),
      disabled: item.disabled || loading,
      danger: item.danger,
      onClick: item.popconfirm ? undefined : () => executeClick(item, loading),
    }
  })
  const moreButton = (
    <Button
      {...moreButtonProps}
      type={moreButtonProps?.type ?? 'link'}
      size={moreButtonProps?.size ?? 'small'}
      style={{
        ...EXPOSED_BUTTON_STYLE,
        ...moreButtonProps?.style,
        ...(constrained ? { maxWidth: '100%', minWidth: 0, overflow: 'hidden' } : {}),
      }}
      className={clsx(`${prefixCls}-actions-more`, moreButtonProps?.className)}
      icon={moreButtonProps?.icon !== undefined ? moreButtonProps.icon : DEFAULT_MORE_ARROW}
      iconPlacement={moreButtonProps?.iconPlacement ?? moreButtonProps?.iconPosition ?? 'end'}
      aria-label={
        moreButtonProps?.['aria-label'] ??
        (moreText === undefined ? moreHint : undefined)
      }
    >
      {resolvedMoreText !== null && resolvedMoreText !== false && (
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{resolvedMoreText}</span>
      )}
    </Button>
  )

  return (
    <div
      ref={rootRef}
      className={clsx(`${prefixCls}-actions`, hashId, className)}
      style={{ display: 'inline-block', ...style, width: width ?? style?.width, minWidth: 0 }}
    >
      <div style={{
        display: activeGrid ? 'inline-grid' : 'inline-flex',
        flexDirection: 'row',
        alignItems: 'start',
        columnGap: gap,
        rowGap: token.marginXXS,
        width: constrained ? '100%' : undefined,
        gridTemplateColumns: activeGrid ? gridWidths?.map((value) => `${value}px`).join(' ') ?? `repeat(${resolved.columns}, ${constrained ? 'minmax(0, 1fr)' : 'max-content'})` : undefined,
      }}
      >
        {candidates.map((item, position) => {
          const hidden = position >= resolved.visibleCount
          const { key, label, show: _show, tooltip: _tooltip, popconfirm, onClick: _onClick, ...buttonProps } = item
          const loading = isActionLoading(item)
          const measured = measurement?.sizes[position]
          const loadingIcon = (typeof item.loading === 'object' && item.loading.icon) || buttonConfig?.loadingIcon || DEFAULT_LOADING_ICON
          const iconEnd = (item.iconPlacement ?? item.iconPosition) === 'end'
          const icon = (
            <span
              data-action-icon=""
              data-normal-icon={Boolean(item.icon)}
              aria-hidden={!loading && !item.icon}
              style={{ display: 'inline-grid', minWidth: '1em', alignItems: 'center' }}
            >
              <span aria-hidden={loading || !item.icon} style={{ gridArea: '1 / 1', visibility: loading ? 'hidden' : undefined }}>{item.icon}</span>
              <span aria-hidden={!loading} style={{ gridArea: '1 / 1', visibility: loading ? undefined : 'hidden' }}>{loadingIcon}</span>
            </span>
          )
          const button = (
            <Button
              {...buttonProps}
              data-action-control=""
              // 槽位预算包含 padding 和 border，block 与显式宽度必须使用同一盒模型。
              style={{ ...buttonProps.style, boxSizing: 'border-box' }}
              // 两个图标共用同一槽位，避免进入 loading 时改变尺寸预算。
              loading={loading ? { icon } : false}
              icon={icon}
              classNames={(info) => {
                const names = typeof buttonProps.classNames === 'function' ? buttonProps.classNames(info) : buttonProps.classNames
                return { ...names, icon: clsx(`${prefixCls}-actions-icon`, names?.icon) }
              }}
              type={buttonProps.type ?? 'link'}
              size={buttonProps.size ?? 'small'}
              title={buttonProps.title ?? ((constrained || grid || loading) ? collectText(label) || undefined : undefined)}
              onClick={(event) => {
                if (popconfirm) event.preventDefault()
                else executeClick(item, loading)
              }}
            >
              <span
                data-action-label=""
                style={{
                  ...(!loading && !item.icon ? {
                    [iconEnd ? 'marginInlineEnd' : 'marginInlineStart']: measured ? -measured.iconSpace : `calc(-1 * (1em + ${token.marginXS}px))`,
                  } : {}),
                }}
              >
                {label}
                <span aria-hidden data-action-measure-wrap="">
                  <span data-action-font-probe="" data-text={measured?.labelText ?? collectText(label)} />
                </span>
              </span>
            </Button>
          )
          return (
            <div
              key={String(key)}
              data-action-slot=""
              aria-hidden={hidden || undefined}
              style={{
                minWidth: 0,
                flex: 'none',
                width: grid ? undefined : constrained ? resolved.widths?.[position] : measured?.natural,
                gridColumn: activeGrid && !hidden ? position % resolved.columns + 1 : undefined,
                gridRow: activeGrid && !hidden ? Math.floor(position / resolved.columns) + 1 : undefined,
                // 保留被收纳的候选项供测量和恢复，零尺寸槽位不参与布局或触发交互。
                ...(hidden ? { position: 'absolute', visibility: 'hidden', pointerEvents: 'none', width: 0, height: 0, overflow: 'hidden' } : {}),
              }}
            >{wrapAction(item, button, false, loading)}
            </div>
          )
        })}
        {(items.length > 0 && (constrained || overflow.length > 0)) && (
          <div
            data-more-slot=""
            aria-hidden={!overflow.length || undefined}
            style={{
              flex: 'none',
              minWidth: 0,
              maxWidth: constrained ? '100%' : undefined,
              overflow: constrained ? 'hidden' : undefined,
              width: constrained ? resolved.moreWidth : undefined,
              gridColumn: activeGrid ? resolved.visibleCount % resolved.columns + 1 : undefined,
              gridRow: activeGrid ? Math.floor(resolved.visibleCount / resolved.columns) + 1 : undefined,
              // 即使没有溢出，也保留一个不参与布局的入口以测量极窄兜底所需的最小宽度。
              ...(!overflow.length ? { position: 'absolute', visibility: 'hidden', pointerEvents: 'none', width: 0, height: 0, overflow: 'hidden' } : {}),
            }}
          >
            {overflow.length > 0 ? (
              <Dropdown
                {...dropdownProps}
                menu={{ items: menuItems }}
                trigger={dropdownProps?.trigger ?? ['hover']}
                open={isOpenControlled ? dropdownProps?.open : holdingConfirm || moreOpen}
                onOpenChange={(open, openInfo) => {
                  dropdownProps?.onOpenChange?.(open, openInfo)
                  if (isOpenControlled) return
                  if (!open && confirmingKeyRef.current !== undefined) return
                  setMoreOpen(open)
                }}
              >
                {moreButton}
              </Dropdown>
            ) : moreButton}
          </div>
        )}
      </div>
    </div>
  )
}

export default ProTableActions
