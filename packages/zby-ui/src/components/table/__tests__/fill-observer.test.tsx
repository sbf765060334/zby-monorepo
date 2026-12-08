// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Table from '../index'

const observers = new Set<ResizeObserverMock>()

class ResizeObserverMock implements ResizeObserver {
  readonly nodes = new Set<Element>()
  readonly observe = vi.fn((node: Element) => this.nodes.add(node))
  readonly unobserve = vi.fn((node: Element) => this.nodes.delete(node))
  readonly disconnect = vi.fn(() => this.nodes.clear())

  constructor(readonly callback: ResizeObserverCallback) {
    observers.add(this)
  }
}

function notifyResize(node: Element) {
  act(() => {
    observers.forEach((observer) => {
      // A real observer cannot notify a target it never subscribed to.
      if (observer.nodes.has(node)) observer.callback([], observer)
    })
    vi.runOnlyPendingTimers()
  })
}

const rows = Array.from({ length: 25 }, (_, id) => ({ id, name: `Row ${id}` }))
const columns = [{ dataIndex: 'name', title: 'Name', width: 160 }]

function FillTable({ populated = true, enabled = true, top = false }) {
  return (
    <Table
      rowKey="id"
      height={enabled ? '100%' : undefined}
      scroll={enabled ? undefined : { y: 120 }}
      columns={columns}
      dataSource={populated ? rows : []}
      pagination={{ pageSize: 25, placement: top ? ['topEnd'] : ['bottomEnd'] }}
      summary={() => (
        <Table.Summary fixed="bottom">
          <Table.Summary.Row>
            <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
          </Table.Summary.Row>
        </Table.Summary>
      )}
    />
  )
}

let rootHeight = 450

beforeEach(() => {
  rootHeight = 450
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
    media,
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })))
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('ant-table-wrapper') ? rootHeight : 0
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains('ant-table-header')) return 56
    if (this.classList.contains('ant-table-summary')) return 44
    if (this.classList.contains('ant-table-pagination')) return 32
    return 0
  })
})

afterEach(() => {
  cleanup()
  observers.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Table fill observer subscriptions', () => {
  it.each([
    { delayed: false, strict: false },
    { delayed: true, strict: false },
    { delayed: false, strict: true },
    { delayed: true, strict: true },
  ])('resizes with initial data delayed=$delayed, StrictMode=$strict', ({ delayed, strict }) => {
    const table = (populated: boolean) => strict
      ? <React.StrictMode><FillTable populated={populated} /></React.StrictMode>
      : <FillTable populated={populated} />
    const { container, rerender } = render(table(!delayed))
    if (delayed) rerender(table(true))
    const root = container.querySelector<HTMLElement>('.ant-table-wrapper')!
    const body = container.querySelector<HTMLElement>('.ant-table-body')!
    const summary = container.querySelector('div.ant-table-summary')!
    const pagination = container.querySelector('.ant-table-pagination')!
    expect(summary).not.toBeNull()
    expect(pagination).not.toBeNull()
    expect(body.contains(summary)).toBe(false)
    const initialHeight = Number.parseFloat(body.style.height)
    expect(initialHeight).toBeGreaterThan(0)

    rootHeight = 320
    notifyResize(root)
    expect(Number.parseFloat(body.style.height)).toBe(initialHeight - 130)
    rootHeight = 450
    notifyResize(root)
    expect(Number.parseFloat(body.style.height)).toBe(initialHeight)
    const subscriptions = [...observers].filter((observer) => observer.nodes.has(root))
    expect(subscriptions).toHaveLength(1)
    expect(subscriptions[0].nodes.has(summary)).toBe(true)
    expect(subscriptions[0].nodes.has(pagination)).toBe(true)
  })

  it('rebinds replaced pagination and releases subscriptions and queued measurements', () => {
    const { container, rerender, unmount } = render(<FillTable />)
    const root = container.querySelector<HTMLElement>('.ant-table-wrapper')!
    const body = container.querySelector<HTMLElement>('.ant-table-body')!
    const oldPagination = container.querySelector('.ant-table-pagination')!
    rerender(<FillTable top />)
    const pagination = container.querySelector('.ant-table-pagination')!
    expect(pagination).not.toBe(oldPagination)
    expect([...observers].some((observer) => observer.nodes.has(oldPagination))).toBe(false)
    expect([...observers].filter((observer) => observer.nodes.has(root))).toHaveLength(1)
    expect([...observers].some((observer) => observer.nodes.has(pagination))).toBe(true)

    // Queue a resize, then disable fill before its animation frame runs.
    act(() => {
      observers.forEach((observer) => {
        if (observer.nodes.has(root)) observer.callback([], observer)
      })
    })
    rerender(<FillTable enabled={false} />)
    expect(body.style.height).toBe('')
    expect(body.style.maxHeight).toBe('120px')
    expect([...observers].some((observer) => observer.nodes.has(root))).toBe(false)
    act(() => vi.runOnlyPendingTimers())
    expect(body.style.height).toBe('')

    rerender(<FillTable />)
    const restoredBody = container.querySelector<HTMLElement>('.ant-table-body')!
    rootHeight = 320
    notifyResize(root)
    expect(Number.parseFloat(restoredBody.style.height)).toBeGreaterThan(0)
    act(() => {
      observers.forEach((observer) => {
        if (observer.nodes.has(root)) observer.callback([], observer)
      })
    })
    unmount()
    expect([...observers].every((observer) => observer.nodes.size === 0)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    act(() => vi.runOnlyPendingTimers())
    expect(body.style.height).toBe('')
  })
})
