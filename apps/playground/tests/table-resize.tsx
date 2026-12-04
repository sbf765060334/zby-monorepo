import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ConfigProvider } from 'antd'
import { Table } from '@zby/ui'
import type { TableSummaryContext } from '@zby/ui'
import { ProTable, createProTableController } from '@zby/pro'
import { ZbyIntlProvider } from '@zby/intl'
import { zbyProIntlResources } from '../../../packages/zby-pro/src/locale/intl-resources'

type Row = { id: number; name: string }
type Options = {
  width: number
  height: number
  count: number
  size: 'large' | 'small'
  thin: boolean
  wide: boolean
  pro: boolean
  fixed: boolean
}

declare global {
  interface Window {
    tableResizeHarness: {
      update: (next: Partial<Options>, reset?: boolean) => void
    }
  }
}

const root = createRoot(document.getElementById('root')!)
const controller = createProTableController<Row, Record<string, unknown>>({ rowKey: 'id' })
const defaults: Options = { width: 1248, height: 360, count: 0, size: 'small', thin: true, wide: false, pro: false, fixed: false }
let options = defaults
let version = 0

window.tableResizeHarness = {
  update(next, reset = false) {
    options = { ...(reset ? defaults : options), ...next }
    if (reset) version += 1
    const rows = Array.from({ length: options.count }, (_, id) => ({ id, name: `Row ${id}` }))
    controller.setDataSource(rows)
    const columns = [
      { key: 'id', dataIndex: 'id', title: 'ID', width: options.wide ? 900 : 568 },
      { key: 'name', dataIndex: 'name', title: 'Name', width: 600, fixed: options.fixed ? 'right' as const : undefined },
    ]
    const summary = (_rows: readonly Row[], context: TableSummaryContext<Row>) => (
      <Table.Summary fixed="bottom">
        <Table.Summary.Row>
          {context.columns.map((column) => (
            <Table.Summary.Cell key={column.key} index={column.index}>
              {column.index === 0 ? 'Total' : rows.length}
            </Table.Summary.Cell>
          ))}
        </Table.Summary.Row>
      </Table.Summary>
    )
    const shared = { columns, columnResize: true, thinScrollbar: options.thin, pagination: false as const, size: options.size, summary }
    flushSync(() => root.render(
      <ZbyIntlProvider locale="zh-CN" resources={zbyProIntlResources}>
        <ConfigProvider theme={{ token: { motion: false } }}>
          <div id="host" style={{ width: options.width, height: options.height }}>
            {options.pro
              ? <ProTable<Row> key={version} {...shared} controller={controller} autoRequest={false} toolbar={false} heightMode="fill" style={{ height: '100%' }} />
              : <Table<Row> key={version} {...shared} rowKey="id" height="100%" dataSource={rows} />}
          </div>
        </ConfigProvider>
      </ZbyIntlProvider>,
    ))
  },
}
window.tableResizeHarness.update({})
