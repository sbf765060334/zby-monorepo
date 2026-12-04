// @vitest-environment jsdom

import { createCache, extractStyle, StyleProvider } from '@ant-design/cssinjs'
import theme from 'antd/es/theme'
import { _rs } from '@rc-component/resize-observer'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { ZbyIntlProvider } from '@zby/intl'
import ConfigProvider from 'antd/es/config-provider'
import * as React from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import Table, { type ColumnResizeWidths, type TableProps } from '../index'
import { zbyUiIntlResources } from '../../../locale/intl-resources'

const OriginalResizeObserver = globalThis.ResizeObserver
const originalMatchMedia = window.matchMedia
const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect
const resizeObserverCallbacks = new Set<ResizeObserverCallback>()

class ResizeObserverMock {
  private readonly callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    resizeObserverCallbacks.add(callback)
  }

  observe() {}
  unobserve() {}
  disconnect() {
    resizeObserverCallbacks.delete(this.callback)
  }
}

function setElementSize(
  element: Element | null,
  property: 'clientHeight' | 'clientWidth' | 'offsetHeight' | 'offsetWidth',
  value: number,
) {
  if (!element) throw new Error(`Expected an element for ${property}`)
  Object.defineProperty(element, property, { configurable: true, value })
}

function flushResizeObservers() {
  act(() => {
    resizeObserverCallbacks.forEach((callback) =>
      callback([], {} as ResizeObserver),
    )
  })
}

function mockTableBoxWidth(width: number) {
  return vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function getBoundingClientRect(this: HTMLElement) {
      if (this.dataset.tableColumnWidthMeasure !== undefined) {
        return originalGetBoundingClientRect.call(this)
      }

      const isTableBox =
        this.classList.contains('ant-table') ||
        this.classList.contains('ant-table-content')
      const boxWidth = isTableBox ? width : 150

      return {
        x: 0,
        y: 0,
        width: boxWidth,
        height: 40,
        top: 0,
        left: 0,
        right: boxWidth,
        bottom: 40,
        toJSON: () => ({}),
      }
    })
}

async function flushObservedTableResize(container: HTMLElement) {
  const targets = [
    container.querySelector('.ant-table'),
    container.querySelector('.ant-table-content'),
  ].filter((element): element is HTMLElement => element instanceof HTMLElement)

  if (!_rs) {
    throw new Error('expected @rc-component/resize-observer _rs in tests')
  }

  await act(async () => {
    _rs(targets.map((target) => ({ target }) as unknown as ResizeObserverEntry))
    await Promise.resolve()
  })
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
    if (this.dataset.tableColumnWidthMeasure !== undefined) {
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const remWidth = this.style.width.match(/^(\d+(?:\.\d+)?)rem$/)
      const width = remWidth ? Number(remWidth[1]) * rootFontSize : Number.parseFloat(this.style.width)
      return {
        x: 0,
        y: 0,
        width,
        height: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: 0,
        toJSON: () => ({}),
      }
    }

    const width = this.classList.contains('ant-table') ? 600 : 150
    return {
      x: 0,
      y: 0,
      width,
      height: 40,
      top: 0,
      left: 0,
      right: width,
      bottom: 40,
      toJSON: () => ({}),
    }
  }
})

afterAll(() => {
  vi.stubGlobal('ResizeObserver', OriginalResizeObserver)
  window.matchMedia = originalMatchMedia
  HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect
})

