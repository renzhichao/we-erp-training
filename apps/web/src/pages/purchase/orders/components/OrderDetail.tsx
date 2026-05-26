import { Descriptions, Divider, Table, Modal } from 'antd';
import type { PurchaseOrder, PurchaseOrderItem } from '@/services/purchase.service';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';

interface OrderDetailProps {
  visible: boolean;
  order: PurchaseOrder | null;
  onCancel: () => void;
}

export default function OrderDetail({ visible, order, onCancel }: OrderDetailProps) {
  if (!order) return null;

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    { title: '款式编码', dataIndex: ['style', 'code'], width: 120 },
    { title: '款式名称', dataIndex: ['style', 'name'], width: 150 },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '已入库数量', dataIndex: 'inboundQuantity', width: 100 },
    {
      title: '待入库',
      key: 'pendingQuantity',
      width: 80,
      render: (_: any, record: PurchaseOrderItem) => (
        <span className={record.quantity - record.inboundQuantity > 0 ? 'text-orange-500 font-semibold' : ''}>
          {record.quantity - record.inboundQuantity}
        </span>
      ),
    },
    { title: '单价', dataIndex: 'unitPrice', width: 120, render: (v: number) => v?.toFixed(2) },
    { title: '小计', dataIndex: 'subtotal', width: 120, render: (v: number) => v?.toFixed(2) },
    { title: '备注', dataIndex: 'remark', width: 150 },
  ];

  return (
    <Modal
      title="采购单详情"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={900}
    >
      <Descriptions bordered column={2} size="small">
        <Descriptions.Item label="采购单号">{order.orderNo}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <StatusTag status={order.status as StatusType} />
        </Descriptions.Item>
        <Descriptions.Item label="供应商">{order.vendor?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="入库仓库">{order.warehouse?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="金额">
          {order.currency} {order.totalAmount?.toFixed(2)}
        </Descriptions.Item>
        <Descriptions.Item label="汇率">{order.exchangeRate}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{order.createdAt}</Descriptions.Item>
        <Descriptions.Item label="更新时间">{order.updatedAt}</Descriptions.Item>
        <Descriptions.Item label="备注" span={2}>{order.remark || '-'}</Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">采购明细</Divider>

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
