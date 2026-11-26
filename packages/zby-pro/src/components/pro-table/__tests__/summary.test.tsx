// @vitest-environment jsdom

import * as React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Table } from '@zby/ui'
import { ZbyIntlProvider } from '@zby/intl'
import { ProTable, createProTableController } from '..'
import type { ProTableColumnsType, ProTableRef, ProTableSummaryContext, ProTableViewSnapshot } from '..'
import type { ProViewManagementAdapter, ProViewManagementStorageState } from '../../pro-view-management'
import { zbyProIntlResources } from '../../../locale/intl-resources'
import { TableRegion } from '../table-region/TableRegion'
import { createProTableViewStore } from '../store'
import { buildColumnDefinitions } from '../utils'

type Row = { id: string; supplier: string; currency: string; due: number; paid: number }
const rows: Row[] = [{ id: '1', supplier: 'A', currency: 'CNY', due: 100, paid: 30 }]
const columns: ProTableColumnsType<Row> = [
  { key: 'supplier', dataIndex: 'supplier', title: '供应商', width: 120 },
  { key: 'currency', dataIndex: 'currency', title: '币种', width: 80 },
  { key: 'due', dataIndex: 'due', title: '应结算金额', width: 120 },
  { key: 'paid', dataIndex: 'paid', title: '已结算金额', width: 120 },
]
const matchMedia = window.matchMedia
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    media,
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  }))
})
afterEach(cleanup)
afterAll(() => {
  vi.unstubAllGlobals()
  window.matchMedia = matchMedia
})

function summary(data: readonly Row[], context: ProTableSummaryContext<Row>) {
  return (
    <Table.Summary fixed>
      <Table.Summary.Row>
        {context.columns.map((column) => (
          <Table.Summary.Cell key={column.key} index={column.index} align={column.align}>
            {column.type !== 'data' ? '' : column.dataIndex === 'supplier' ? '本页合计'
              : column.dataIndex === 'due' ? data.reduce((total, row) => total + row.due, 0)
                : column.dataIndex === 'paid' ? data.reduce((total, row) => total + row.paid, 0) : ''}
          </Table.Summary.Cell>
        ))}
      </Table.Summary.Row>
    </Table.Summary>
  )
}
function wrap(child: React.ReactNode) {
  return <ZbyIntlProvider locale="zh-CN" resources={zbyProIntlResources}>{child}</ZbyIntlProvider>
}
function footer(container: HTMLElement) {
  return Array.from(container.querySelectorAll('tfoot td')).map((cell) => cell.textContent)
}