afterEach(() => {
  cleanup()
  resizeObserverCallbacks.clear()
  window.localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

interface RowData {
  id: number
  name: string
  children?: RowData[]
}

const data: RowData[] = [
  { id: 1, name: 'Alpha' },
  { id: 2, name: 'Beta' },
]

function mockScrollbarProbe() {
  const computedStyle = window.getComputedStyle.bind(window)
  const offsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!.get!
  const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!.get!
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudoElement) => {
    const computed = computedStyle(element, pseudoElement)
    if (pseudoElement || !(element instanceof HTMLElement) || !element.style.scrollbarWidth) {
      return computed
    }
    return new Proxy(computed, {
      get(target, property, receiver) {
        if (property === 'scrollbarWidth') {
          return element.style.scrollbarWidth
        }
        const value = Reflect.get(target, property, receiver)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function getOffsetWidth(
    this: HTMLElement,
  ) {
    if (this.id.startsWith('rc-scrollbar-measure-')) {
      return 100
    }
    return offsetWidth.call(this)
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function getClientWidth(
    this: HTMLElement,
  ) {
    if (this.id.startsWith('rc-scrollbar-measure-')) {
      return this.style.scrollbarWidth === 'thin' ? 92 : 83
    }
    return clientWidth.call(this)
  })
}

const columns = [
  { key: 'id', dataIndex: 'id' as const, title: 'ID', width: 120 },
  {
    key: 'name',
    dataIndex: 'name' as const,
    title: 'Name',
    width: 160,
  },
]

describe('Table', () => {
  it('reflows an active resize drag when its viewport changes without another pointer move', async () => {
    mockTableBoxWidth(1248)
    let viewportWidth = 1248
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-table-body') ? viewportWidth : 1248
    })
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    const errors = vi.spyOn(console, 'error')
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        columnResize
        pagination={false}
        scroll={{ y: 320 }}
        columns={[{ ...columns[0], width: 568 }, { ...columns[1], width: 600 }]}
        dataSource={data}
        summary={(_rows, context) => (
          <Table.Summary fixed="bottom">
            <Table.Summary.Row>
              {context.columns.map((column) => <Table.Summary.Cell key={column.key} index={column.index}>Total</Table.Summary.Cell>)}
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )
    const flushFrames = async () => act(async () => {
      rafQueue.splice(0).forEach((callback) => callback(0))
      await Promise.resolve()
    })
    const handle = container.querySelector<HTMLElement>('.ant-table-cell-resize-handle')!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    await flushFrames()
    expect(container.querySelector<HTMLElement>('.ant-table-body col')?.style.width).toBe('608px')

    viewportWidth = 1238
    flushResizeObservers()
    await flushFrames()
    expect(container.querySelector<HTMLElement>('.ant-table-body table')?.style.width).toBe('1238px')
    expect(container.querySelector<HTMLElement>('div.ant-table-summary table')?.style.width).toBe('1238px')
    viewportWidth = 1100
    flushResizeObservers()
    await flushFrames()
    expect(container.querySelector<HTMLElement>('.ant-table-body table')?.style.width).toBe('1208px')
    expect(container.querySelector('.ant-table-cell-resize-filler')).toBeNull()
    expect(container.querySelector('.ant-table')?.classList.contains('ant-table-scroll-horizontal')).toBe(true)
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })
    expect(container.querySelector<HTMLElement>('.ant-table-body col')?.style.width).toBe('608px')
    expect(errors.mock.calls.flat().some((value) => String(value).includes('flushSync'))).toBe(false)
  })

  it('observes a custom scroll body that first mounts after data arrives', async () => {
    mockTableBoxWidth(1248)
    let viewportWidth = 1248
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.customScrollBody !== undefined ? viewportWidth : 1248
    })
    const CustomBody = React.forwardRef<{ scrollLeft: number }>((_props, ref) => {
      const nativeRef = React.useRef<HTMLDivElement>(null)
      React.useImperativeHandle(ref, () => nativeRef.current!)
      return <div ref={nativeRef} data-custom-scroll-body="">Custom rows</div>
    })
    const body: NonNullable<TableProps<RowData>['components']>['body'] = (rows, info) => rows.length
      ? <CustomBody key={rows[0].id} ref={info.ref} />
      : null
    const table = (rows: RowData[]) => (
      <Table<RowData>
        rowKey="id"
        columnResize
        pagination={false}
        scroll={{ y: 320 }}
        components={{ body }}
        columns={[{ ...columns[0], width: 568 }, { ...columns[1], width: 600 }]}
        dataSource={rows}
      />
    )
    const { container, rerender } = render(table([]))
    rerender(table(data))
    expect(container.querySelector<HTMLTableElement>('.ant-table-header table')?.style.width).toBe('1248px')
    viewportWidth = 1238
    await act(async () => {
      resizeObserverCallbacks.forEach((callback) => callback([], {} as ResizeObserver))
      await new Promise(window.requestAnimationFrame)
    })
    expect(container.querySelector<HTMLTableElement>('.ant-table-header table')?.style.width).toBe('1238px')
    // Keep the same renderer and row count, but replace the native body node.
    viewportWidth = 1228
    rerender(table([{ id: 3, name: 'Replacement' }, data[1]]))
    expect(container.querySelector<HTMLTableElement>('.ant-table-header table')?.style.width).toBe('1228px')
    viewportWidth = 1218
    await act(async () => {
      resizeObserverCallbacks.forEach((callback) => callback([], {} as ResizeObserver))
      await new Promise(window.requestAnimationFrame)
    })
    expect(container.querySelector<HTMLTableElement>('.ant-table-header table')?.style.width).toBe('1218px')
  })

  it('coalesces viewport changes and cancels pending measurement on unmount in StrictMode', () => {
    mockTableBoxWidth(1248)
    let viewportWidth = 1248
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-table-body') ? viewportWidth : 1248
    })
    const frames = new Map<number, FrameRequestCallback>()
    let frameId = 0
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frameId += 1
      frames.set(frameId, callback)
      return frameId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    })
    const { container, unmount } = render(
      <React.StrictMode>
        <Table<RowData>
          rowKey="id"
          columnResize
          pagination={false}
          scroll={{ y: 320 }}
          columns={[{ ...columns[0], width: 568 }, { ...columns[1], width: 600 }]}
          dataSource={data}
        />
      </React.StrictMode>,
    )
    viewportWidth = 1238
    flushResizeObservers()
    viewportWidth = 1240
    flushResizeObservers()
    expect(frames.size).toBe(1)
    act(() => {
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach((callback) => callback(0))
    })
    expect(container.querySelector<HTMLTableElement>('.ant-table-body table')?.style.width).toBe('1240px')
    flushResizeObservers()
    expect(frames.size).toBe(0)
    viewportWidth = 1238
    flushResizeObservers()
    expect(frames.size).toBe(1)
    unmount()
    expect(frames.size).toBe(0)
  })

  it('refits the resize filler when only the body content box changes', async () => {
    mockTableBoxWidth(1248)
    let viewportWidth = 1248
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-table-body') ? viewportWidth : 1248
    })
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        columnResize
        pagination={false}
        scroll={{ y: 320 }}
        columns={[{ ...columns[0], width: 568 }, { ...columns[1], width: 600 }]}
        dataSource={data}
      />,
    )
    const body = container.querySelector<HTMLElement>('.ant-table-body')!
    const notifyResize = async () => {
      await act(async () => {
        _rs!([{ target: body } as unknown as ResizeObserverEntry])
        resizeObserverCallbacks.forEach((callback) => callback([], {} as ResizeObserver))
        await Promise.resolve()
        await new Promise(window.requestAnimationFrame)
      })
    }
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1248px')
    viewportWidth = 1238
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1238px')
    viewportWidth = 1248
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1248px')
    viewportWidth = 1400
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1400px')
    viewportWidth = 1000
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1168px')
    expect(body.querySelector('.ant-table-cell-resize-filler')).toBeNull()
    expect(container.querySelector('.ant-table')?.classList.contains('ant-table-scroll-horizontal')).toBe(true)
    viewportWidth = 1248
    await notifyResize()
    expect(body.querySelector('table')?.style.width).toBe('1248px')
    expect(container.querySelector('.ant-table')?.classList.contains('ant-table-scroll-horizontal')).toBe(false)
  })

  it.each(['large', 'small'] as const)('refits the resize filler before paint when an empty %s fill table receives data', (size) => {
    mockTableBoxWidth(1248)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('ant-table-body')) {
        return this.style.overflowY === 'scroll' ? 1238 : 1248
      }
      return 1248
    })
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(320)
    const resizeColumns = [
      { ...columns[0], width: 568 },
      { ...columns[1], width: 600 },
    ]
    const table = (rows: RowData[]) => (
      <Table<RowData>
        rowKey="id"
        size={size}
        height="100%"
        thinScrollbar
        columnResize
        pagination={false}
        columns={resizeColumns}
        dataSource={rows}
        summary={() => (
          <Table.Summary fixed="bottom">
            <Table.Summary.Row><Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell></Table.Summary.Row>
          </Table.Summary>
        )}
      />
    )
    const { container, rerender } = render(table([]))
    const bodyTable = () => container.querySelector<HTMLTableElement>('.ant-table-body table')!
    expect(bodyTable().style.width).toBe('1248px')
    expect(bodyTable().querySelector('col:last-child')?.getAttribute('style')).toContain('80px')

    // No border-box resize notification: only the body's scrollbar gutter changes.
    rerender(table(data))
    expect(bodyTable().style.width).toBe('1238px')
    expect(bodyTable().querySelector('col:last-child')?.getAttribute('style')).toContain('70px')
    rerender(table([]))
    expect(bodyTable().style.width).toBe('1248px')
  })

  it('keeps summary context stable for sortable/filterable headers when only data changes', () => {
    const summary = vi.fn<NonNullable<TableProps<RowData>['summary']>>(() => null)
    const sortableColumns = [{ ...columns[0], sorter: true, filters: [{ text: 'One', value: 1 }] }, columns[1]]
    const { rerender } = render(<Table<RowData> rowKey="id" pagination={false} dataSource={data} columns={sortableColumns} summary={summary} />)
    const initialContext = summary.mock.lastCall?.[1]
    rerender(<Table<RowData> rowKey="id" pagination={false} dataSource={[...data]} columns={sortableColumns} summary={summary} />)
    expect(summary.mock.lastCall?.[1]).toBe(initialContext)
    expect(initialContext?.leafColumns[0].title).toBe('ID')
    rerender(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        dataSource={data}
        columns={[{ ...sortableColumns[0], title: 'Identifier' }, columns[1]]}
        summary={summary}
      />,
    )
    expect(summary.mock.lastCall?.[1]).not.toBe(initialContext)
    expect(summary.mock.lastCall?.[1].leafColumns[0].title).toBe('Identifier')
  })

  it('synchronizes body and summary widths during dragging and commits the context on release', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    const summary = vi.fn<NonNullable<TableProps<RowData>['summary']>>((_rows, context) => (
      <Table.Summary fixed>
        <Table.Summary.Row>
          {context.columns.map((column) => <Table.Summary.Cell key={column.key} index={column.index}>{String(column.key)}</Table.Summary.Cell>)}
        </Table.Summary.Row>
      </Table.Summary>
    ))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        dataSource={data}
        columns={columns}
        columnResize
        scroll={{ y: 120 }}
        summary={summary}
      />,
    )
    const handle = container.querySelector<HTMLElement>('.ant-table-cell-resize-handle')!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => rafQueue.splice(0).forEach((callback) => callback(0)))
    expect(container.querySelector<HTMLElement>('.ant-table-body col')?.style.width).toBe('160px')
    expect(container.querySelector<HTMLElement>('div.ant-table-summary col')?.style.width).toBe('160px')
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })
    expect(summary.mock.lastCall?.[1].leafColumns[0].width).toBe(160)
  })

  it.each([false, true])('preserves keyed Fragment scopes in summary rows with columnResize=%s', (columnResize) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        dataSource={data}
        columns={columns}
        columnResize={columnResize}
        summary={(_rows, context) => (
          <Table.Summary.Row>
            {context.columns.map((column) => (
              <React.Fragment key={column.key}>
                <Table.Summary.Cell key="total" index={column.index}>{String(column.key)}</Table.Summary.Cell>
              </React.Fragment>
            ))}
          </Table.Summary.Row>
        )}
      />,
    )
    expect(container.querySelectorAll('tfoot td')).toHaveLength(columnResize ? 3 : 2)
    expect(errors.mock.calls.filter((args) => args.some((value) => String(value).includes('same key')))).toHaveLength(0)
  })

  it.each(['component', 'td'] as const)('preserves legacy summary %s children that already span the resize spacer', (kind) => {
    function TotalCells() {
      return <Table.Summary.Cell index={0} colSpan={3}>Legacy total</Table.Summary.Cell>
    }
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        dataSource={data}
        columns={columns}
        columnResize
        summary={() => (
          <Table.Summary.Row>
            {kind === 'component' ? <TotalCells /> : <td colSpan={3}>Legacy total</td>}
          </Table.Summary.Row>
        )}
      />,
    )
    expect(container.querySelectorAll('tfoot td')).toHaveLength(1)
    expect(container.querySelector('tfoot td')?.getAttribute('colspan')).toBe('3')
  })

  it.each([false, 'top', 'bottom'] as const)('keeps summary=%s aligned during horizontal/vertical scrolling without duplicate scrollbar cells', (fixed) => {
    mockScrollbarProbe()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={columns}
        dataSource={data}
        scroll={{ x: 1000, y: 200 }}
        summary={(_rows, context) => (
          <Table.Summary fixed={fixed}>
            <Table.Summary.Row>
              {context.columns.map((column) => <Table.Summary.Cell key={column.key} index={column.index}>{String(column.key)}</Table.Summary.Cell>)}
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )
    const cells = container.querySelectorAll('tfoot td')
    expect(cells).toHaveLength(2)
    expect(cells[1].getAttribute('colspan')).toBe(fixed ? '2' : null)
    const body = container.querySelector<HTMLElement>('.ant-table-body')!
    expect(body.style.maxHeight).toBe('200px')
    fireEvent.scroll(body, { target: { scrollLeft: 100, scrollTop: 50 } })
    expect(container.querySelector<HTMLElement>('.ant-table-header')?.scrollLeft).toBe(100)
    if (fixed === 'bottom') expect(container.querySelector<HTMLElement>('div.ant-table-summary')?.scrollLeft).toBe(100)
  })

  it('does not duplicate a resize spacer covered by a merged summary cell', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        dataSource={data}
        columnResize
        columns={[columns[0], { ...columns[1], fixed: 'right' }]}
        summary={(_rows, context) => (
          <Table.Summary.Row>
            <>
              <Table.Summary.Cell
                index={context.columns[0].index}
                colSpan={context.columns[1].index - context.columns[0].index + 1}
              >Total
              </Table.Summary.Cell>
            </>
          </Table.Summary.Row>
        )}
      />,
    )
    expect(container.querySelectorAll('tfoot td')).toHaveLength(1)
    expect(container.querySelector('tfoot td')?.getAttribute('colspan')).toBe('3')
  })

  it('omits empty groups and embedded tree expand icons from summary leaves', () => {
    const summary = vi.fn<NonNullable<TableProps<RowData>['summary']>>(() => null)
    render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[{ title: 'Hidden group', children: [{ ...columns[0], hidden: true }] }, columns[1]]}
        dataSource={[{ ...data[0], children: [data[1]] }]}
        summary={summary}
      />,
    )
    expect(summary.mock.lastCall?.[1].columns.map((column) => column.type)).toEqual(['data'])
    expect(summary.mock.lastCall?.[1].leafColumns[0].dataIndex).toBe('name')
  })

  it('maps summary cells to current leaves including system columns and manages resize filler', () => {
    const { container, rerender } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize
        rowSelection={{ fixed: true }}
        columns={[
          { key: 'group', title: 'Group', children: [
            { key: 'id', dataIndex: 'id', title: 'ID', width: 120, hidden: true },
            { key: 'name', dataIndex: 'name', title: 'Name', width: 80, fixed: 'right' },
          ] },
        ]}
        dataSource={data}
        summary={(_rows, context) => (
          <Table.Summary fixed>
            <Table.Summary.Row>
              {context.columns.map((column) => (
                <Table.Summary.Cell key={column.key} index={column.index}>
                  {column.type === 'data' ? String(column.dataIndex) : column.type}
                </Table.Summary.Cell>
              ))}
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )
    const cells = () => Array.from(container.querySelectorAll('tfoot td'))
    expect(cells().map((cell) => cell.textContent)).toEqual(['selection', '', 'name'])
    expect(cells()[2].className).toContain('fix-end')
    rerender(
      <Table<RowData>
        rowKey="id"
        columns={columns}
        dataSource={[]}
        pagination={false}
        summary={(rows) => <Table.Summary.Row><Table.Summary.Cell index={0}>{rows.length}</Table.Summary.Cell></Table.Summary.Row>}
      />,
    )
    expect(cells().map((cell) => cell.textContent)).toEqual(['0'])
  })

  it('gives body cells the table background from the wrapper', () => {
    render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[{ dataIndex: 'name', title: 'Name' }]}
        dataSource={data.slice(0, 1)}
      />,
    )
    const css = Array.from(document.querySelectorAll('style'))
      .map((node) => node.textContent ?? '')
      .join('\n')

    expect(css).toContain('.ant-table-wrapper :where(.ant-table-cell){background:')
    expect(css).not.toContain(').ant-table-cell{background:')
  })

  it('enables uncontrolled current-row highlighting with a boolean', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={columns}
        dataSource={data}
        rowHighlight
      />,
    )
    const rows = container.querySelectorAll('.ant-table-tbody .ant-table-row')

    fireEvent.click(rows[0])
    expect(rows[0].classList.contains('ant-table-row-current')).toBe(true)
    expect(rows[0].getAttribute('aria-current')).toBe('true')
    fireEvent.click(rows[0])
    expect(rows[0].classList.contains('ant-table-row-current')).toBe(false)
    expect(rows[0].getAttribute('aria-current')).toBeNull()
  })

  it('keeps controlled current-row state authoritative', () => {
    const onChange = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={columns}
        dataSource={data}
        rowHighlight={{ currentRowKey: 1, onChange }}
      />,
    )
    const rows = container.querySelectorAll('.ant-table-tbody .ant-table-row')

    fireEvent.click(rows[1])

    expect(rows[0].classList.contains('ant-table-row-current')).toBe(true)
    expect(rows[1].classList.contains('ant-table-row-current')).toBe(false)
    expect(onChange).toHaveBeenCalledWith(2, data[1])
  })

  it('runs the user row click first and respects preventDefault', () => {
    const onClick = vi.fn((event: React.MouseEvent<HTMLElement>) => {
      event.preventDefault()
    })
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={columns}
        dataSource={data}
        onRow={() => ({ onClick })}
        rowHighlight
      />,
    )
    const firstRow = container.querySelector('.ant-table-tbody .ant-table-row')!

    fireEvent.click(firstRow)

    expect(onClick).toHaveBeenCalledOnce()
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(false)
  })

  it('does not toggle row highlight from interactive cell content', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        rowHighlight
        columns={[
          ...columns,
          {
            key: 'action',
            title: 'Action',
            render: () => (
              <>
                <button type="button">Edit</button>
                <a href="#row-link">Link</a>
                <div role="combobox">Combo</div>
                <div data-row-click-ignore>Custom</div>
              </>
            ),
          },
        ]}
        dataSource={data}
      />,
    )
    const rows = container.querySelectorAll('.ant-table-tbody .ant-table-row')
    const firstRow = rows[0]
    const secondRow = rows[1]

    fireEvent.click(firstRow.querySelector('button')!)
    fireEvent.click(firstRow.querySelector('a')!)
    fireEvent.click(firstRow.querySelector('[role="combobox"]')!)
    fireEvent.click(firstRow.querySelector('[data-row-click-ignore]')!)
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(false)

    fireEvent.click(firstRow.querySelector('td')!)
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(true)

    fireEvent.click(secondRow.querySelector('button')!)
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(true)
    expect(secondRow.classList.contains('ant-table-row-current')).toBe(false)
  })

  it('ignores ConfigProvider-prefixed antd composite roots when highlighting', () => {
    const { container } = render(
      <ConfigProvider prefixCls="zby">
        <Table<RowData>
          rowKey="id"
          pagination={false}
          rowHighlight
          columns={[
            ...columns,
            {
              key: 'select',
              title: 'Select',
              render: () => <div className="zby-select">Sel</div>,
            },
          ]}
          dataSource={data}
        />
      </ConfigProvider>,
    )
    const firstRow = container.querySelector('.zby-table-tbody .zby-table-row')!

    fireEvent.click(firstRow.querySelector('.zby-select')!)
    expect(firstRow.classList.contains('zby-table-row-current')).toBe(false)

    fireEvent.click(firstRow.querySelector('td')!)
    expect(firstRow.classList.contains('zby-table-row-current')).toBe(true)
  })

  it('keeps current-row highlighting independent from rowSelection', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={columns}
        dataSource={data}
        rowSelection={{ defaultSelectedRowKeys: [2] }}
        rowHighlight
      />,
    )
    const rows = container.querySelectorAll('.ant-table-tbody .ant-table-row')

    fireEvent.click(rows[0])

    expect(rows[0].classList.contains('ant-table-row-current')).toBe(true)
    expect(rows[0].classList.contains('ant-table-row-selected')).toBe(false)
    expect(rows[1].classList.contains('ant-table-row-selected')).toBe(true)
    expect(rows[1].classList.contains('ant-table-row-current')).toBe(false)
  })

  it('keeps current-row highlighting available in virtual tables', () => {
    const virtualData = Array.from({ length: 30 }, (_, index) => ({
      id: index + 1,
      name: `Row ${index + 1}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        virtual
        scroll={{ x: 280, y: 120 }}
        columns={columns}
        dataSource={virtualData}
        rowHighlight
      />,
    )

    const firstRow = container.querySelector('.ant-table-tbody-virtual .ant-table-row')!
    fireEvent.click(firstRow)
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(true)
    expect(firstRow.getAttribute('aria-current')).toBe('true')

    fireEvent.click(firstRow)
    expect(firstRow.classList.contains('ant-table-row-current')).toBe(false)
  })

  it('uses - as the default empty cell text', () => {
    const { container } = render(
      <Table<{ id: number, name?: string }>
        rowKey="id"
        pagination={false}
        columns={[{ dataIndex: 'name', title: 'Name' }]}
        dataSource={[{ id: 1 }]}
      />,
    )

    expect(
      container.querySelector('.ant-table-tbody .ant-table-row:not(.ant-table-measure-row) .ant-table-cell')
        ?.textContent,
    ).toBe('-')
  })

  it('lets column.emptyText override columnEmptyText and false keep the raw value', () => {
    const { container } = render(
      <Table<{ id: number, name?: string | null, note?: string, blank?: string }>
        rowKey="id"
        pagination={false}
        columnEmptyText="空"
        columns={[
          { dataIndex: 'name', title: 'Name' },
          { dataIndex: 'note', title: 'Note', emptyText: '无' },
          { dataIndex: 'id', title: 'ID', emptyText: false },
          { dataIndex: 'blank', title: 'Blank', emptyText: false },
        ]}
        dataSource={[
          { id: 1, name: undefined, note: '', blank: '' },
          { id: 0, name: null, note: 'kept', blank: undefined },
        ]}
      />,
    )

    const rows = container.querySelectorAll('.ant-table-tbody .ant-table-row:not(.ant-table-measure-row)')
    const firstCells = rows[0]?.querySelectorAll('.ant-table-cell')
    const secondCells = rows[1]?.querySelectorAll('.ant-table-cell')

    expect(firstCells?.[0]?.textContent).toBe('空')
    expect(firstCells?.[1]?.textContent).toBe('无')
    expect(firstCells?.[2]?.textContent).toBe('1')
    expect(firstCells?.[3]?.textContent).toBe('')
    expect(secondCells?.[0]?.textContent).toBe('空')
    expect(secondCells?.[1]?.textContent).toBe('kept')
    expect(secondCells?.[2]?.textContent).toBe('0')
    expect(secondCells?.[3]?.textContent).toBe('')
  })

  it('keeps a custom render and does not replace its empty result', () => {
    const { container } = render(
      <Table<{ id: number, name?: string }>
        rowKey="id"
        pagination={false}
        columns={[
          { dataIndex: 'name', title: 'Name', render: () => '' },
          { dataIndex: 'name', title: 'Text', renderText: () => '' },
        ]}
        dataSource={[{ id: 1 }]}
      />,
    )

    const cells = container.querySelectorAll(
      '.ant-table-tbody .ant-table-row:not(.ant-table-measure-row) .ant-table-cell',
    )
    expect(cells[0]?.textContent).toBe('')
    expect(cells[1]?.textContent).toBe('')
  })

  it('enhances column title, display text and copyable beside ellipsis', () => {
    const renderText = vi.fn((value: unknown) => `Name: ${String(value)}`)
    const { container } = render(
      <ZbyIntlProvider locale="zh-CN" resources={zbyUiIntlResources}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columns={[
            {
              dataIndex: 'name',
              title: 'Name',
              tooltip: 'Name details',
              renderText,
              copyable: true,
              ellipsis: true,
            },
          ]}
          dataSource={data.slice(0, 1)}
        />
      </ZbyIntlProvider>,
    )

    expect(container.querySelector('.ant-table-column-title-tooltip')).not.toBeNull()
    const bodyCell = container.querySelector('.ant-table-tbody .ant-table-cell')
    expect(bodyCell?.textContent).toContain('Name: Alpha')
    expect(container.querySelector('.ant-table-cell-copy')).not.toBeNull()
    expect(
      container.querySelector('.ant-table-cell-hover-to-display-inline-flex'),
    ).not.toBeNull()
    expect(container.querySelector('[data-action-text-copy]')).not.toBeNull()
    expect(bodyCell?.classList.contains('ant-table-cell-with-copy')).toBe(true)
    expect(renderText).toHaveBeenCalledWith('Alpha', data[0], 0)
    const headerCell = container.querySelector('.ant-table-thead .ant-table-cell')
    expect(headerCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.querySelector('.ant-table-cell-copy-text')?.getAttribute('title')).toBe(
      'Name: Alpha',
    )
  })

  it('uses CSS ellipsis for body text and native header ellipsis', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[{ dataIndex: 'name', title: 'Name', ellipsis: true }]}
        dataSource={data.slice(0, 1)}
      />,
    )

    const headerCell = container.querySelector('.ant-table-thead .ant-table-cell')
    const bodyCell = container.querySelector('.ant-table-tbody .ant-table-cell')

    expect(headerCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(headerCell?.getAttribute('title')).toBe('Name')
    expect(bodyCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.getAttribute('title')).toBe('Alpha')
    expect(bodyCell?.querySelector('.ant-table-cell-copy')).toBeNull()
    expect(bodyCell?.querySelector('[data-action-text-copy]')).toBeNull()
  })

  it('skips body ActionText and native body ellipsis when a custom render is set', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[
          {
            dataIndex: 'name',
            title: 'Name',
            ellipsis: true,
            copyable: true,
            render: () => <span data-custom-cell="">Custom</span>,
          },
        ]}
        dataSource={data.slice(0, 1)}
      />,
    )

    const headerCell = container.querySelector('.ant-table-thead .ant-table-cell')
    const bodyCell = container.querySelector('.ant-table-tbody .ant-table-cell')

    expect(headerCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.querySelector('[data-custom-cell]')).not.toBeNull()
    expect(bodyCell?.querySelector('[data-action-text-copy]')).toBeNull()
    expect(bodyCell?.classList.contains('ant-table-cell-ellipsis')).toBe(false)
    expect(bodyCell?.classList.contains('ant-table-cell-with-copy')).toBe(false)
    expect(bodyCell?.getAttribute('title')).toBeNull()
  })

  it('clamps body cells to ellipsis.rows and keeps the header on one line', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[{ dataIndex: 'name', title: 'A very long header name', width: 80, ellipsis: { rows: 2 } }]}
        dataSource={[{ id: 1, name: 'Alpha beta gamma delta epsilon' }]}
      />,
    )

    const headerCell = container.querySelector('.ant-table-thead .ant-table-cell')
    const bodyCell = container.querySelector('.ant-table-tbody .ant-table-cell')
    const clamped = bodyCell?.querySelector<HTMLElement>('.ant-table-cell-ellipsis-multiple')

    expect(headerCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(headerCell?.querySelector('.ant-table-cell-ellipsis-multiple')).toBeNull()
    expect(bodyCell?.classList.contains('ant-table-cell-ellipsis')).toBe(false)
    expect(clamped?.textContent).toBe('Alpha beta gamma delta epsilon')
    expect(clamped?.style.getPropertyValue('--table-cell-ellipsis-rows')).toBe('2')
    expect(bodyCell?.getAttribute('title')).toBe('Alpha beta gamma delta epsilon')
  })

  it('clamps copyable body text to ellipsis.rows', () => {
    const { container } = render(
      <ZbyIntlProvider locale="zh-CN" resources={zbyUiIntlResources}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columns={[{ dataIndex: 'name', title: 'Name', copyable: true, ellipsis: { rows: 2 } }]}
          dataSource={data.slice(0, 1)}
        />
      </ZbyIntlProvider>,
    )

    const text = container.querySelector<HTMLElement>('.ant-table-cell-copy-text')

    expect(text?.classList.contains('ant-table-cell-copy-text-ellipsis')).toBe(false)
    expect(text?.classList.contains('ant-table-cell-copy-text-ellipsis-multiple')).toBe(true)
    expect(text?.style.getPropertyValue('--table-cell-ellipsis-rows')).toBe('2')
    expect(text?.getAttribute('title')).toBe('Alpha')
  })

  it('uses CSS ellipsis for virtual body cells', () => {
    const virtualData = Array.from({ length: 8 }, (_, index) => ({
      id: index + 1,
      name: `Row ${index + 1} with a long name`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        virtual
        scroll={{ x: 280, y: 120 }}
        columns={[{ dataIndex: 'name', title: 'Name', width: 200, ellipsis: true }]}
        dataSource={virtualData}
      />,
    )

    const headerCell = container.querySelector('.ant-table-thead .ant-table-cell')
    const bodyCell = container.querySelector('.ant-table-tbody-virtual .ant-table-cell')

    expect(headerCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.classList.contains('ant-table-cell-ellipsis')).toBe(true)
    expect(bodyCell?.getAttribute('title')).toBe('Row 1 with a long name')
    expect(bodyCell?.querySelector('.ant-table-cell-copy')).toBeNull()
  })

  it('keeps the default selection width on the AntD token path without a split header', () => {
    const onChange = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        rowSelection={{ onChange }}
        columns={columns}
        dataSource={data}
      />,
    )

    const selectionCol = container.querySelector('.ant-table-content col')

    expect(selectionCol?.getAttribute('style')).toBeNull()
    expect(container.querySelector('.ant-table-selection-column')).not.toBeNull()
    expect(container.querySelector('.ant-table-header')).toBeNull()
    expect(container.querySelector('.ant-table-cell-scrollbar')).toBeNull()

    fireEvent.click(
      container.querySelector<HTMLInputElement>(
        '.ant-table-tbody .ant-table-row .ant-checkbox-input',
      )!,
    )
    expect(onChange.mock.calls[0][0]).toEqual([1])
  })

  it('uses the AntD control height for selection width with columnResize', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        rowSelection={{}}
        columnResize
        scroll={{ y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    const headerTable = container.querySelector<HTMLElement>('.ant-table-header table')
    const bodyTable = container.querySelector<HTMLElement>('.ant-table-body table')

    expect(headerTable?.querySelector<HTMLElement>('col')?.style.width).toBe('32px')
    expect(bodyTable?.querySelector<HTMLElement>('col')?.style.width).toBe('32px')
  })

  it('preserves AntD string selection widths and explicit rowSelection overrides', () => {
    const { container, rerender } = render(
      <ConfigProvider theme={{ components: { Table: { selectionColumnWidth: '4rem' } } }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          rowSelection={{}}
          columns={columns}
          dataSource={data}
        />
      </ConfigProvider>,
    )

    expect(container.querySelector<HTMLElement>('.ant-table-content col')?.style.width).toBe(
      '4rem',
    )

    rerender(
      <ConfigProvider theme={{ components: { Table: { selectionColumnWidth: '4rem' } } }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          rowSelection={{ columnWidth: '5rem' }}
          columns={columns}
          dataSource={data}
        />
      </ConfigProvider>,
    )

    expect(container.querySelector<HTMLElement>('.ant-table-content col')?.style.width).toBe(
      '5rem',
    )
  })

  it('measures non-pixel selection widths for the internal columnResize layout', () => {
    const { container } = render(
      <ConfigProvider theme={{ components: { Table: { selectionColumnWidth: '4rem' } } }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          rowSelection={{}}
          columnResize
          scroll={{ y: 120 }}
          columns={columns}
          dataSource={data}
        />
      </ConfigProvider>,
    )

    const headerTable = container.querySelector<HTMLElement>('.ant-table-header table')
    const bodyTable = container.querySelector<HTMLElement>('.ant-table-body table')

    expect(headerTable?.querySelector<HTMLElement>('col')?.style.width).toBe('64px')
    expect(bodyTable?.querySelector<HTMLElement>('col')?.style.width).toBe('64px')
    expect(headerTable?.style.minWidth).toBe('')
    expect(bodyTable?.style.minWidth).toBe('100%')
    expect(container.querySelector('.ant-table-selection-column')).not.toBeNull()
  })

  it('only wraps a split header table when AntD aria propagation is required', () => {
    const HeaderTable = React.forwardRef<
      HTMLTableElement,
      React.TableHTMLAttributes<HTMLTableElement>
    >((props, ref) => <table {...props} ref={ref} data-custom-header-table="" />)
    const { container, rerender } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        scroll={{ y: 120 }}
        components={{ header: { table: HeaderTable } }}
        columns={columns}
        dataSource={data}
      />,
    )

    const headerTable = container.querySelector<HTMLElement>('.ant-table-header table')
    expect(headerTable?.dataset.customHeaderTable).toBe('')
    expect(headerTable?.style.minWidth).toBe('100%')

    rerender(
      <Table<RowData>
        aria-label="Orders"
        rowKey="id"
        pagination={false}
        scroll={{ y: 120 }}
        components={{ header: { table: HeaderTable } }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(container.querySelector('.ant-table-header table')?.getAttribute('aria-label')).toBe(
      'Orders',
    )
  })

  it('preserves AntD auto layout when columns and scroll are unspecified', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columns={[
          { key: 'id', dataIndex: 'id', title: 'ID' },
          { key: 'name', dataIndex: 'name', title: 'Name' },
        ]}
        dataSource={data}
      />,
    )

    const table = container.querySelector<HTMLTableElement>(
      '.ant-table-content table',
    )!
    const headerCells = container.querySelectorAll('.ant-table-thead th')

    expect(container.querySelector('.ant-scroll-area-viewport')).toBeNull()
    expect(container.querySelector('.ant-table-header')).toBeNull()
    expect(table.style.width).toBe('')
    expect(table.style.tableLayout).toBe('auto')
    expect(headerCells[0].getAttribute('style') ?? '').not.toMatch(/120px/)
    expect(headerCells[1].getAttribute('style') ?? '').not.toMatch(/120px/)
  })

  it('uses Shuzhi column resize widths and lifecycle callbacks', () => {
    const onWidthsChange = vi.fn()
    const onResizeEnd = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{
          defaultWidths: { id: 120, name: 160 },
          onWidthsChange,
          onResizeEnd,
        }}
        columns={columns}
        dataSource={data}
      />,
    )

    const cols = container.querySelectorAll<HTMLElement>('col')
    expect(cols[0].style.width).toBe('120px')
    expect(cols[1].style.width).toBe('160px')

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })

    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
    expect(onWidthsChange).toHaveBeenLastCalledWith(
      { id: 160, name: 160 },
      expect.objectContaining({
        key: 'id',
        width: 160,
        previousWidth: 120,
        delta: 40,
      }),
    )
    expect(onResizeEnd).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'id', width: 160 }),
    )
    const resizeInfo = onResizeEnd.mock.calls[0][0]
    expect(resizeInfo.column).toEqual(
      expect.objectContaining({ key: 'id', title: 'ID', width: 120 }),
    )
    expect(resizeInfo.column).not.toHaveProperty(
      'RC_TABLE_INTERNAL_COLUMN_RESIZE_META',
    )
  })

  it('paints column width during drag and commits the width map on pointerup', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const onResize = vi.fn()
    const onWidthsChange = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{
          defaultWidths: { id: 120, name: 160 },
          onResize,
          onWidthsChange,
        }}
        columns={columns}
        dataSource={data}
      />,
    )

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
    expect(onResize).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'id', width: 160 }),
    )
    expect(onWidthsChange).not.toHaveBeenCalled()

    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })

    expect(onWidthsChange).toHaveBeenCalledWith(
      { id: 160, name: 160 },
      expect.objectContaining({ key: 'id', width: 160 }),
    )
    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
  })

  it('keeps the dragged width when onResize rerenders the table', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    function Demo() {
      const [, setLiveWidth] = React.useState(0)
      return (
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{
            defaultWidths: { id: 120, name: 160 },
            onResize: ({ width }) => setLiveWidth(width),
          }}
          columns={columns}
          dataSource={data}
        />
      )
    }

    const { container } = render(<Demo />)
    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
  })

  it('removes the resize filler during drag when columns overflow the viewport', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{ defaultWidths: { id: 120, name: 160 } }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 430, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    expect(container.querySelector('.ant-table-cell-resize-filler')).toBeNull()
    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(2)
    expect(container.querySelector<HTMLElement>('.ant-table')?.classList.contains(
      'ant-table-scroll-horizontal',
    )).toBe(true)
  })

  it('updates the fixed header columns during drag and leaves the scrollbar gutter', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })
    mockScrollbarProbe()

    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        scroll={{ y: 120 }}
        columnResize={{ defaultWidths: { id: 120, name: 160 } }}
        columns={columns}
        dataSource={data}
      />,
    )

    const headerCols = () =>
      container.querySelectorAll<HTMLElement>('.ant-table-header col')
    const bodyCols = () =>
      container.querySelectorAll<HTMLElement>('.ant-table-body col')
    const scrollbarWidth = headerCols()[headerCols().length - 1].style.width

    expect(headerCols().length).toBe(bodyCols().length + 1)
    expect(scrollbarWidth).not.toBe('')

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    expect(headerCols()[0].style.width).toBe('160px')
    expect(bodyCols()[0].style.width).toBe('160px')
    expect(headerCols()[headerCols().length - 1].style.width).toBe(scrollbarWidth)
  })

  it('does not rewrite a nested table while dragging a column', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{ defaultWidths: { id: 120, name: 160 } }}
        columns={[
          columns[0],
          {
            ...columns[1],
            render: () => (
              <table style={{ width: 80 }}>
                <colgroup>
                  <col style={{ width: 20 }} />
                  <col style={{ width: 20 }} />
                  <col style={{ width: 20 }} />
                </colgroup>
                <tbody>
                  <tr>
                    <td>a</td>
                    <td>b</td>
                    <td>c</td>
                  </tr>
                </tbody>
              </table>
            ),
          },
        ]}
        dataSource={data}
      />,
    )

    const nestedTable = container.querySelector<HTMLTableElement>(
      '.ant-table-cell table',
    )!
    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    expect(nestedTable.style.width).toBe('80px')
    expect(
      Array.from(nestedTable.querySelectorAll('col')).map((col) => col.style.width),
    ).toEqual(['20px', '20px', '20px'])
  })

  it('keeps virtual body cells on the dragged width before pointerup', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const virtualData = Array.from({ length: 30 }, (_, index) => ({
      id: index + 1,
      name: `Row ${index + 1}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        virtual
        scroll={{ x: 280, y: 120 }}
        columnResize={{ defaultWidths: { id: 120, name: 160 } }}
        columns={columns}
        dataSource={virtualData}
      />,
    )

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      rafQueue.splice(0).forEach((callback) => callback(0))
    })

    const virtualCell = container.querySelector<HTMLElement>(
      '.ant-table-tbody-virtual .ant-table-row .ant-table-cell',
    )
    expect(virtualCell?.style.width).toBe('160px')
    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
  })

  it('does not emit resize callbacks when the handle is clicked without dragging', () => {
    const onResize = vi.fn()
    const onWidthsChange = vi.fn()
    const onResizeEnd = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{
          defaultWidths: { id: 120, name: 160 },
          onResize,
          onWidthsChange,
          onResizeEnd,
        }}
        columns={columns}
        dataSource={data}
      />,
    )

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 100, pointerId: 1 })

    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '120px',
    )
    expect(onResize).not.toHaveBeenCalled()
    expect(onWidthsChange).not.toHaveBeenCalled()
    expect(onResizeEnd).not.toHaveBeenCalled()
  })

  it('emits onResizeEnd after a drag even if pointerup repeats the last width', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const onResizeEnd = vi.fn()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{
          defaultWidths: { id: 120, name: 160 },
          onResizeEnd,
        }}
        columns={columns}
        dataSource={data}
      />,
    )

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      const callbacks = rafQueue.splice(0)
      callbacks.forEach((callback) => callback(0))
    })
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })

    expect(onResizeEnd).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'id', width: 160 }),
    )
  })

  it('emits onResizeEnd when controlled widths rerender before pointerup', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafQueue.push(callback)
      return rafQueue.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue[id - 1] = () => {}
    })

    const onResizeEnd = vi.fn()
    function Demo() {
      const [widths, setWidths] = React.useState<ColumnResizeWidths>({ id: 120, name: 160 })
      return (
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{
            widths,
            onWidthsChange: (next) => setWidths(next),
            onResizeEnd,
          }}
          columns={columns}
          dataSource={data}
        />
      )
    }

    const { container } = render(<Demo />)
    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    act(() => {
      const callbacks = rafQueue.splice(0)
      callbacks.forEach((callback) => callback(0))
    })
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })

    expect(onResizeEnd).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'id', width: 160 }),
    )
  })

  it('warns when a column has no stable key or dataIndex under columnResize', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize
        columns={[
          { title: 'No identity', width: 120 },
          { key: 'name', dataIndex: 'name', title: 'Name', width: 160 },
        ]}
        dataSource={data}
      />,
    )

    const headerCells = container.querySelectorAll('.ant-table-thead th')
    expect(headerCells[0].querySelector('.ant-table-cell-resize-handle')).toBeNull()
    expect(headerCells[1].querySelector('.ant-table-cell-resize-handle')).not.toBeNull()
    expect(
      errorSpy.mock.calls.some((args) =>
        args.some((arg) =>
          String(arg).includes(
            'stable `key` or stringifiable `dataIndex`',
          ),
        ),
      ),
    ).toBe(true)
    errorSpy.mockRestore()
  })

  it('inverts column resize drag delta under RTL', () => {
    const onWidthsChange = vi.fn()
    const { container } = render(
      <ConfigProvider direction="rtl">
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{
            defaultWidths: { id: 120, name: 160 },
            onWidthsChange,
          }}
          columns={columns}
          dataSource={data}
        />
      </ConfigProvider>,
    )

    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!
    fireEvent.pointerDown(handle, { clientX: 140, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 100, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 100, pointerId: 1 })

    expect(container.querySelectorAll<HTMLElement>('col')[0].style.width).toBe(
      '160px',
    )
    expect(onWidthsChange).toHaveBeenLastCalledWith(
      { id: 160, name: 160 },
      expect.objectContaining({
        key: 'id',
        width: 160,
        previousWidth: 120,
        delta: 40,
      }),
    )
  })

  it('keeps Shuzhi fixed-holder sizing and omits empty scrollbar columns', () => {
    const offsetWidth = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function getOffsetWidth(this: HTMLElement) {
        return this.classList.contains('ant-table-body') ? 600 : 150
      })
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function getClientWidth(this: HTMLElement) {
        return this.classList.contains('ant-table-body') ? 583 : 150
      })

    const resized = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize
        scroll={{ y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(
      resized.container.querySelector<HTMLElement>('.ant-table-header table')?.style.minWidth,
    ).toBe('')
    expect(
      resized.container.querySelector<HTMLElement>('.ant-table-body table')?.style.minWidth,
    ).toBe('100%')
    resized.unmount()

    const empty = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={[]}
      />,
    )

    expect(empty.container.querySelector('.ant-table-header .ant-table-cell-scrollbar')).toBeNull()
    offsetWidth.mockRestore()
    clientWidth.mockRestore()
  })

  it('passes height to semantic callbacks and applies it to the root', () => {
    const classNames = vi.fn(({ props }: { props: { height?: React.CSSProperties['height'] } }) => ({
      root: props.height === undefined ? 'natural-height' : 'explicit-height',
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        height="calc(100% - 24px)"
        classNames={classNames}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(classNames).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({ height: 'calc(100% - 24px)' }),
      }),
    )
    expect(container.querySelector<HTMLElement>('.explicit-height')?.style.height).toBe(
      'calc(100% - 24px)',
    )
  })

  it('keeps controlled Shuzhi widths authoritative', () => {
    const ControlledTable = () => {
      const [widths, setWidths] = React.useState({ id: 120, name: 160 })

      return (
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{
            widths,
            onWidthsChange: () => setWidths({ id: 200, name: 180 }),
          }}
          columns={columns}
          dataSource={data}
        />
      )
    }

    const { container } = render(<ControlledTable />)
    const handle = container.querySelector<HTMLElement>(
      '.ant-table-cell-resize-handle',
    )!

    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })

    const cols = container.querySelectorAll<HTMLElement>('col')
    expect(cols[0].style.width).toBe('200px')
    expect(cols[1].style.width).toBe('180px')
  })

  it('does not expose resize handles for unstable positional keys', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize
        columns={[
          { title: 'Computed', render: (_, record) => record.name },
          { title: 'Name', dataIndex: 'name' },
        ]}
        dataSource={data}
      />,
    )

    expect(
      container.querySelectorAll('.ant-table-cell-resize-handle'),
    ).toHaveLength(1)
  })

  it('highlights the row when the resize filler is hovered or clicked', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        rowHighlight
        columnResize={{ defaultWidths: { id: 120, name: 80 } }}
        columns={[
          { dataIndex: 'id', title: 'ID' },
          {
            dataIndex: 'name',
            title: 'Name',
            fixed: 'right',
            resizable: false,
          },
        ]}
        dataSource={data}
      />,
    )
    const filler = container.querySelector<HTMLElement>(
      '.ant-table-tbody .ant-table-cell-resize-filler',
    )!
    const row = filler.closest('tr')!

    fireEvent.mouseEnter(filler)
    expect(filler.classList.contains('ant-table-cell-row-hover')).toBe(true)
    expect(row.querySelectorAll('.ant-table-cell-row-hover').length).toBeGreaterThan(1)

    fireEvent.click(filler)
    expect(row.classList.contains('ant-table-row-current')).toBe(true)

    const css = Array.from(document.querySelectorAll('style'))
      .map((node) => node.textContent ?? '')
      .join('\n')
    const fillerRule = css.match(/\.ant-table-cell-resize-filler\{[^}]*\}/)?.[0] ?? ''
    expect(fillerRule).not.toContain('pointer-events')
  })

  it('inserts the resize filler before a fixed-end column', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{ defaultWidths: { id: 120, name: 80 } }}
        columns={[
          { dataIndex: 'id', title: 'ID' },
          {
            dataIndex: 'name',
            title: 'Name',
            fixed: 'right',
            resizable: false,
          },
        ]}
        dataSource={data}
      />,
    )

    const cols = container.querySelectorAll<HTMLElement>('col')
    expect(cols).toHaveLength(3)
    expect(cols[0].style.width).toBe('120px')
    expect(cols[1].style.width).toBe('400px')
    expect(cols[2].style.width).toBe('80px')
    expect(
      container.querySelectorAll('.ant-table-cell-resize-filler'),
    ).toHaveLength(3)
  })

  it('keeps the column resize filler when an ancestor is display none', async () => {
    const { container, rerender } = render(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)
    expect(container.querySelector<HTMLElement>('col:nth-child(3)')?.style.width).toBe(
      '320px',
    )

    rerender(
      <div style={{ display: 'none' }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    const table = container.querySelector<HTMLElement>('.ant-table')
    const content = container.querySelector<HTMLElement>('.ant-table-content')
    setElementSize(table, 'offsetWidth', 0)
    setElementSize(content, 'offsetWidth', 0)
    setElementSize(content, 'clientWidth', 0)
    mockTableBoxWidth(0)
    await flushObservedTableResize(container)

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)
    expect(container.querySelector<HTMLElement>('col:nth-child(3)')?.style.width).toBe(
      '320px',
    )
  })

  it('applies the post-hide viewport in the same update after the table is shown again', async () => {
    const { container, rerender } = render(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    rerender(
      <div style={{ display: 'none' }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )
    mockTableBoxWidth(0)
    await flushObservedTableResize(container)

    rerender(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )
    mockTableBoxWidth(800)
    const table = container.querySelector<HTMLElement>('.ant-table')
    const content = container.querySelector<HTMLElement>('.ant-table-content')
    setElementSize(table, 'offsetWidth', 800)
    setElementSize(content, 'offsetWidth', 800)
    setElementSize(content, 'clientWidth', 800)
    await flushObservedTableResize(container)

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)
    expect(container.querySelector<HTMLElement>('col:nth-child(3)')?.style.width).toBe(
      '520px',
    )
  })

  it('applies a new viewport after hide even if no hidden resize event was delivered', async () => {
    const { container, rerender } = render(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    rerender(
      <div style={{ display: 'none' }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    rerender(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )
    mockTableBoxWidth(800)
    const table = container.querySelector<HTMLElement>('.ant-table')
    const content = container.querySelector<HTMLElement>('.ant-table-content')
    setElementSize(table, 'offsetWidth', 800)
    setElementSize(content, 'offsetWidth', 800)
    setElementSize(content, 'clientWidth', 800)
    await flushObservedTableResize(container)

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)
    expect(container.querySelector<HTMLElement>('col:nth-child(3)')?.style.width).toBe(
      '520px',
    )
  })

  it('applies a new viewport after ancestor display is restored without a resize event', async () => {
    const { container, rerender } = render(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    rerender(
      <div style={{ display: 'none' }}>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    mockTableBoxWidth(800)
    const table = container.querySelector<HTMLElement>('.ant-table')
    const content = container.querySelector<HTMLElement>('.ant-table-content')
    setElementSize(table, 'offsetWidth', 800)
    setElementSize(content, 'offsetWidth', 800)
    setElementSize(content, 'clientWidth', 800)

    rerender(
      <div>
        <Table<RowData>
          rowKey="id"
          pagination={false}
          columnResize={{ defaultWidths: { id: 120, name: 160 } }}
          columns={columns}
          dataSource={data}
        />
      </div>,
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)
    expect(container.querySelector<HTMLElement>('col:nth-child(3)')?.style.width).toBe(
      '520px',
    )
  })

  it('still removes the column resize filler when a visible viewport shrinks below the column sum', async () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize={{ defaultWidths: { id: 120, name: 160 } }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(3)

    mockTableBoxWidth(200)
    const table = container.querySelector<HTMLElement>('.ant-table')
    const content = container.querySelector<HTMLElement>('.ant-table-content')
    setElementSize(table, 'offsetWidth', 200)
    setElementSize(content, 'offsetWidth', 200)
    setElementSize(content, 'clientWidth', 200)
    await flushObservedTableResize(container)

    expect(container.querySelector('.ant-table-cell-resize-filler')).toBeNull()
    expect(container.querySelectorAll<HTMLElement>('col')).toHaveLength(2)
  })

  it('derives a non-virtual fill body height from the owned layout nodes', () => {
    vi.useFakeTimers()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height={480}
        columns={columns}
        dataSource={data}
        pagination={{ pageSize: 1 }}
      />,
    )

    const wrapper = container.querySelector('.ant-table-wrapper')
    const pagination = container.querySelector<HTMLElement>(
      '.ant-table-pagination',
    )!

    setElementSize(wrapper, 'clientHeight', 480)
    setElementSize(pagination, 'offsetHeight', 40)
    pagination.style.marginTop = '16px'
    pagination.style.marginBottom = '16px'

    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const header = container.querySelector('.ant-table-header')
    setElementSize(header, 'offsetHeight', 56)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const body = container.querySelector<HTMLElement>('.ant-table-body')
    expect(wrapper?.classList.contains('ant-table-wrapper-fill')).toBe(true)
    expect((wrapper as HTMLElement | null)?.style.height).toBe('480px')
    expect(container.querySelector('.ant-table')?.classList.contains('ant-table-fill')).toBe(true)
    expect(body?.style.height).toBe('352px')
  })

  it.each([
    { name: 'empty', rows: [], virtual: false },
    { name: 'populated', rows: data, virtual: false },
    { name: 'virtual', rows: data, virtual: true },
  ])('counts the fixed bottom summary once in a $name fill table', ({ rows, virtual }) => {
    vi.useFakeTimers()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height={480}
        virtual={virtual}
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ x: 600 }}
        summary={() => (
          <Table.Summary fixed="bottom">
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )

    const wrapper = container.querySelector('.ant-table-wrapper')
    setElementSize(wrapper, 'clientHeight', 480)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const header = container.querySelector('.ant-table-header')
    const summaryHolder = container.querySelector('div.ant-table-summary')
    const summary = container.querySelector('tfoot.ant-table-summary')
    setElementSize(header, 'offsetHeight', 56)
    setElementSize(summaryHolder, 'offsetHeight', 44)
    setElementSize(summary, 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const body = container.querySelector<HTMLElement>(
      virtual ? '.ant-table-tbody-virtual-holder' : '.ant-table-body',
    )
    expect(body?.style.height).toBe('380px')
    expect(body?.contains(summary)).toBe(false)

    setElementSize(summaryHolder, 'offsetHeight', 80)
    setElementSize(summary, 'offsetHeight', 80)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())
    expect(body?.style.height).toBe('344px')
  })

  it('counts a top fixed summary as part of the fill header', () => {
    vi.useFakeTimers()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height={480}
        columns={columns}
        dataSource={[]}
        pagination={false}
        summary={() => (
          <Table.Summary fixed="top">
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )

    setElementSize(container.querySelector('.ant-table-wrapper'), 'clientHeight', 480)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const header = container.querySelector('.ant-table-header')
    const summary = container.querySelector('tfoot.ant-table-summary')
    expect(header?.contains(summary)).toBe(true)
    setElementSize(header, 'offsetHeight', 100)
    setElementSize(summary, 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())
    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.height).toBe('380px')
  })

  it('keeps an ordinary summary inside the fill body without deducting its height', () => {
    vi.useFakeTimers()
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height={480}
        columns={columns}
        dataSource={[]}
        pagination={false}
        summary={() => (
          <Table.Summary>
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />,
    )

    setElementSize(container.querySelector('.ant-table-wrapper'), 'clientHeight', 480)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const summary = container.querySelector('tfoot.ant-table-summary')
    setElementSize(container.querySelector('.ant-table-header'), 'offsetHeight', 56)
    setElementSize(summary, 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const body = container.querySelector<HTMLElement>('.ant-table-body')
    expect(body?.contains(summary)).toBe(true)
    expect(body?.style.height).toBe('424px')
  })

  it('preserves other fill regions with a custom prefix and a nested summary table', () => {
    vi.useFakeTimers()
    const summaryRow = (
      <Table.Summary.Row>
        <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
      </Table.Summary.Row>
    )
    const { container } = render(
      <ConfigProvider prefixCls="custom">
        <Table<RowData>
          rowKey="id"
          height={600}
          columns={columns}
          dataSource={data}
          pagination={{ pageSize: 1 }}
          title={() => 'Title'}
          footer={() => 'Footer'}
          summary={() => (
            <Table.Summary fixed="bottom">
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={2}>
                  <Table<RowData>
                    rowKey="id"
                    columns={columns}
                    dataSource={data}
                    pagination={false}
                    summary={() => <Table.Summary>{summaryRow}</Table.Summary>}
                  />
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      </ConfigProvider>,
    )

    const wrapper = container.querySelector('.custom-table-wrapper')
    setElementSize(wrapper, 'clientHeight', 600)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    setElementSize(container.querySelector('.custom-table-title'), 'offsetHeight', 32)
    setElementSize(container.querySelector('.custom-table-header'), 'offsetHeight', 56)
    setElementSize(container.querySelector('.custom-table-footer'), 'offsetHeight', 40)
    const pagination = container.querySelector<HTMLElement>('.custom-table-pagination')!
    setElementSize(pagination, 'offsetHeight', 32)
    pagination.style.marginBlock = '0'
    pagination.style.marginTop = '10px'
    pagination.style.marginBottom = '10px'
    setElementSize(container.querySelector('div.custom-table-summary'), 'offsetHeight', 120)
    const summaries = container.querySelectorAll('tfoot.custom-table-summary')
    expect(summaries).toHaveLength(2)
    setElementSize(summaries[0], 'offsetHeight', 120)
    setElementSize(summaries[1], 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    expect(container.querySelector<HTMLElement>('.custom-table-body')?.style.height).toBe('300px')
  })

  it('recalculates fill height when a bottom summary becomes ordinary or is removed', () => {
    vi.useFakeTimers()
    const summary = (fixed: boolean) => (
      <Table.Summary fixed={fixed}>
        <Table.Summary.Row>
          <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
        </Table.Summary.Row>
      </Table.Summary>
    )
    const table = (fixed: boolean, showSummary = true) => (
      <Table<RowData>
        rowKey="id"
        height={480}
        columns={columns}
        dataSource={[]}
        pagination={false}
        showHeader={false}
        summary={showSummary ? () => summary(fixed) : undefined}
      />
    )
    const { container, rerender } = render(table(true))
    setElementSize(container.querySelector('.ant-table-wrapper'), 'clientHeight', 480)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    setElementSize(container.querySelector('div.ant-table-summary'), 'offsetHeight', 44)
    setElementSize(container.querySelector('tfoot.ant-table-summary'), 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())
    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.height).toBe('436px')

    rerender(table(false))
    setElementSize(container.querySelector('tfoot.ant-table-summary'), 'offsetHeight', 44)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())
    const body = container.querySelector<HTMLElement>('.ant-table-body')
    expect(body?.contains(container.querySelector('tfoot.ant-table-summary'))).toBe(true)
    expect(body?.style.height).toBe('480px')

    rerender(table(false, false))
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())
    expect(container.querySelector('.ant-table-summary')).toBeNull()
    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.height).toBe('480px')
  })

  it('passes the measured fill height to rc-table VirtualList', () => {
    vi.useFakeTimers()
    const virtualData = Array.from({ length: 100 }, (_, index) => ({
      id: index,
      name: `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height="100%"
        virtual
        columns={columns}
        dataSource={virtualData}
        pagination={false}
        scroll={{ x: 600 }}
      />,
    )

    const wrapper = container.querySelector('.ant-table-wrapper')
    expect((wrapper as HTMLElement | null)?.style.height).toBe('100%')
    setElementSize(wrapper, 'clientHeight', 320)

    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const header = container.querySelector('.ant-table-header')
    setElementSize(header, 'offsetHeight', 56)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    expect(
      container.querySelector<HTMLElement>('.ant-table-tbody-virtual-holder')
        ?.style
        .height,
    ).toBe('264px')
  })

  it('does not fall back to a 500px virtual body before fill height is measured', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const virtualData = Array.from({ length: 100 }, (_, index) => ({
      id: index,
      name: `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height="100%"
        virtual
        columns={columns}
        dataSource={virtualData}
        pagination={false}
        scroll={{ x: 600 }}
      />,
    )

    const holder = container.querySelector<HTMLElement>(
      '.ant-table-tbody-virtual-holder',
    )

    expect(holder).not.toBeNull()
    expect(holder?.style.height).not.toBe('500px')
    expect(
      errorSpy.mock.calls
        .flat()
        .map((item) => String(item))
        .join('\n'),
    ).not.toContain('`scroll.y` in virtual table must be number')
  })

  it('keeps the last valid fill height when the root collapses to 0', () => {
    vi.useFakeTimers()
    const virtualData = Array.from({ length: 100 }, (_, index) => ({
      id: index,
      name: `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        height={320}
        virtual
        columns={columns}
        dataSource={virtualData}
        pagination={false}
        scroll={{ x: 600 }}
      />,
    )

    const wrapper = container.querySelector('.ant-table-wrapper')
    setElementSize(wrapper, 'clientHeight', 320)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const header = container.querySelector('.ant-table-header')
    setElementSize(header, 'offsetHeight', 56)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    const holder = container.querySelector<HTMLElement>(
      '.ant-table-tbody-virtual-holder',
    )!
    expect(holder.style.height).toBe('264px')

    setElementSize(wrapper, 'clientHeight', 0)
    flushResizeObservers()
    act(() => vi.runOnlyPendingTimers())

    expect(holder.style.height).toBe('264px')
  })

  it('uses the AntD 6.6.4 native body for non-virtual scrolling', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    const body = container.querySelector<HTMLElement>('.ant-table-body')!

    expect(container.querySelector('.ant-table-body-scroll-area')).toBeNull()
    expect(container.querySelector('.ant-scroll-area')).toBeNull()
    expect(body.parentElement?.classList.contains('ant-table-container')).toBe(true)
    expect(body.style.overflowX).toBe('auto')
    expect(body.style.overflowY).toBe('scroll')
    expect(body.style.maxHeight).toBe('120px')
  })

  it('uses the measured thin scrollbar for the native body and header gutter', () => {
    mockScrollbarProbe()

    const { container, rerender } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    const body = () => container.querySelector<HTMLElement>('.ant-table-body')!

    expect(body().style.scrollbarWidth).toBe('')
    expect(container.querySelectorAll('.ant-table-cell-scrollbar')).toHaveLength(1)

    rerender(
      <Table<RowData>
        thinScrollbar
        rowKey="id"
        pagination={false}
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(body().style.scrollbarWidth).toBe('thin')
    expect(container.querySelectorAll('.ant-table-cell-scrollbar')).toHaveLength(1)
  })

  it('thins the horizontal scrollbar on the native content node', () => {
    const { container } = render(
      <Table<RowData>
        thinScrollbar
        rowKey="id"
        pagination={false}
        scroll={{ x: 600 }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(container.querySelector<HTMLElement>('.ant-table-content')?.style.scrollbarWidth).toBe(
      'thin',
    )
    expect(container.querySelector('.ant-table-body')).toBeNull()
  })

  it('sizes the sticky horizontal bar from the measured thin scrollbar', async () => {
    mockScrollbarProbe()
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function getOffsetHeight(
      this: HTMLElement,
    ) {
      if (this.id.startsWith('rc-scrollbar-measure-')) {
        return 100
      }
      return this.classList.contains('ant-table-body') ? 4000 : 40
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function getScrollWidth(
      this: HTMLElement,
    ) {
      return this.classList.contains('ant-table-body') ? 800 : 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function getClientWidth(
      this: HTMLElement,
    ) {
      if (this.id.startsWith('rc-scrollbar-measure-')) {
        return this.style.scrollbarWidth === 'thin' ? 92 : 83
      }
      return this.classList.contains('ant-table-body') ? 200 : 150
    })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getRect(
      this: HTMLElement,
    ) {
      if (this.classList.contains('ant-table-body')) {
        return {
          x: 0,
          y: 100,
          width: 600,
          height: 4000,
          top: 100,
          left: 0,
          right: 600,
          bottom: 4100,
          toJSON: () => ({}),
        }
      }
      return {
        x: 0,
        y: 0,
        width: 150,
        height: 40,
        top: 0,
        left: 0,
        right: 150,
        bottom: 40,
        toJSON: () => ({}),
      }
    })

    const { container, rerender } = render(
      <Table<RowData>
        sticky
        rowKey="id"
        pagination={false}
        scroll={{ x: 800, y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    const flushFrame = async () => {
      await act(async () => {
        await new Promise((resolve) => {
          requestAnimationFrame(() => resolve(undefined))
        })
      })
    }

    await flushFrame()

    const track = () => container.querySelector<HTMLElement>('.ant-table-sticky-scroll')
    const thumb = () => container.querySelector<HTMLElement>('.ant-table-sticky-scroll-bar')

    expect(track()?.style.getPropertyPriority('height')).toBe('')

    rerender(
      <Table<RowData>
        thinScrollbar
        sticky
        rowKey="id"
        pagination={false}
        scroll={{ x: 800, y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )
    await flushFrame()

    expect(track()?.style.height).toBe('8px')
    expect(track()?.style.getPropertyPriority('height')).toBe('important')
    expect(thumb()?.style.height).toBe('8px')
  })

  it('keeps column resize on the same measured gutter as a normal thin table', () => {
    mockScrollbarProbe()

    const { container, rerender } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        columnResize
        scroll={{ y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    const gutterWidth = () => {
      const cols = container.querySelectorAll<HTMLElement>('.ant-table-header col')
      return cols[cols.length - 1]?.style.width
    }

    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.scrollbarWidth).toBe('')
    expect(gutterWidth()).toBe('17px')

    rerender(
      <Table<RowData>
        thinScrollbar
        rowKey="id"
        pagination={false}
        columnResize
        scroll={{ y: 120 }}
        columns={columns}
        dataSource={data}
      />,
    )

    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.scrollbarWidth).toBe(
      'thin',
    )
    expect(gutterWidth()).toBe('8px')
  })

  it('ignores thinScrollbar on virtual tables', () => {
    const virtualData = Array.from({ length: 20 }, (_, index) => ({
      id: index,
      name: `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        thinScrollbar
        virtual
        rowKey="id"
        pagination={false}
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={virtualData}
      />,
    )

    const holder = container.querySelector<HTMLElement>('.ant-table-tbody-virtual-holder')
    expect(holder).not.toBeNull()
    expect(holder?.style.scrollbarWidth ?? '').toBe('')
    expect(container.querySelector('.ant-table-cell-scrollbar')).toBeNull()
    expect(container.querySelector<HTMLElement>('.ant-table-body')?.style.scrollbarWidth ?? '').toBe(
      '',
    )
    expect(
      container.querySelector<HTMLElement>('.ant-table-tbody-virtual-scrollbar')?.style.scrollbarWidth ??
        '',
    ).toBe('')
  })

  it('keeps column resize and row highlight on the native AntD content node', () => {
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        bordered
        pagination={false}
        columnResize
        rowHighlight
        columns={columns}
        dataSource={data}
      />,
    )

    const content = container.querySelector<HTMLElement>('.ant-table-content')!
    const bodyCell = content.querySelector<HTMLElement>('.ant-table-tbody td')!
    const highlightedRow = content.querySelector<HTMLElement>('[data-row-key="1"]')!

    expect(container.querySelector('.ant-table-content-scroll-area')).toBeNull()
    expect(content.parentElement?.classList.contains('ant-table-container')).toBe(true)
    expect(content.style.overflowX).toBe('auto')
    expect(content.querySelector('table')?.style.minWidth).toBe('100%')
    expect(bodyCell.classList.contains('ant-table-cell')).toBe(true)
    expect(container.querySelector('.ant-table-cell-resize-handle')).not.toBeNull()
    fireEvent.click(highlightedRow)
    expect(highlightedRow.classList.contains('ant-table-row-current')).toBe(true)
  })

  it('keeps virtual tables on rc-table 1.11.1 VirtualList semantics', () => {
    const virtualData = Array.from({ length: 100 }, (_, index) => ({
      id: index,
      name: `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        virtual
        scroll={{ x: 600, y: 120 }}
        columns={columns}
        dataSource={virtualData}
      />,
    )

    expect(container.querySelector('.ant-table-tbody-virtual')).not.toBeNull()
    expect(
      container.querySelector('.ant-table-content-scroll-area'),
    ).toBeNull()
    expect(container.querySelectorAll('.ant-table-row').length).toBeLessThan(
      virtualData.length,
    )
  })

  it('keeps virtual rowSpan origins mounted outside the visible range', () => {
    const virtualData = Array.from({ length: 30 }, (_, index) => ({
      id: index,
      name: index === 0 ? 'Merged group' : `Row ${index}`,
    }))
    const { container } = render(
      <Table<RowData>
        rowKey="id"
        pagination={false}
        virtual
        scroll={{ x: 240, y: 120 }}
        columns={[
          {
            key: 'name',
            dataIndex: 'name',
            title: 'Name',
            width: 240,
            onCell: (_, index) => ({
              rowSpan: index === 0 ? 10 : index! < 10 ? 0 : 1,
            }),
          },
        ]}
        dataSource={virtualData}
      />,
    )

    const holder = container.querySelector<HTMLElement>(
      '.ant-table-tbody-virtual-holder',
    )!
    act(() => {
      holder.scrollTop = 240
      fireEvent.scroll(holder)
    })

    expect(container.querySelector('.ant-table-tbody-virtual')).not.toBeNull()
    expect(container.textContent).toContain('Merged group')
  })
})

describe('Table shadow boundaries', () => {
  // jsdom has no layout engine; assert on the actual emitted pseudo-element CSS.
  // Browser geometry is covered by the overflow regression fixture.
  for (const size of ['large', 'medium', 'small'] as const) {
    for (const dark of [false, true]) {
      for (const lineWidth of [0, 1, 3]) {
        it(`contains container shadows: ${size}, dark=${dark}, lineWidth=${lineWidth}`, () => {
          const cache = createCache()
          render(
            <StyleProvider cache={cache}>
              <ConfigProvider theme={{
                algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
                token: { lineWidth },
              }}
              >
                <Table
                  size={size}
                  pagination={false}
                  columns={[{ dataIndex: 'name', title: 'Name' }]}
                  dataSource={[{ key: 1, name: 'Alpha' }, { key: 2, name: 'Beta' }]}
                />
              </ConfigProvider>
            </StyleProvider>,
          )

          const rules = [...extractStyle(cache, { plain: true }).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
          const containerShadow = rules.find(([, selector, declarations]) =>
            selector.includes('.ant-table-container:before') &&
            selector.includes('.ant-table-container:after') &&
            declarations.includes('position:absolute'),
          )
          expect(containerShadow).toBeDefined()
          expect(containerShadow![2]).toMatch(/(?:^|;)bottom:0(?:px)?;/)

          // The negative inset is still needed to bridge fixed cells' bottom borders.
          const cellShadow = rules.find(([, selector, declarations]) =>
            selector.includes('.ant-table-cell-fix:after') &&
            declarations.includes('position:absolute'),
          )
          expect(cellShadow).toBeDefined()
          expect(cellShadow![2]).toMatch(/bottom:calc\([^;]*\* -1\);/)
        })
      }
    }
  }
})
