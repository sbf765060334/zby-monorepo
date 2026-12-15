// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ZbyIntlProvider } from '@zby/intl'
import { ConfigProvider, theme } from 'antd'
import * as React from 'react'
import { flushSync } from 'react-dom'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { zbyProIntlResources } from '../../../../locale/intl-resources'
import { ProTableActions } from '..'

const originalResizeObserver = globalThis.ResizeObserver

class TestResizeObserver implements ResizeObserver {
  static instances = new Set<TestResizeObserver>()
  private targets = new Set<Element>()
  constructor(private callback: ResizeObserverCallback) {}
  observe(target: Element) {
    this.targets.add(target)
    TestResizeObserver.instances.add(this)
  }

  unobserve(target: Element) { this.targets.delete(target) }

  disconnect() {
    this.targets.clear()
    TestResizeObserver.instances.delete(this)
  }

  // Dropdown 也会使用共享观察器，生命周期断言只统计操作栏自身。
  static get actionInstances() {
    return new Set([...this.instances].filter((observer) => [...observer.targets].some((target) => target.classList.contains('ant-pro-table-actions'))))
  }

  static notify() {
    TestResizeObserver.instances.forEach((observer) => observer.callback([], observer))
  }

  static async resizeTarget(target: Element) {
    await act(async () => {
      TestResizeObserver.instances.forEach((observer) => {
        if (observer.targets.has(target)) observer.callback([], observer)
      })
    })
  }

  static async resize() {
    await act(async () => TestResizeObserver.notify())
  }
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', TestResizeObserver)
})

afterAll(() => {
  vi.stubGlobal('ResizeObserver', originalResizeObserver)
})