describe('ProTable summary display columns', () => {
  it('tracks hidden, restored, reordered, fixed and resized preferences without losing first-column totals', () => {
    const controller = createProTableController<Row, Record<string, unknown>>({ rowKey: 'id' })
    controller.setDataSource(rows)
    const store = createProTableViewStore()
    store.getState().setColumnsReady(true)
    const preferences = columns.map((column, order) => ({ key: String(column.key), order, visible: true }))
    store.getState().setMergedColumnsPreferences(preferences)
    let context: ProTableSummaryContext<Row> | undefined
    const spy = vi.fn((data: readonly Row[], next: ProTableSummaryContext<Row>) => {
      context = next
      return summary(data, next)
    })
    const props = {
      controller,
      columns,
      columnDefinitions: buildColumnDefinitions(columns),
      columnsStateEnabled: true,
      columnResize: false as const,
      columnResizeDefaultPersist: false,
      viewStore: store,
      heightMode: 'content' as const,
      prefixCls: 'ant-pro-table',
      pagination: false as const,
      scroll: { x: 1000, y: 200 },
      tableProps: { summary: spy },
    }
    const mounted = render(wrap(<TableRegion {...props} />))
    expect(footer(mounted.container)).toEqual(['本页合计', '', '100', '30'])
    const initialContext = context
    act(() => controller.setDataSource([...rows]))
    expect(context).toBe(initialContext)
    act(() => store.getState().setMergedColumnsPreferences(preferences.map((item) => ({ ...item, visible: item.key !== 'currency' }))))
    expect(footer(mounted.container)).toEqual(['本页合计', '100', '30'])
    act(() => store.getState().setMergedColumnsPreferences(preferences.map((item) => ({ ...item, visible: item.key !== 'due' }))))
    expect(footer(mounted.container)).toEqual(['本页合计', '', '30'])
    act(() => store.getState().setMergedColumnsPreferences(preferences))
    expect(footer(mounted.container)).toEqual(['本页合计', '', '100', '30'])
    act(() => store.getState().setMergedColumnsPreferences(preferences.map((item) => ({
      ...item,
      order: ['paid', 'due', 'supplier', 'currency'].indexOf(item.key),
    }))))
    expect(footer(mounted.container)).toEqual(['30', '100', '本页合计', ''])
    act(() => store.getState().setMergedColumnsPreferences(preferences.map((item) => ({
      ...item,
      pin: item.key === 'paid' ? 'left' : item.key === 'due' ? 'right' : null,
    }))))
    expect(footer(mounted.container)).toEqual(['30', '本页合计', '', '100'])
    expect(mounted.container.querySelector('tfoot td')?.className).toContain('fix-start')
    mounted.rerender(wrap(<TableRegion {...props} rowSelection={{ fixed: true }} />))
    expect(footer(mounted.container)).toEqual(['', '30', '本页合计', '', '100'])
    mounted.rerender(wrap(<TableRegion {...props} />))
    expect(footer(mounted.container)).toEqual(['30', '本页合计', '', '100'])
    mounted.rerender(wrap(<TableRegion {...props} columnResize={{ widths: { paid: 240 } }} />))
    expect(context?.leafColumns.find((column) => column.dataIndex === 'paid')?.width).toBe(240)
    expect(Array.from(mounted.container.querySelectorAll('col')).some((col) => col.style.width === '240px')).toBe(true)
  })

  it('preserves custom system-column positions through normalization and grouped leaves', async () => {
    let context: ProTableSummaryContext<Row> | undefined
    const { container, rerender } = render(wrap(
      <ProTable<Row>
        controllerConfig={{ rowKey: 'id' }}
        columnResize={false}
        pagination={false}
        columns={[columns[0], Table.SELECTION_COLUMN, Table.EXPAND_COLUMN, { title: '金额', children: [columns[2], columns[3]] }]}
        rowSelection={{ fixed: true }}
        expandable={{ expandedRowRender: () => 'details' }}
        summary={(data, next) => {
          context = next
          return summary(data, next)
        }}
      />,
    ))
    await waitFor(() => expect(context?.columns.map((column) => column.type)).toEqual(['data', 'selection', 'expand', 'data', 'data']))
    expect(context?.columns.map((column) => column.index)).toEqual([0, 1, 2, 3, 4])
    expect(context?.leafColumns.map((column) => column.dataIndex)).toEqual(['supplier', 'due', 'paid'])
    expect(footer(container)).toEqual(['本页合计', '', '', '0', '0'])
    rerender(wrap(
      <ProTable<Row>
        columns={columns}
        pagination={false}
        columnResize={false}
        summary={(data) => <Table.Summary.Row><Table.Summary.Cell index={0}>{data.length}</Table.Summary.Cell></Table.Summary.Row>}
      />,
    ))
    expect(footer(container)).toEqual(['0'])
  })

  it('applies column settings, saves a view, and restores the saved summary mapping', async () => {
    const controller = createProTableController<Row, Record<string, unknown>>({ rowKey: 'id' })
    controller.setDataSource(rows)
    const ref = React.createRef<ProTableRef<Row, Record<string, unknown>, unknown>>()
    let storage: ProViewManagementStorageState<ProTableViewSnapshot> = { views: [], activeViewId: undefined }
    const adapter: ProViewManagementAdapter<ProTableViewSnapshot> = {
      load: vi.fn(async () => storage),
      update: vi.fn(async (_id, recipe) => { storage = recipe(storage) }),
    }
    const { container } = render(wrap(
      <ProTable<Row>
        ref={ref}
        controller={controller}
        columns={columns}
        toolbar
        views={{ adapter }}
        columnResize={false}
        pagination={false}
        summary={summary}
      />,
    ))
    await waitFor(() => expect(footer(container)).toEqual(['本页合计', '', '100', '30']))
    fireEvent.click(screen.getByLabelText('设置'))
    fireEvent.click(await screen.findByRole('checkbox', { name: '币种' }))
    fireEvent.click(screen.getByRole('button', { name: '确定' }))
    await waitFor(() => expect(footer(container)).toEqual(['本页合计', '100', '30']))
    const actions = container.querySelector<HTMLButtonElement>('.ant-pro-view-management-actions button')
    if (!actions) throw new Error('Expected view save actions')
    fireEvent.click(actions)
    fireEvent.click(await screen.findByRole('menuitem', { name: '另存为' }))
    fireEvent.change(await screen.findByPlaceholderText('请输入视图名称'), { target: { value: '金额视图' } })
    fireEvent.click(screen.getByRole('button', { name: /创\s*建/ }))
    await waitFor(() => expect(storage.views).toHaveLength(1))
    expect(storage.views[0].snapshot.columnPreferences.find((item) => item.key === 'currency')?.visible).toBe(false)
    fireEvent.click(screen.getByLabelText('设置'))
    fireEvent.click(await screen.findByRole('checkbox', { name: '币种' }))
    fireEvent.click(screen.getByRole('button', { name: '确定' }))
    await waitFor(() => expect(footer(container)).toEqual(['本页合计', '', '100', '30']))
    await act(async () => ref.current?.restoreActiveView())
    expect(footer(container)).toEqual(['本页合计', '100', '30'])
  })

  it('restores a persisted view with reordered, hidden and fixed leaves on mount', async () => {
    const controller = createProTableController<Row, Record<string, unknown>>({ rowKey: 'id' })
    controller.setDataSource(rows)
    const snapshot: ProTableViewSnapshot = {
      query: {},
      sorter: null,
      filterPreferences: [],
      columnPreferences: [
        { key: 'supplier', visible: true, order: 2 },
        { key: 'currency', visible: false, order: 3 },
        { key: 'paid', visible: true, order: 0, pin: 'left' },
        { key: 'due', visible: true, order: 1, pin: 'right' },
      ],
    }
    const adapter: ProViewManagementAdapter<ProTableViewSnapshot> = {
      load: async () => ({ views: [{ id: 'saved', name: '金额视图', scope: 'custom', order: 0, snapshot }], activeViewId: 'saved' }),
      update: async () => undefined,
    }
    const { container } = render(wrap(
      <ProTable<Row>
        controller={controller}
        columns={columns}
        views={{ adapter, restoreOnMount: true }}
        columnResize={false}
        pagination={false}
        summary={summary}
      />,
    ))
    await waitFor(() => expect(footer(container)).toEqual(['30', '本页合计', '100']))
    const cells = container.querySelectorAll('tfoot td')
    expect(cells[0].className).toContain('fix-start')
    expect(cells[2].className).toContain('fix-end')
  })
})
