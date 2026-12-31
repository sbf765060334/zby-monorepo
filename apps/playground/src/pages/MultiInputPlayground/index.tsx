import { ProTable } from '@zby/pro'
import type { ProTableQueryRequest } from '@zby/pro'
import { MultiInput } from '@zby/ui'
import { Button, Space, Switch } from 'antd'
import { useState } from 'react'
import {
  PlaygroundCase,
  PlaygroundGrid,
  PlaygroundPage,
  PlaygroundSection,
  PlaygroundStatus,
} from '../../components/ComponentPlayground'

type Order = { code: string, supplier: string }
type Query = { poCodeList?: string[] }

const orders = ['华星', '云海', '新源', '华星', '新源'].map((supplier, index) => ({
  code: `PO00${index + 1}`,
  supplier,
}))
const queryOrders: ProTableQueryRequest<Order, Query> = async ({ poCodeList }) => {
  const data = orders.filter((row) => !poCodeList?.length || poCodeList.includes(row.code))
  return { data, total: data.length }
}

export default function MultiInputPlayground() {
  const [codes, setCodes] = useState(['PO001', 'PO002', 'PO001', 'PO003'])
  const [deduplicate, setDeduplicate] = useState(false)
  return (
    <PlaygroundPage title="MultiInput" description="聚焦编辑原文，失焦显示标签。可直接粘贴 Excel 中的多行、多列单号。">
      <PlaygroundGrid style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))' }}>
        <PlaygroundCase title="采购订单" description="输入 PO001，PO002 PO001，切换去重后再次聚焦。">
          <MultiInput aria-label="采购订单" value={codes} onChange={setCodes} allowClear deduplicate={deduplicate} placeholder="请输入采购单号" />
          <Space wrap>
            <Switch checked={deduplicate} onChange={setDeduplicate} checkedChildren="已去重" unCheckedChildren="保留重复项" />
            <Button size="small" onClick={() => setCodes(orders.map((row) => row.code))}>回填全部订单</Button>
          </Space>
          <PlaygroundStatus label="onChange">{JSON.stringify(codes)}</PlaygroundStatus>
        </PlaygroundCase>
        <PlaygroundCase title="自定义分隔符" description="第一行只按 | 分隔，第二行在默认规则上追加 /，悬停查看完整单号。">
          <MultiInput aria-label="覆盖分隔符" defaultValue={['A 01', 'B 02']} tokenSeparators={['|']} allowClear />
          <MultiInput aria-label="追加分隔符" defaultValue={['SH2026010001', 'SH2026010002', 'SH2026010003']} tokenSeparators={(defaults) => [...defaults, '/']} formatter={(values) => values.join('/')} maxTagCount={1} maxTagTextLength={8} allowClear />
          <MultiInput aria-label="只读" readOnly defaultValue={['只读', 'PO001']} />
          <MultiInput aria-label="禁用" disabled defaultValue={['禁用', 'PO002']} />
        </PlaygroundCase>
      </PlaygroundGrid>
      <PlaygroundSection title="ProTable 筛选" description="输入 PO001, PO003 后查询，只显示这两张采购订单。">
        <ProTable<Order, Query>
          autoRequest
          controllerConfig={{ rowKey: 'code', queryRequest: queryOrders }}
          columns={[
            { title: '采购订单', dataIndex: 'code', key: 'code', width: 200 },
            { title: '供应商', dataIndex: 'supplier', key: 'supplier', width: 200 },
          ]}
          filters={[{
            key: 'poCodeList',
            label: '采购订单',
            render: ({ value, setValue }) => (
              <MultiInput value={value} onChange={setValue} allowClear deduplicate placeholder="请输入采购单号" style={{ width: 260 }} />
            ),
          }]}
        />
      </PlaygroundSection>
    </PlaygroundPage>
  )
}