beforeEach(() => {
  // jsdom 不执行布局；没有单独模拟尺寸的交互测试使用稳定的可用宽度。
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
    let current = this.parentElement
    while (current && current.style.display !== 'none' && !current.hidden) current = current.parentElement
    const rects = this.isConnected && this.style.display !== 'none' && !this.hidden && !current ? [new DOMRect(0, 0, 320, 24)] : []
    return Object.assign(rects, { item: (index: number) => rects[index] })
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    const width = Number.parseFloat(this.style.width)
    return Number.isFinite(width) ? width : 320
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const actions = [
  { key: 'view', label: '查看' },
  { key: 'edit', label: '编辑' },
]

function renderActions(ui: React.ReactElement) {
  return render(ui, {
    wrapper: ({ children }) => (
      <ZbyIntlProvider locale="zh-CN" resources={zbyProIntlResources}>
        <ConfigProvider theme={{ token: { motion: false } }}>{children}</ConfigProvider>
      </ZbyIntlProvider>
    ),
  })
}

describe('ProTableActions', () => {
  it.each(['immediate', 'delayed'])('keeps active %s loading when its delay changes', async (mode) => {
    vi.useFakeTimers()
    try {
      const onClick = vi.fn()
      const fixture = (loading: true | { delay: number }) => (
        <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading, onClick }]} />
      )
      const { rerender } = renderActions(fixture(mode === 'immediate' ? true : { delay: 100 }))
      if (mode === 'delayed') await act(async () => vi.advanceTimersByTime(100))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('true')
      rerender(fixture({ delay: 500 }))
      const item = screen.getByRole('menuitem', { name: /保存/ })
      expect(item.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item)
      expect(onClick).not.toHaveBeenCalled()
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it.each([100, 300])('keeps the shared loading deadline after %s ms when an action leaves the menu', async (elapsed) => {
    vi.useFakeTimers()
    try {
      const onClick = vi.fn()
      const fixture = (maxVisibleCount: number) => (
        <ProTableActions
          maxVisibleCount={maxVisibleCount}
          dropdownProps={{ open: true }}
          actions={[
            { key: 'save', label: '保存', loading: { delay: 300 }, onClick },
            { key: 'other', label: '其他' },
          ]}
        />
      )
      const { rerender } = renderActions(fixture(0))
      await act(async () => vi.advanceTimersByTime(elapsed))
      rerender(fixture(1))
      await act(async () => vi.advanceTimersByTime(300 - elapsed))
      const button = screen.getByRole('button', { name: /保存/ })
      expect(button.classList.contains('ant-btn-loading')).toBe(true)
      fireEvent.click(button)
      expect(onClick).not.toHaveBeenCalled()
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('preserves a pending timer update when another active action is synchronously removed', async () => {
    vi.useFakeTimers()
    try {
      const fixture = (hasFirst: boolean) => (
        <ProTableActions
          dropdownProps={{ open: true }}
          actions={[
            ...(hasFirst ? [{ key: 'first', label: '先完成', loading: { delay: 100 } }] : []),
            { key: 'second', label: '后完成', loading: { delay: 300 } },
          ]}
        />
      )
      const { rerender } = renderActions(fixture(true))
      await act(async () => vi.advanceTimersByTime(100))
      await act(async () => {
        React.startTransition(() => {
          vi.advanceTimersByTime(200)
        })
        flushSync(() => rerender(fixture(false)))
      })
      expect(screen.getByRole('menuitem', { name: /后完成/ }).getAttribute('aria-disabled')).toBe('true')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('restarts a pending delay when its value changes', async () => {
    vi.useFakeTimers()
    try {
      const fixture = (delay: number) => (
        <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading: { delay } }]} />
      )
      const { rerender } = renderActions(fixture(300))
      await act(async () => vi.advanceTimersByTime(100))
      rerender(fixture(500))
      await act(async () => vi.advanceTimersByTime(200))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('false')
      await act(async () => vi.advanceTimersByTime(300))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('true')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it.each(['change', 'restart'])('discards a queued activation when an urgent %s update restarts its delay', async (mode) => {
    vi.useFakeTimers()
    try {
      const fixture = (delay: number | false) => (
        <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading: delay === false ? false : { delay } }]} />
      )
      const { rerender } = renderActions(fixture(100))
      await act(async () => {
        React.startTransition(() => {
          vi.advanceTimersByTime(100)
        })
        if (mode === 'restart') flushSync(() => rerender(fixture(false)))
        flushSync(() => rerender(fixture(500)))
      })
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('false')
      await act(async () => vi.advanceTimersByTime(500))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('true')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('uses the same delayed custom icon in the button and menu', async () => {
    vi.useFakeTimers()
    try {
      renderActions(
        <ProTableActions
          maxVisibleCount={1}
          dropdownProps={{ open: true }}
          actions={['保存', '导出'].map((label) => ({
            key: label,
            label,
            icon: <span data-testid="ordinary-icon">+</span>,
            loading: { delay: 300, icon: <span data-testid="shared-loading-icon">等待</span> },
          }))}
        />,
      )
      const visibleIcons = (id: string) => screen.queryAllByTestId(id).filter((node) => !node.closest('[aria-hidden="true"]'))
      expect(visibleIcons('ordinary-icon')).toHaveLength(2)
      expect(visibleIcons('shared-loading-icon')).toHaveLength(0)
      await act(async () => vi.advanceTimersByTime(300))
      expect(visibleIcons('ordinary-icon')).toHaveLength(0)
      expect(visibleIcons('shared-loading-icon')).toHaveLength(2)
      expect(screen.getByRole('button', { name: /保存/ }).classList.contains('ant-btn-loading')).toBe(true)
      expect(screen.getByRole('menuitem', { name: /导出/ }).getAttribute('aria-disabled')).toBe('true')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it.each([true, { delay: 0 }])('blocks an overflow action while loading is %j and restores the latest callback', async (loading) => {
    const oldClick = vi.fn()
    const nextClick = vi.fn()
    const { rerender } = renderActions(
      <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading, onClick: oldClick }]} />,
    )
    const item = screen.getByRole('menuitem', { name: /保存/ })
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.querySelector('.anticon-loading')).toBeTruthy()
    fireEvent.click(item)
    fireEvent.keyDown(item, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 })
    expect(oldClick).not.toHaveBeenCalled()

    const record = { id: 'latest' }
    rerender(<ProTableActions record={record} index={4} dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading: false, onClick: nextClick }]} />)
    const ready = screen.getByRole('menuitem', { name: /保存/ })
    expect(ready.getAttribute('aria-disabled')).toBe('false')
    expect(ready.querySelector('.anticon-loading')).toBeNull()
    fireEvent.click(ready)
    expect(oldClick).not.toHaveBeenCalled()
    expect(nextClick).toHaveBeenCalledWith({ record, index: 4, key: 'save' })
  })

  it('keeps an overflow confirmation closed while its action is loading', () => {
    const onConfirm = vi.fn()
    renderActions(
      <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'delete', label: '删除', loading: true, popconfirm: { title: '确定删除吗？', onConfirm } }]} />,
    )
    fireEvent.click(screen.getByText('删除'))
    expect(screen.queryByText('确定删除吗？')).toBeNull()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('preserves loading delay across rerenders and cancels it when loading ends', async () => {
    vi.useFakeTimers()
    try {
      const onClick = vi.fn()
      const renderAction = (loading: false | { delay: number }) => (
        <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading, onClick }]} />
      )
      const { rerender, unmount } = renderActions(renderAction({ delay: 300 }))
      const item = () => screen.getByRole('menuitem', { name: /保存/ })
      expect(item().querySelector('.anticon-loading')).toBeNull()
      fireEvent.click(item())
      expect(onClick).toHaveBeenCalledTimes(1)
      await act(async () => vi.advanceTimersByTime(100))
      rerender(renderAction({ delay: 300 }))
      await act(async () => vi.advanceTimersByTime(200))
      expect(item().querySelector('.anticon-loading')).toBeTruthy()
      expect(item().getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item())
      expect(onClick).toHaveBeenCalledTimes(1)

      rerender(renderAction(false))
      expect(item().querySelector('.anticon-loading')).toBeNull()
      rerender(renderAction({ delay: 300 }))
      await act(async () => vi.advanceTimersByTime(100))
      rerender(renderAction(false))
      await act(async () => vi.advanceTimersByTime(300))
      expect(item().querySelector('.anticon-loading')).toBeNull()
      expect(item().getAttribute('aria-disabled')).toBe('false')
      unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps separate loading delays and cancels a pending timer when its action is removed', async () => {
    vi.useFakeTimers()
    try {
      const startTimer = vi.spyOn(globalThis, 'setTimeout')
      const stopTimer = vi.spyOn(globalThis, 'clearTimeout')
      const { rerender } = renderActions(
        <ProTableActions
          dropdownProps={{ open: true }}
          actions={[
            { key: 'fast', label: '快速', loading: { delay: 100 } },
            { key: 'slow', label: '慢速', loading: { delay: 300 } },
          ]}
        />,
      )
      const timerIndex = startTimer.mock.calls.findIndex(([, delay]) => delay === 300)
      const pendingTimer = startTimer.mock.results[timerIndex].value
      await act(async () => vi.advanceTimersByTime(100))
      expect(screen.getByRole('menuitem', { name: /快速/ }).getAttribute('aria-disabled')).toBe('true')
      expect(screen.getByRole('menuitem', { name: /慢速/ }).getAttribute('aria-disabled')).toBe('false')
      rerender(<ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'fast', label: '快速', loading: { delay: 100 } }]} />)
      expect(stopTimer).toHaveBeenCalledWith(pendingTimer)
      await act(async () => vi.advanceTimersByTime(300))
      expect(screen.queryByRole('menuitem', { name: /慢速/ })).toBeNull()
    } finally {
      cleanup()
      vi.restoreAllMocks()
      vi.useRealTimers()
    }
  })

  it('retains the loading deadline when an exposed action moves into the menu', async () => {
    vi.useFakeTimers()
    try {
      const fixture = (maxVisibleCount: number) => (
        <ProTableActions
          maxVisibleCount={maxVisibleCount}
          dropdownProps={{ open: true }}
          actions={[
            { key: 'save', label: '保存', loading: { delay: 300 } },
            { key: 'other', label: '其他' },
          ]}
        />
      )
      const { rerender } = renderActions(fixture(1))
      await act(async () => vi.advanceTimersByTime(100))
      rerender(fixture(0))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('false')
      await act(async () => vi.advanceTimersByTime(200))
      expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('true')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it.each(['start', 'end'] as const)('uses the action loading icon at %s and restores the normal icon', (iconPlacement) => {
    const renderAction = (loading: boolean | { icon: React.ReactNode }) => (
      <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', iconPlacement, icon: <span data-testid="action-icon">+</span>, loading }]} />
    )
    const { rerender } = renderActions(renderAction({ icon: <span data-testid="loading-icon">等待</span> }))
    expect(screen.queryByTestId('action-icon')).toBeNull()
    const icon = screen.getByTestId('loading-icon')
    expect(icon.parentElement?.style.flexDirection).toBe(iconPlacement === 'end' ? 'row-reverse' : '')
    rerender(renderAction(false))
    expect(screen.queryByTestId('loading-icon')).toBeNull()
    expect(screen.getByTestId('action-icon')).toBeTruthy()
  })

  it('uses the configured loading icon and keeps disabled actions disabled after loading', () => {
    const fixture = (loading: boolean) => (
      <ConfigProvider button={{ loadingIcon: <span data-testid="configured-loading">等待</span> }}>
        <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'save', label: '保存', loading, disabled: true }]} />
      </ConfigProvider>
    )
    const { rerender } = renderActions(fixture(true))
    expect(screen.getByTestId('configured-loading')).toBeTruthy()
    rerender(fixture(false))
    expect(screen.queryByTestId('configured-loading')).toBeNull()
    expect(screen.getByRole('menuitem', { name: /保存/ }).getAttribute('aria-disabled')).toBe('true')
  })

  it('blocks confirmation if an already-open overflow action starts loading', async () => {
    const onConfirm = vi.fn()
    const fixture = (loading: boolean) => (
      <ProTableActions dropdownProps={{ open: true }} actions={[{ key: 'delete', label: '删除', loading, popconfirm: { title: '确定删除吗？', onConfirm } }]} />
    )
    const { rerender } = renderActions(fixture(false))
    fireEvent.click(screen.getByText('删除'))
    const confirm = await screen.findByRole('button', { name: /OK|确\s*定/ })
    rerender(fixture(true))
    fireEvent.click(confirm)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('reuses measurement observers across commits and updates their button targets', async () => {
    const disconnect = vi.spyOn(TestResizeObserver.prototype, 'disconnect')
    const observe = vi.spyOn(TestResizeObserver.prototype, 'observe')
    const unobserve = vi.spyOn(TestResizeObserver.prototype, 'unobserve')
    const { container, rerender, unmount } = renderActions(
      <ProTableActions width={320} maxVisibleCount={2} actions={actions} />,
    )
    await act(async () => {})
    const observer = [...TestResizeObserver.actionInstances][0]
    const previousButtons = Array.from(container.querySelectorAll('[data-action-slot] button'))
    disconnect.mockClear()
    observe.mockClear()
    rerender(<ProTableActions width={320} maxVisibleCount={2} actions={[{ key: 'new', label: '新操作' }]} />)
    await act(async () => {})

    expect([...TestResizeObserver.actionInstances]).toEqual([observer])
    expect(disconnect).not.toHaveBeenCalled()
    for (const button of previousButtons) expect(unobserve).toHaveBeenCalledWith(button)
    expect(observe).toHaveBeenCalledWith(container.querySelector('[data-action-slot] button'))
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(TestResizeObserver.actionInstances.size).toBe(0)
  })

  it('preserves measured layout while an ancestor is hidden and resumes observation on restore', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(40)
    const { container } = renderActions(<ProTableActions width={320} maxVisibleCount={1} actions={actions} />)
    await act(async () => {})
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const observer = [...TestResizeObserver.actionInstances][0]
    const readWidth = vi.spyOn(root, 'clientWidth', 'get').mockImplementation(() => container.style.display === 'none' ? 0 : 320)
    const readButtons = vi.spyOn(root, 'querySelectorAll')
    const previousLayout = root.innerHTML
    readWidth.mockClear()
    readButtons.mockClear()

    container.style.display = 'none'
    await TestResizeObserver.resize()
    expect(readWidth).not.toHaveBeenCalled()
    expect(readButtons).not.toHaveBeenCalled()
    expect(root.innerHTML).toBe(previousLayout)
    expect([...TestResizeObserver.actionInstances]).toEqual([observer])

    container.style.display = ''
    await TestResizeObserver.resize()
    expect(readWidth).toHaveBeenCalledTimes(1)
    expect(root.innerHTML).toBe(previousLayout)
  })

  it('measures an initially hidden action bar when it first participates in layout', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100)
    const { container } = renderActions(<div style={{ display: 'none' }}><ProTableActions width={20} maxVisibleCount={1} actions={actions} /></div>)
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    await TestResizeObserver.resize()
    expect(readWidth).not.toHaveBeenCalled()
    expect(root.querySelector('[data-action-slot]')?.getAttribute('aria-hidden')).toBeNull()

    const host = container.firstElementChild as HTMLElement
    host.style.display = ''
    await TestResizeObserver.resize()
    expect(readWidth).toHaveBeenCalled()
    expect(root.querySelector('[data-action-slot]')?.getAttribute('aria-hidden')).toBe('true')
    expect((root.querySelector('[data-more-slot]') as HTMLElement).style.width).toBe('20px')
  })

  it('still collapses a laid-out zero-width column and restores it when widened', async () => {
    const { container } = renderActions(<ProTableActions width={320} maxVisibleCount={1} actions={actions} />)
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(0)
    expect(root.getClientRects()).toHaveLength(1)
    await TestResizeObserver.resize()
    expect(root.querySelector('[data-action-slot]')?.getAttribute('aria-hidden')).toBe('true')
    expect((root.querySelector('[data-more-slot]') as HTMLElement).style.width).toBe('0px')

    readWidth.mockReturnValue(320)
    await TestResizeObserver.resize()
    expect(root.querySelector('[data-action-slot]')?.getAttribute('aria-hidden')).toBeNull()
  })

  it('skips detached nodes without losing the next measurement after reattachment', async () => {
    const { container } = renderActions(<ProTableActions width={320} maxVisibleCount={1} actions={actions} />)
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    readWidth.mockClear()
    container.remove()
    await TestResizeObserver.resize()
    expect(readWidth).not.toHaveBeenCalled()
    document.body.appendChild(container)
    await TestResizeObserver.resize()
    expect(readWidth).toHaveBeenCalled()
  })

  it('uses changed same-id records, labels, loading and callbacks after a hidden update', async () => {
    const oldClick = vi.fn()
    const nextClick = vi.fn()
    const record = { id: 'same', name: '更新' }
    const { container, rerender } = renderActions(<ProTableActions width={320} maxVisibleCount={1} record={{ id: 'same', name: '原记录' }} actions={[{ key: 'view', label: '查看', onClick: oldClick }]} />)
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    readWidth.mockClear()
    container.style.display = 'none'
    const updated = (loading: boolean) => <ProTableActions width={80} maxVisibleCount={1} record={record} index={3} actions={[{ key: 'view', label: '更新操作', loading, onClick: nextClick }]} />
    rerender(updated(true))
    await TestResizeObserver.resize()
    expect(readWidth).not.toHaveBeenCalled()
    expect(root.querySelector('button')?.classList.contains('ant-btn-loading')).toBe(true)
    rerender(updated(false))
    container.style.display = ''
    await TestResizeObserver.resize()
    fireEvent.click(screen.getByRole('button', { name: '更新操作' }))
    expect(oldClick).not.toHaveBeenCalled()
    expect(nextClick).toHaveBeenCalledWith({ record, index: 3, key: 'view' })
  })

  it('coalesces repeated resize notifications before reading dimensions', async () => {
    const { container } = renderActions(<ProTableActions width={320} maxVisibleCount={1} actions={actions} />)
    await act(async () => {})
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    readWidth.mockClear()

    await act(async () => {
      TestResizeObserver.notify()
      TestResizeObserver.notify()
      TestResizeObserver.notify()
    })

    expect(readWidth).toHaveBeenCalledTimes(1)
  })

  it.each(['text', 'element'])('does not remeasure a parent %s update already covered during commit', async (kind) => {
    const { container, rerender } = renderActions(
      <ProTableActions width={320} maxVisibleCount={1} actions={[{ key: 'view', label: '1111' }]} />,
    )
    await act(async () => {})
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    readWidth.mockClear()

    rerender(
      <ProTableActions width={320} maxVisibleCount={1} actions={[{ key: 'view', label: kind === 'text' ? '2222' : <strong>2222</strong> }]} />,
    )
    expect(readWidth).toHaveBeenCalledTimes(1)
    await act(async () => {})
    expect(readWidth).toHaveBeenCalledTimes(1)
  })

  it('cleans up queued measurements when constraints change and preserves natural-width observation', async () => {
    const { container, rerender, unmount } = renderActions(
      <ProTableActions width={320} maxVisibleCount={1} actions={actions} />,
    )
    await act(async () => {})
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    readWidth.mockClear()
    await act(async () => {
      TestResizeObserver.notify()
      flushSync(() => rerender(<ProTableActions maxVisibleCount={1} actions={actions} />))
    })
    expect(readWidth).toHaveBeenCalledTimes(1)
    expect(TestResizeObserver.actionInstances.size).toBe(1)

    rerender(<ProTableActions width={320} maxVisibleCount={1} actions={actions} />)
    await act(async () => {})
    expect(TestResizeObserver.actionInstances.size).toBe(1)
    readWidth.mockClear()
    await act(async () => {
      TestResizeObserver.notify()
      unmount()
    })
    expect(readWidth).not.toHaveBeenCalled()
    expect(TestResizeObserver.actionInstances.size).toBe(0)
  })

  it('keeps one active observer after StrictMode effect replay', async () => {
    const { unmount } = renderActions(
      <React.StrictMode>
        <ProTableActions width={320} maxVisibleCount={1} actions={actions} />
      </React.StrictMode>,
    )
    await act(async () => {})
    expect(TestResizeObserver.actionInstances.size).toBe(1)
    unmount()
    expect(TestResizeObserver.actionInstances.size).toBe(0)
  })

  it('reuses the font listener and coalesces content, resize and font notifications', async () => {
    const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts')
    const fonts = new EventTarget()
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts })
    const addListener = vi.spyOn(fonts, 'addEventListener')
    const removeListener = vi.spyOn(fonts, 'removeEventListener')
    try {
      const { container, rerender, unmount } = renderActions(
        <ProTableActions width={320} maxVisibleCount={1} actions={actions} />,
      )
      await act(async () => {})
      rerender(<ProTableActions width={320} maxVisibleCount={1} actions={[...actions]} />)
      await act(async () => {})
      expect(addListener).toHaveBeenCalledTimes(1)
      expect(removeListener).not.toHaveBeenCalled()
      const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
      const readWidth = vi.spyOn(root, 'clientWidth', 'get')
      readWidth.mockClear()
      await act(async () => {
        root.appendChild(document.createComment('触发节点变更通知'))
        TestResizeObserver.notify()
        fonts.dispatchEvent(new Event('loadingdone'))
        fonts.dispatchEvent(new Event('loadingdone'))
      })
      expect(readWidth).toHaveBeenCalledTimes(1)
      unmount()
      expect(removeListener).toHaveBeenCalledWith('loadingdone', addListener.mock.calls[0][1])
    } finally {
      cleanup()
      if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts)
      else Reflect.deleteProperty(document, 'fonts')
    }
  })

  it('updates same-id records, visibility, loading and callbacks without replacing observation', async () => {
    const oldClick = vi.fn()
    const nextClick = vi.fn()
    const makeActions = (loading: boolean, onClick: typeof oldClick) => [
      { key: 'view', label: '查看', loading, onClick },
      { key: 'edit', label: '编辑', show: ({ record }: { record?: { editable: boolean } }) => record?.editable === true },
    ]
    const { rerender } = renderActions(
      <ProTableActions width={320} maxVisibleCount={2} record={{ id: 'same', editable: true }} index={0} actions={makeActions(false, oldClick)} />,
    )
    await act(async () => {})
    const observer = [...TestResizeObserver.actionInstances][0]
    const record = { id: 'same', editable: false }
    rerender(<ProTableActions width={320} maxVisibleCount={2} record={record} index={3} actions={makeActions(true, nextClick)} />)
    expect(screen.queryByRole('button', { name: '编辑' })).toBeNull()
    expect(screen.getByRole('button', { name: /查看/ }).classList.contains('ant-btn-loading')).toBe(true)
    rerender(<ProTableActions width={320} maxVisibleCount={2} record={record} index={3} actions={makeActions(false, nextClick)} />)
    fireEvent.click(screen.getByRole('button', { name: '查看' }))
    expect(oldClick).not.toHaveBeenCalled()
    expect(nextClick).toHaveBeenCalledWith({ record, index: 3, key: 'view' })
    await act(async () => {})
    expect([...TestResizeObserver.actionInstances]).toEqual([observer])
  })

  it.each([false, true])('remeasures locale and theme switches without replacing observation, hidden=%s', async (hidden) => {
    const locales = [
      ['zh-CN', '更多操作'],
      ['en-US', 'More actions'],
      ['vi-VN', 'Thao tác khác'],
      ['my-MM', 'နောက်ထပ်လုပ်ဆောင်ချက်'],
    ] as const
    function Fixture({ locale, dark }: { locale: string; dark: boolean }) {
      return (
        <ZbyIntlProvider locale={locale} resources={zbyProIntlResources}>
          <ConfigProvider theme={{ algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
            <ProTableActions width={320} layout={{ maxRows: 2, maxColumns: 2 }} actions={actions} />
          </ConfigProvider>
        </ZbyIntlProvider>
      )
    }
    const { container, rerender } = render(<Fixture locale="zh-CN" dark={false} />)
    await act(async () => {})
    const observer = [...TestResizeObserver.actionInstances][0]
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    const readWidth = vi.spyOn(root, 'clientWidth', 'get')
    for (const [locale, label] of locales) {
      for (const dark of [true, false]) {
        if (hidden) container.style.display = 'none'
        readWidth.mockClear()
        rerender(<Fixture locale={locale} dark={dark} />)
        await act(async () => {})
        if (hidden) {
          expect(readWidth).not.toHaveBeenCalled()
          container.style.display = ''
          await TestResizeObserver.resize()
        }
        expect(container.querySelector('[data-more-slot] button')?.getAttribute('aria-label')).toBe(label)
        expect(readWidth).toHaveBeenCalled()
        expect([...TestResizeObserver.actionInstances]).toEqual([observer])
      }
    }
  })

  it('reuses observation while opening and closing the overflow menu', async () => {
    const disconnect = vi.spyOn(TestResizeObserver.prototype, 'disconnect')
    renderActions(<ProTableActions width={320} maxVisibleCount={1} actions={actions} dropdownProps={{ trigger: ['click'] }} />)
    await act(async () => {})
    const observer = [...TestResizeObserver.actionInstances][0]
    fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    expect(await screen.findByText('编辑')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    await act(async () => {})
    expect(TestResizeObserver.actionInstances.has(observer)).toBe(true)
    expect(disconnect.mock.contexts).not.toContain(observer)
  })

  it.each([
    { fontSize: 14, layout: undefined },
    { fontSize: 16, layout: undefined },
    { fontSize: 14, layout: { maxRows: 3, maxColumns: 2 } },
    { fontSize: 16, layout: { maxRows: 3, maxColumns: 2 } },
  ])('collapses below the shared 4em column minimum and recovers for %j', async ({ fontSize, layout }) => {
    const minimum = fontSize * 4
    // 网格两列各保留 4em；数量模式给更多预留 20px 及 4px 间距。
    const threshold = layout ? minimum * 2 + 8 : minimum + 20 + 4
    let available = threshold
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.textContent === '入口' ? 20 : 100
    })
    const { container } = renderActions(
      <ProTableActions
        width="100%"
        maxVisibleCount={1}
        layout={layout}
        actions={Array.from({ length: 6 }, (_, key) => ({ key, label: `较长操作${key}`, style: { fontSize, borderWidth: 0 } }))}
        moreText="入口"
        moreButtonProps={{ icon: null, style: { borderWidth: 0 } }}
      />,
    )
    const exposed = () => container.querySelectorAll('[data-action-slot]:not([aria-hidden])').length
    expect(exposed()).toBe(layout ? 6 : 1)
    available--
    await TestResizeObserver.resize()
    expect(exposed()).toBe(layout ? 2 : 0)
    if (layout) expect((container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('repeat(1, minmax(0, 1fr))')
    available = threshold
    await TestResizeObserver.resize()
    expect(exposed()).toBe(layout ? 6 : 1)
  })

  it.each([
    { fontSize: 14, layout: undefined },
    { fontSize: 16, layout: undefined },
    { fontSize: 14, layout: { maxRows: 1, maxColumns: 2 } },
    { fontSize: 16, layout: { maxRows: 1, maxColumns: 2 } },
  ])('keeps both minimum-width columns when loading appears and disappears for %j', async ({ fontSize, layout }) => {
    const available = fontSize * 8 + (layout ? 8 : 4)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100)
    const fixture = (loading?: boolean) => (
      <ProTableActions
        width="100%"
        maxVisibleCount={2}
        layout={layout}
        actions={['保存较长文案', '查看较长文案'].map((label, key) => ({ key, label, loading, style: { fontSize, borderWidth: 0, columnGap: 8 } }))}
      />
    )
    const { container, rerender } = renderActions(fixture())
    const slots = () => Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]:not([aria-hidden])'))
    const initialWidths = slots().map((slot) => slot.style.width)
    const initialColumns = (container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns
    expect(slots()).toHaveLength(2)
    for (const loading of [true, false, true, false]) {
      rerender(fixture(loading))
      await TestResizeObserver.resize()
      expect(slots()).toHaveLength(2)
      expect(slots().map((slot) => slot.style.width)).toEqual(initialWidths)
      expect((container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe(initialColumns)
      expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
      for (const slot of slots()) {
        const button = slot.querySelector('button')!
        expect(button.classList.contains('ant-btn-loading')).toBe(loading)
        expect(getComputedStyle(button.querySelector<HTMLElement>('.ant-btn-icon')!).flexShrink).toBe('0')
        expect(slot.querySelector<HTMLElement>('[data-action-label]')!.style.marginInlineStart).toBe(loading ? '' : `${-fontSize - 8}px`)
      }
    }
  })

  it.each([undefined, { maxRows: 1, maxColumns: 2 }])('keeps unconstrained natural widths stable across loading in %j', async (layout) => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100)
    const fixture = (loading: boolean) => (
      <ProTableActions maxVisibleCount={2} layout={layout} actions={actions.map((item) => ({ ...item, loading }))} />
    )
    const { container, rerender } = renderActions(fixture(false))
    const widths = () => layout
      ? (container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns.split(' ')
      : Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]')).map((slot) => slot.style.width)
    const initial = widths()
    expect(initial).toEqual(['100px', '100px'])
    rerender(fixture(true))
    await TestResizeObserver.resize()
    expect(widths()).toEqual(initial)
    rerender(fixture(false))
    await TestResizeObserver.resize()
    expect(widths()).toEqual(initial)
  })

  it('budgets a large custom loading icon before a delayed action starts loading', async () => {
    vi.useFakeTimers()
    try {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100)
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        return new DOMRect(0, 0, this.hasAttribute('data-action-icon') ? 60 : 0, 14)
      })
      const { container } = renderActions(
        <ProTableActions
          width={200}
          layout={{ maxRows: 1, maxColumns: 2 }}
          actions={actions.map((item) => ({ ...item, style: { borderWidth: 0 }, loading: { delay: 100, icon: <span style={{ width: 60 }}>等待</span> } }))}
        />,
      )
      const exposed = () => container.querySelectorAll('[data-action-slot]:not([aria-hidden])')
      expect(exposed()).toHaveLength(2)
      expect(container.querySelector('.ant-btn-loading')).toBeNull()
      await act(async () => vi.advanceTimersByTime(100))
      expect(exposed()).toHaveLength(2)
      expect(container.querySelectorAll('.ant-btn-loading')).toHaveLength(2)
      expect((container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))')
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('refreshes hidden image dimensions through its load event before loading starts', async () => {
    let iconWidth = 14
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(208)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(140)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, 0, this.hasAttribute('data-action-icon') ? iconWidth : 0, 14)
    })
    const fixture = (loading: boolean) => (
      <ConfigProvider button={{ loadingIcon: <img src="loading.svg" alt="" /> }}>
        <ProTableActions width={208} layout={{ maxRows: 1, maxColumns: 2 }} actions={actions.map((item) => ({ ...item, loading, style: { columnGap: 8 } }))} />
      </ConfigProvider>
    )
    const { container, rerender } = renderActions(fixture(false))
    const labels = () => Array.from(container.querySelectorAll<HTMLElement>('[data-action-label]'))
    expect(labels().map((label) => label.style.marginInlineStart)).toEqual(['-22px', '-22px'])
    iconWidth = 60
    fireEvent.load(container.querySelector('img')!)
    await act(async () => {})
    expect(labels().map((label) => label.style.marginInlineStart)).toEqual(['-68px', '-68px'])
    rerender(fixture(true))
    expect(container.querySelectorAll('[data-action-slot]:not([aria-hidden])')).toHaveLength(2)
  })

  it('remeasures a CSS font change when only the intrinsic text probe resizes', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('data-action-label') ? Number.parseFloat(getComputedStyle(this).fontSize) * 6 : 0
    })
    const { container } = renderActions(<ProTableActions maxVisibleCount={2} actions={actions.map((item) => ({ ...item, style: { fontSize: 14, borderWidth: 0 } }))} />)
    const slots = () => Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]'))
    expect(slots().map((slot) => slot.style.width)).toEqual(['84px', '84px'])
    container.querySelectorAll<HTMLElement>('[data-action-label]').forEach((label) => {
      label.style.fontSize = '20px'
    })
    await TestResizeObserver.resizeTarget(container.querySelector('[data-action-font-probe]')!)
    expect(slots().map((slot) => slot.style.width)).toEqual(['120px', '120px'])
  })

  it('prioritizes layout over maxVisibleCount and filters hidden actions before counting', () => {
    const { container } = renderActions(
      <ProTableActions
        layout={{ maxRows: 2, maxColumns: 1 }}
        maxVisibleCount={0}
        actions={[{ key: 'hidden', label: '隐藏', show: false }, ...actions, { key: 'third', label: '第三项' }]}
      />,
    )
    expect(screen.getByRole('button', { name: '查看' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '编辑' })).toBeNull()
    expect(screen.getByRole('button', { name: '更多操作' })).toBeTruthy()
    expect((container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('56px')
  })

  it.each([undefined, { maxRows: 2, maxColumns: 3 }])('shrinks, collapses and recovers the ordered prefix for %j', async (layout) => {
    let available = 480
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.textContent === '更多入口' ? 36 : 100
    })
    const { container } = renderActions(
      <ProTableActions
        width="100%"
        maxVisibleCount={5}
        layout={layout}
        actions={Array.from({ length: 7 }, (_, key) => ({ key, label: `操作${key}`, style: { fontSize: 20, borderWidth: 0 } }))}
        moreText="更多入口"
        moreButtonProps={{ icon: null, style: { borderWidth: 0 } }}
      />,
    )
    const exposed = () => screen.getAllByRole('button').filter((button) => button.textContent !== '更多入口')
    expect(exposed()).toHaveLength(5)
    available = 180
    await TestResizeObserver.resize()
    expect(exposed()).toHaveLength(layout ? 3 : 1)
    expect(exposed()[0].textContent).toBe('操作0')
    available = 120
    await TestResizeObserver.resize()
    expect(exposed()).toHaveLength(1)
    available = 30
    await TestResizeObserver.resize()
    expect(exposed()).toHaveLength(0)
    const more = screen.getByRole('button', { name: '更多入口' })
    expect((more.parentElement as HTMLElement).style.width).toBe('30px')
    expect(more.style.maxWidth).toBe('100%')
    expect(more.style.overflow).toBe('hidden')
    available = 480
    await TestResizeObserver.resize()
    expect(exposed()).toHaveLength(5)
    if (layout) expect((container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))')
  })

  it('bounds an oversized custom more node and retains its title and accessibility label', () => {
    const { container } = renderActions(
      <ProTableActions
        width={10}
        actions={actions}
        moreText={<span style={{ width: 500, display: 'inline-block' }}>很长的自定义入口</span>}
        moreButtonProps={{ icon: null, title: '完整说明', 'aria-label': '展开全部操作', style: { minWidth: 500, maxWidth: 500 } }}
      />,
    )
    const more = screen.getByRole('button', { name: '展开全部操作' })
    expect(more.title).toBe('完整说明')
    expect(more.style.minWidth).toBe('0px')
    expect(more.style.maxWidth).toBe('100%')
    expect((container.querySelector('[data-more-slot]') as HTMLElement).style.maxWidth).toBe('100%')
  })

  it.each([
    { maxRows: 2, maxColumns: 2 },
    { maxRows: 3, maxColumns: 1 },
  ] as const)('keeps actions and popconfirm on the content-sized button inside %j slots', async (layout) => {
    const onClick = vi.fn()
    const onConfirm = vi.fn()
    const longLabel = '这是一段必须在列宽内省略的长操作文案'
    const { container } = renderActions(
      <ProTableActions
        width={320}
        layout={layout}
        actions={[
          { key: 'view', label: '查看', onClick, tooltip: '查看说明' },
          { key: 'long', label: longLabel },
          { key: 'delete', label: '删除', popconfirm: { title: '确定删除吗？', onConfirm } },
        ]}
      />,
    )
    const slots = container.querySelectorAll<HTMLElement>('[data-action-slot]')
    const view = screen.getByRole('button', { name: '查看' })
    expect(view.style.width).toBe('')
    expect(getComputedStyle(view).maxWidth).toBe('100%')
    fireEvent.click(slots[0])
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(view)
    expect(onClick).toHaveBeenCalledTimes(1)
    fireEvent.click(slots[2])
    expect(screen.queryByText('确定删除吗？')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(await screen.findByRole('button', { name: /OK|确\s*定/ }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    const longButton = screen.getByRole('button', { name: longLabel })
    expect(longButton.title).toBe(longLabel)
    expect(getComputedStyle(longButton.querySelector<HTMLElement>('[data-action-label]')!).textOverflow).toBe('ellipsis')
  })

  it('preserves an explicitly expanded button in grid mode', () => {
    renderActions(
      <ProTableActions
        width={320}
        layout={{ maxRows: 1, maxColumns: 2 }}
        actions={[
          { key: 'width', label: '指定宽度', style: { width: 80 } },
          { key: 'block', label: '整列按钮', block: true },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: '指定宽度' }).style.width).toBe('80px')
    expect(getComputedStyle(screen.getByRole('button', { name: '整列按钮' })).width).toBe('100%')
  })

  it.each([undefined, 0])('uses text and an arrow with maxVisibleCount %s', (maxVisibleCount) => {
    const { container } = renderActions(<ProTableActions actions={actions} maxVisibleCount={maxVisibleCount} />)
    expect(container.querySelector('.anticon-ellipsis')).toBeNull()
    expect(container.querySelector('.anticon-down')).toBeTruthy()
    expect(screen.getByText('更多')).toBeTruthy()
  })

  it.each([undefined, { maxRows: 1, maxColumns: 1 }])('uses text and a trailing arrow for %j even after collapsing', (layout) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 0)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => 20)
    const { container } = renderActions(<ProTableActions actions={actions} layout={layout} maxVisibleCount={1} width={0} />)
    const more = screen.getByRole('button', { name: '更多操作' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(more.textContent).toBe('更多')
    expect(more.querySelector('.anticon-down')).toBeTruthy()
    expect(more.classList.contains('ant-btn-icon-end')).toBe(true)
    expect(container.querySelector('.anticon-ellipsis')).toBeNull()
  })

  it('allows replacing the text, icon and icon placement in an exposed layout', () => {
    const { container, rerender } = renderActions(
      <ProTableActions
        actions={actions}
        maxVisibleCount={1}
        moreText={<span>其他操作</span>}
        moreButtonProps={{ icon: <span data-testid="custom-more-icon">+</span>, iconPlacement: 'start' }}
      />,
    )
    expect(screen.getByText('其他操作')).toBeTruthy()
    expect(screen.getByTestId('custom-more-icon')).toBeTruthy()
    expect(container.querySelector('.anticon-down')).toBeNull()
    expect(container.querySelector('.ant-pro-table-actions-more')?.classList.contains('ant-btn-icon-end')).toBe(false)
    rerender(<ProTableActions actions={actions} maxVisibleCount={1} moreText="其他操作" moreButtonProps={{ icon: null }} />)
    expect(screen.getByRole('button', { name: '其他操作' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '其他操作' }).querySelector('.ant-btn-icon')).toBeNull()
  })

  it.each([
    ['border-box', 160],
    ['content-box', 136],
  ] as const)('subtracts actual root padding with %s sizing', (boxSizing, width) => {
    // clientWidth 不含边框，但包含 padding；两种盒模型下内容区均为 136px。
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 156)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-btn-icon') ? 16 : 100
    })
    const { container } = renderActions(
      <ProTableActions
        width={width}
        style={{ boxSizing, paddingLeft: 8, paddingRight: 12, border: '2px solid transparent' }}
        maxVisibleCount={2}
        moreText={null}
        moreButtonProps={{ style: { borderWidth: 0 } }}
        actions={['A', 'B', 'C'].map((label) => ({ key: label, label, style: { borderWidth: 0 } }))}
      />,
    )
    const widths = Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]')).map((slot) => slot.style.width)
    expect(widths).toEqual(['56px', '56px']) // 136 - 16 更多入口 - 8 间距 = 112。
  })

  it('uses the content box for grid collapse and recovers after padding is removed', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 140)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.textContent === '自定义更多' ? 60 : 20
    })
    const items = ['A', 'B', 'C'].map((label) => ({ key: label, label }))
    const { rerender } = renderActions(
      <ProTableActions
        width={140}
        style={{ padding: 10, boxSizing: 'border-box' }}
        layout={{ maxRows: 1, maxColumns: 2 }}
        moreText="自定义更多"
        moreButtonProps={{ icon: null, style: { borderWidth: 0 } }}
        actions={items}
      />,
    )
    expect(screen.getAllByRole('button')).toHaveLength(1) // (120 - 8) / 2 = 56，小于入口宽 60。
    rerender(
      <ProTableActions
        width={140}
        layout={{ maxRows: 1, maxColumns: 2 }}
        moreText="自定义更多"
        moreButtonProps={{ icon: null, style: { borderWidth: 0 } }}
        actions={items}
      />,
    )
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it.each(['confirm', 'click'] as const)('defers native link navigation until async %s confirmation succeeds', async (callback) => {
    let resolve!: () => void
    const pending = new Promise<void>((done) => {
      resolve = done
    })
    const onConfirm = vi.fn(() => pending)
    const onClick = vi.fn(() => pending)
    const navigate = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    renderActions(
      <ProTableActions
        maxVisibleCount={1}
        actions={[{
          key: 'link',
          label: '查看',
          href: '/details',
          target: '_blank',
          rel: 'noopener noreferrer',
          onClick,
          popconfirm: { title: '确定打开吗？', ...(callback === 'confirm' ? { onConfirm } : {}) },
        }]}
      />,
    )
    const link = screen.getByRole('link', { name: '查看' })
    expect(fireEvent.click(link)).toBe(false)
    fireEvent.click(await screen.findByRole('button', { name: /Cancel|取\s*消/ }))
    expect(navigate).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(link)
    fireEvent.click(await screen.findByRole('button', { name: /OK|确\s*定/ }))
    expect(navigate).not.toHaveBeenCalled()
    expect(callback === 'confirm' ? onConfirm : onClick).toHaveBeenCalledTimes(1)
    await act(async () => resolve())
    expect(navigate).toHaveBeenCalledTimes(1)
    const destination = navigate.mock.instances[0]
    expect(destination.getAttribute('href')).toBe('/details')
    expect(destination.target).toBe('_blank')
    expect(destination.rel).toBe('noopener noreferrer')
  })

  it.each([
    [0, 'confirm'],
    [0, 'click'],
    [1, 'confirm'],
    [1, 'click'],
  ] as const)('waits for async %s-visible %s confirmation before closing', async (visibleCount, callback) => {
    let resolve!: () => void
    const pending = new Promise<void>((done) => {
      resolve = done
    })
    const onConfirm = vi.fn(() => pending)
    const onClick = vi.fn(() => pending)
    const onOpenChange = vi.fn()
    renderActions(
      <ProTableActions
        maxVisibleCount={visibleCount}
        record={{ id: 'order-1' }}
        index={2}
        dropdownProps={{ trigger: ['click'] }}
        actions={[{
          key: 'delete',
          label: '删除',
          onClick,
          popconfirm: { title: '确定删除吗？', onOpenChange, ...(callback === 'confirm' ? { onConfirm } : {}) },
        }]}
      />,
    )
    if (!visibleCount) fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    fireEvent.click(await screen.findByText('删除'))
    const confirm = await screen.findByRole('button', { name: /OK|确\s*定/ })
    fireEvent.click(confirm)
    await waitFor(() => expect(confirm.classList.contains('ant-btn-loading')).toBe(true))
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    const handler = callback === 'confirm' ? onConfirm : onClick
    expect(handler).toHaveBeenCalledWith({ record: { id: 'order-1' }, index: 2, key: 'delete' })
    if (callback === 'confirm') expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(confirm)
    expect(handler).toHaveBeenCalledTimes(1)
    await act(async () => resolve())
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false))
    expect(confirm.classList.contains('ant-btn-loading')).toBe(false)
  })

  it('ends loading but keeps an overflow confirmation open after rejection and allows retry', async () => {
    let reject!: (reason: Error) => void
    const pending = new Promise<void>((_resolve, rejectRequest) => {
      reject = rejectRequest
    })
    const originalThen = pending.then.bind(pending)
    // Ant Design 会把业务错误继续抛到 then 返回的链；测试消费该链以验证失败后的 UI。
    vi.spyOn(pending, 'then').mockImplementation((fulfilled, rejected) => {
      const chain = originalThen(fulfilled, rejected)
      void chain.catch(() => {})
      return chain
    })
    const onConfirm = vi.fn().mockImplementationOnce(() => pending).mockResolvedValue(undefined)
    const onOpenChange = vi.fn()
    renderActions(
      <ProTableActions
        dropdownProps={{ trigger: ['click'] }}
        actions={[{
          key: 'delete',
          label: '删除',
          popconfirm: { title: '确定删除吗？', onConfirm, onOpenChange },
        }]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
    fireEvent.click(await screen.findByText('删除'))
    const confirm = await screen.findByRole('button', { name: /OK|确\s*定/ })
    fireEvent.click(confirm)
    await waitFor(() => expect(confirm.classList.contains('ant-btn-loading')).toBe(true))
    await act(async () => reject(new Error('删除失败')))
    await waitFor(() => expect(confirm.classList.contains('ant-btn-loading')).toBe(false))
    expect(onOpenChange).toHaveBeenLastCalledWith(true)
    expect(screen.getByRole('button', { name: /OK|确\s*定/ })).toBe(confirm)
    fireEvent.click(confirm)
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false))
    expect(onConfirm).toHaveBeenCalledTimes(2)
  })

  it('fills a six-slot grid in row order and reserves more only on overflow', () => {
    const gridActions = Array.from({ length: 7 }, (_, i) => ({ key: i, label: `操作${i + 1}` }))
    const { container, rerender } = renderActions(<ProTableActions actions={gridActions} layout={{ maxRows: 3, maxColumns: 2 }} />)
    expect(screen.getAllByRole('button')).toHaveLength(6)
    const slots = container.querySelectorAll<HTMLElement>('[data-action-slot]')
    expect(slots[1].style.gridColumn).toBe('2')
    expect(slots[1].style.gridRow).toBe('1')
    const more = container.querySelector<HTMLElement>('[data-more-slot]')
    expect(more?.style.gridColumn).toBe('2')
    expect(more?.style.gridRow).toBe('3')
    rerender(<ProTableActions actions={gridActions.slice(0, 6)} layout={{ maxRows: 3, maxColumns: 2 }} />)
    expect(screen.getAllByRole('button')).toHaveLength(6)
    expect(container.querySelector('[data-more-slot]')).toBeNull()
  })

  it('redistributes released width, responds to resizing and collapses only at extreme widths', async () => {
    let available = 268 // 240 content + 16 more + 3 gaps of 4
    const natural: Record<string, number> = { A: 200, B: 60, C: 60 }
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-pro-table-actions') ? available : 0
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return natural[this.textContent ?? ''] ?? (this.classList.contains('ant-btn-icon') ? 16 : 0)
    })
    const items = ['A', 'B', 'C', 'D'].map((label) => ({ key: label, label, style: { borderWidth: 0 } }))
    const { container } = renderActions(<ProTableActions width="100%" actions={items} maxVisibleCount={3} moreText={null} moreButtonProps={{ style: { borderWidth: 0 } }} />)
    const slots = () => Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]'))
    expect(slots().map((slot) => slot.style.width)).toEqual(['120px', '60px', '60px'])
    expect(screen.getByRole('button', { name: 'A' }).title).toBe('A')
    available = 480
    await TestResizeObserver.resize()
    expect(slots().map((slot) => slot.style.width)).toEqual(['200px', '60px', '60px'])
    available = 20
    await TestResizeObserver.resize()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    available = 268
    await TestResizeObserver.resize()
    expect(screen.getAllByRole('button')).toHaveLength(4)
  })

  it('uses equal grid tracks and collapses when a custom more entry cannot fit its track', async () => {
    let available = 160
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.textContent === '自定义更多' ? 60 : 20
    })
    const { container } = renderActions(<ProTableActions width={160} style={{ width: 999 }} actions={[...actions, { key: 'third', label: '第三项' }]} moreText="自定义更多" moreButtonProps={{ icon: null }} layout={{ maxRows: 1, maxColumns: 2 }} />)
    const root = container.querySelector<HTMLElement>('.ant-pro-table-actions')!
    expect(root.style.width).toBe('160px')
    expect((root.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))')
    available = 100
    await TestResizeObserver.resize()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    available = 160
    await TestResizeObserver.resize()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it.each(['text', 'element'])('remeasures a custom label after its own %s update without a container resize', async (kind) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 164)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('ant-btn-icon')) return 16
      return this.textContent === 'A' ? 60 : 120
    })
    function Label() {
      const [long, setLong] = React.useState(false)
      const text = long ? 'AAAAAA' : 'A'
      return <span onClick={() => setLong((value) => !value)}>{kind === 'element' && long ? <strong>{text}</strong> : text}</span>
    }
    const { container } = renderActions(
      <ProTableActions
        width={164}
        maxVisibleCount={2}
        moreText={null}
        moreButtonProps={{ style: { borderWidth: 0 } }}
        actions={[
          { key: 'a', label: <Label />, style: { borderWidth: 0 } },
          { key: 'b', label: 'B', style: { borderWidth: 0 } },
          { key: 'c', label: 'C' },
        ]}
      />,
    )
    const widths = () => Array.from(container.querySelectorAll<HTMLElement>('[data-action-slot]')).map((slot) => slot.style.width)
    expect(widths()).toEqual(['60px', '80px'])
    fireEvent.click(screen.getByText('A'))
    await waitFor(() => expect(widths()).toEqual(['70px', '70px']))
    fireEvent.click(screen.getByText('AAAAAA'))
    await waitFor(() => expect(widths()).toEqual(['60px', '80px']))
  })

  it('does not reserve hidden more width when all actions fit a narrow container', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 116)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-btn-icon') ? 24 : 5
    })
    renderActions(
      <ProTableActions
        width={116}
        maxVisibleCount={2}
        actions={[
          { key: 'a', label: 'A', style: { borderWidth: 0 } },
          { key: 'b', label: 'B', style: { borderWidth: 0 } },
        ]}
      />,
    )
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
  })

  it('takes layout spacing from theme tokens', () => {
    const { container } = render(
      <ConfigProvider theme={{ token: { marginXXS: 6, marginXS: 12 }, algorithm: theme.darkAlgorithm }}>
        <ProTableActions actions={actions} layout={{ maxRows: 2, maxColumns: 2 }} />
      </ConfigProvider>,
    )
    const grid = container.querySelector('.ant-pro-table-actions')!.firstElementChild as HTMLElement
    expect(grid.style.columnGap).toBe('12px')
    expect(grid.style.rowGap).toBe('6px')
  })

  it.each([
    ['zh-CN', '更多操作', '更多'],
    ['en-US', 'More actions', 'More'],
    ['vi-VN', 'Thao tác khác', 'Thêm'],
    ['my-MM', 'နောက်ထပ်လုပ်ဆောင်ချက်', 'နောက်ထပ်'],
  ])('keeps the localized more label in %s under both themes', (locale, label, text) => {
    for (const algorithm of [theme.defaultAlgorithm, theme.darkAlgorithm]) {
      const { unmount } = render(
        <ZbyIntlProvider locale={locale} resources={zbyProIntlResources}>
          <ConfigProvider theme={{ algorithm }}>
            <ProTableActions actions={actions} />
            <ProTableActions actions={actions} maxVisibleCount={1} />
          </ConfigProvider>
        </ZbyIntlProvider>,
      )
      expect(screen.getAllByRole('button', { name: label })).toHaveLength(2)
      expect(screen.getAllByText(text)).toHaveLength(2)
      unmount()
    }
  })

  it('renders more text and a trailing arrow by default', () => {
    renderActions(<ProTableActions actions={actions} />)

    expect(screen.getByText('更多')).toBeTruthy()
    const moreButton = screen.getByRole('button', { name: '更多操作' })
    expect(moreButton).toBeTruthy()
    expect(moreButton.getAttribute('title')).toBeNull()
  })

  it('renders moreButtonProps.title only when it is passed', () => {
    renderActions(<ProTableActions actions={actions} moreButtonProps={{ title: '自定义提示' }} />)

    expect(screen.getByRole('button', { name: '更多操作' }).getAttribute('title')).toBe('自定义提示')
  })

  it('renders moreText as provided without the default aria-label', () => {
    renderActions(<ProTableActions actions={actions} moreText="更多" />)

    expect(screen.getByRole('button', { name: '更多' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
  })

  it('accepts a ReactNode moreText', () => {
    renderActions(
      <ProTableActions
        actions={actions}
        moreText={<span>更多操作组合</span>}
      />,
    )

    expect(screen.getByText('更多操作组合')).toBeTruthy()
  })

  it('runs overflow actions without a confirm through onClick', async () => {
    const onView = vi.fn()
    renderActions(
      <ProTableActions
        dropdownProps={{ open: true }}
        actions={[{ key: 'view', label: '查看', onClick: onView }]}
      />,
    )

    fireEvent.click(screen.getByText('查看'))
    expect(onView).toHaveBeenCalledTimes(1)
  })

  it('keeps overflow popconfirm and only confirms through onConfirm', async () => {
    const onConfirm = vi.fn()
    const onClick = vi.fn()
    renderActions(
      <ProTableActions
        dropdownProps={{ open: true }}
        actions={[
          {
            key: 'delete',
            label: '删除',
            danger: true,
            onClick,
            popconfirm: {
              title: '确定删除吗？',
              onConfirm,
            },
          },
        ]}
      />,
    )

    fireEvent.click(screen.getByText('删除'))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('确定删除吗？')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /OK|确\s*定/ }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('shows an action unless show is explicitly false', () => {
    const show = vi.fn((info: { record?: { status: string }; index?: number; key: React.Key }) => (
      info.record?.status === 'open'
    ))
    renderActions(
      <ProTableActions
        maxVisibleCount={1}
        record={{ status: 'open' }}
        index={2}
        dropdownProps={{ open: true }}
        actions={[
          { key: 'hidden', label: '隐藏项', show: false },
          { key: 'shown', label: '展示项', show: true },
          { key: 'default', label: '默认项' },
          { key: 'dynamic', label: '动态项', show },
        ]}
      />,
    )

    expect(screen.queryByText('隐藏项')).toBeNull()
    expect(screen.getByRole('button', { name: '展示项' })).toBeTruthy()
    expect(screen.getByText('默认项')).toBeTruthy()
    expect(screen.getByText('动态项')).toBeTruthy()
    expect(show).toHaveBeenCalledWith({ record: { status: 'open' }, index: 2, key: 'dynamic' })
  })

  it('removes horizontal padding and margin from exposed buttons', () => {
    renderActions(
      <ProTableActions
        maxVisibleCount={1}
        actions={[
          { key: 'view', label: '查看' },
          { key: 'edit', label: '编辑' },
        ]}
      />,
    )

    for (const name of ['查看', '更多操作']) {
      const button = screen.getByRole('button', { name })
      expect(Number.parseFloat(getComputedStyle(button).paddingInline)).toBe(0)
      expect(Number.parseFloat(getComputedStyle(button).marginInline)).toBe(0)
    }
  })

  it('shows every action horizontally up to maxVisibleCount', () => {
    const { container } = renderActions(
      <ProTableActions
        maxVisibleCount={2}
        actions={[
          { key: 'view', label: '查看' },
          { key: 'edit', label: '编辑' },
          { key: 'delete', label: '删除', show: false },
        ]}
      />,
    )

    const space = container.querySelector('.ant-pro-table-actions')
    expect(screen.getByRole('button', { name: '查看' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '编辑' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '删除' })).toBeNull()
    expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
    expect(space?.firstElementChild?.getAttribute('style')).toContain('flex-direction: row')
    expect(space?.classList.contains('ant-space-wrap')).toBe(false)
    expect(space?.getAttribute('style') ?? '').not.toContain('overflow')
  })

  it('stacks actions vertically with a single grid column', () => {
    const { container } = renderActions(
      <ProTableActions
        layout={{ maxRows: 2, maxColumns: 1 }}
        actions={[
          { key: 'view', label: '查看' },
          { key: 'edit', label: '编辑' },
        ]}
      />,
    )

    const space = container.querySelector('.ant-pro-table-actions')
    expect(screen.getByRole('button', { name: '查看' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '编辑' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
    expect((space!.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('56px')
  })

  it('hides an action and the more trigger when show returns false', () => {
    renderActions(
      <ProTableActions
        dropdownProps={{ open: true }}
        actions={[{ key: 'view', label: '查看', show: () => false }]}
      />,
    )

    expect(screen.queryByText('查看')).toBeNull()
    expect(screen.queryByRole('button', { name: '更多操作' })).toBeNull()
  })

  it('falls back to onClick when overflow popconfirm has no onConfirm', async () => {
    const onClick = vi.fn()
    renderActions(
      <ProTableActions
        dropdownProps={{ open: true }}
        actions={[
          {
            key: 'delete',
            label: '删除',
            popconfirm: { title: '确定删除吗？' },
            onClick,
          },
        ]}
      />,
    )

    fireEvent.click(screen.getByText('删除'))
    await waitFor(() => expect(screen.getByText('确定删除吗？')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /OK|确\s*定/ }))
    await waitFor(() => expect(onClick).toHaveBeenCalledTimes(1))
  })
})
