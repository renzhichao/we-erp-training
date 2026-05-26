import { Descriptions, Table, Tag, Card } from 'antd';
import type { Vendor, Warehouse, Category } from '@/types/base';
import type { WizardData } from '../components/InboundWizard';

interface StepConfirmProps {
  data: WizardData;
  vendors: Vendor[];
  warehouses: Warehouse[];
  categories: Category[];
}

const TYPE_TEXT_MAP: Record<string, string> = {
  purchase: '采购入库',
  return: '退货入库',
  other: '其他入库',
};

export default function StepConfirm({ data, vendors, warehouses, categories }: StepConfirmProps) {
  const vendor = vendors.find(v => v.id === data.vendorId);
  const warehouse = warehouses.find(w => w.id === data.warehouseId);

  const getCategoryName = (id: string) => {
    const cate = categories.find(c => c.id === id);
    return cate ? `${cate.code} - ${cate.name}` : id;
  };

  const getTotalQuantity = () => data.items.reduce((sum, item) => sum + item.quantity, 0);
  const getTotalAmount = () => data.items.reduce((sum, item) => sum + item.quantity * item.costPrice, 0);
  const getTotalWeight = () => data.items.reduce((sum, item) => sum + (item.weight || 0), 0);

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    {
      title: '分类',
      key: 'category',
      width: 200,
      render: (_: any, record: any) => (
        <div>
          <div className="text-sm">大类: {getCategoryName(record.bigCateId)}</div>
          <div className="text-sm">小类: {getCategoryName(record.smallCateId)}</div>
        </div>
      ),
    },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    {
      title: '重量(g)',
      dataIndex: 'weight',
      width: 100,
      render: (v: number) => (v || 0).toFixed(3),
    },
    {
      title: '成本价',
      dataIndex: 'costPrice',
      width: 120,
      render: (v: number) => v?.toFixed(2),
    },
    {
      title: '小计',
      key: 'subtotal',
      width: 120,
      render: (_: any, record: any) => (record.quantity * record.costPrice).toFixed(2),
    },
    { title: '证书号', dataIndex: 'certNo', width: 120, render: (v: string) => v || '-' },
    { title: '备注', dataIndex: 'remark', width: 120, render: (v: string) => v || '-' },
  ];

  return (
    <div>
      <Card size="small" title="基本信息" style={{ marginBottom: 16 }}>
        <Descriptions bordered column={2} size="small">
          <Descriptions.Item label="入库类型">
            <Tag color="blue">{TYPE_TEXT_MAP[data.inboundType] || data.inboundType}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="关联采购单">
            {data.purchaseOrderId ? <Tag color="green">已关联</Tag> : <Tag>无</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="供应商">{vendor?.name || '-'}</Descriptions.Item>
          <Descriptions.Item label="入库仓库">{warehouse?.name || '-'}</Descriptions.Item>
          <Descriptions.Item label="币种">{data.currency}</Descriptions.Item>
          <Descriptions.Item label="汇率">{data.exchangeRate}</Descriptions.Item>
          <Descriptions.Item label="备注" span={2}>{data.remark || '-'}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card size="small" title="入库明细" style={{ marginBottom: 16 }}>
        <Table
          columns={columns}
          dataSource={data.items}
          rowKey="key"
          pagination={false}
          size="small"
          scroll={{ x: 1000 }}
          footer={() => (
            <div style={{ textAlign: 'right', padding: '8px 16px', fontWeight: 'bold' }}>
              <span>总数量: <span className="text-blue-600">{getTotalQuantity()}</span> 件</span>
              <span style={{ marginLeft: 24 }}>总重量: <span className="text-blue-600">{getTotalWeight().toFixed(3)}</span> g</span>
              <span style={{ marginLeft: 24 }}>总金额: <span className="text-red-600 text-lg">{data.currency} {getTotalAmount().toFixed(2)}</span></span>
            </div>
          )}
        />
      </Card>

      <div style={{ background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 4, padding: 12 }}>
        <div style={{ fontWeight: 'bold', marginBottom: 8 }}>
          确认信息
        </div>
        <div className="text-sm text-gray-600">
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>确认后将创建入库单（草稿状态）</li>
            <li>点击"确认创建"按钮完成操作</li>
            <li>如有错误，请点击"上一步"返回修改</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
