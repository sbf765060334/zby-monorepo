import { useState } from 'react'
import { ConfigProvider, theme } from 'antd'
import { Table } from '@zby/ui'
import type { TableProps } from '@zby/ui'

import { PlaygroundCase } from '../../../components/ComponentPlayground'

export default function ShadowOverflowExample() {
  const [size, setSize] = useState<TableProps['size']>('large')
  const [dark, setDark] = useState(false)
  const [lineWidth, setLineWidth] = useState(1)
  const [bordered, setBordered] = useState(false)
  const [fixed, setFixed] = useState(false)
  const [horizontal, setHorizontal] = useState(false)
  const [overflow, setOverflow] = useState(false)

  return (
    <PlaygroundCase
      title="阴影与滚动边界回归"
      description="两行、无分页、自适应高度。默认不应出现纵向滚动条；开启真实溢出后应能正常滚动。横向滚动时检查左右边缘阴影及固定列分隔线。"
    >
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <label>
          size
          <select value={size} onChange={(event) => setSize(event.target.value as TableProps['size'])}>
            <option value="large">large</option>
            <option value="medium">medium</option>
            <option value="small">small</option>
          </select>
        </label>
        <label>
          lineWidth
          <select value={lineWidth} onChange={(event) => setLineWidth(Number(event.target.value))}>
            {[0, 1, 3].map((width) => <option key={width} value={width}>{width}</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} />暗色</label>
        <label><input type="checkbox" checked={bordered} onChange={(event) => setBordered(event.target.checked)} />边框</label>
        <label><input type="checkbox" checked={fixed} onChange={(event) => setFixed(event.target.checked)} />固定列</label>
        <label><input type="checkbox" checked={horizontal} onChange={(event) => setHorizontal(event.target.checked)} />横向滚动</label>
        <label><input type="checkbox" checked={overflow} onChange={(event) => setOverflow(event.target.checked)} />真实纵向溢出</label>
      </div>
      <ConfigProvider theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { lineWidth },
      }}
      >
        <div
          data-testid="table-shadow-overflow-host"
          style={{ maxWidth: 480, maxHeight: overflow ? 80 : 600, overflow: 'auto' }}
        >
          <Table
            rowKey="id"
            pagination={false}
            size={size}
            bordered={bordered}
            scroll={horizontal ? { x: 960 } : undefined}
            columns={[
              { dataIndex: 'id', title: 'ID', width: 100, fixed: fixed ? 'left' : undefined },
              { dataIndex: 'name', title: 'Name', width: horizontal ? 760 : 280 },
              { dataIndex: 'id', key: 'end', title: 'End', width: 100, fixed: fixed ? 'right' : undefined },
            ]}
            dataSource={[{ id: 1, name: 'Alpha' }, { id: 2, name: 'Beta' }]}
          />
        </div>
      </ConfigProvider>
    </PlaygroundCase>
  )
}
