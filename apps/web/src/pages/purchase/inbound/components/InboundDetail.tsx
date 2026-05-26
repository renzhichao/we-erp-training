import { Descriptions, Divider, Table, Tag, Modal } from 'antd';
import type { InboundOrder } from '@/services/purchase.service';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';

const TYPE_TEXT_MAP: Record<string, string> = {
  purchase: '采购入库',
  return: '退货入库',
  other: '其他入库',
};

interface InboundDetailProps {
  visible: boolean;
  order: InboundOrder | null;
  onCancel: () => void;
}

export default function InboundDetail({ visible, order, onCancel }: InboundDetailProps) {
  if (!order) return null;

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    { title: '大类ID', dataIndex: 'bigCateId', width: 120 },
    { title: '小类ID', dataIndex: 'smallCateId', width: 120 },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '重量(g)', dataIndex: 'weight', width: 100, render: (v: number) => (v || 0).toFixed(3) },
    { title: '成本价', dataIndex: 'costPrice', width: 100, render: (v: number) => v?.toFixed(2) },
    { title: '小计', dataIndex: 'subtotal', width: 100, render: (v: number) => v?.toFixed(2) },
    { title: '证书号', dataIndex: 'certNo', width: 120, render: (v: string) => v || '-' },
    { title: '备注', dataIndex: 'remark', width: 120, render: (v: string) => v || '-' },
  ];

  return (
    <Modal
      title="入库单详情"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={900}
    >
      <Descriptions bordered column={2} size="small">
        <Descriptions.Item label="入库单号">{order.orderNo}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <StatusTag status={order.status as StatusType} />
        </Descriptions.Item>
        <Descriptions.Item label="入库类型">
          <Tag color="blue">{TYPE_TEXT_MAP[order.inboundType] || order.inboundType}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="关联采购单">
          {order.purchaseOrder?.orderNo || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="供应商">{order.vendor?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="入库仓库">{order.warehouse?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="总数量">{order.totalQuantity} 件</Descriptions.Item>
        <Descriptions.Item label="总金额">
          {order.currency} {order.totalAmount?.toFixed(2)}
        </Descriptions.Item>
        <Descriptions.Item label="币种">{order.currency}</Descriptions.Item>
        <Descriptions.Item label="汇率">{order.exchangeRate}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{order.createdAt}</Descriptions.Item>
        <Descriptions.Item label="更新时间">{order.updatedAt}</Descriptions.Item>
        <Descriptions.Item label="备注" span={2}>{order.remark || '-'}</Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">入库明细</Divider>

      <Table
        columns={columns}
        dataSource={order.items}
        rowKey="id"
        pagination={false}
        size="small"
        scroll={{ x: 1000 }}
      />
    </Modal>
  );
}
