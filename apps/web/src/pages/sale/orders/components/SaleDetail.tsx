import { Descriptions, Table, Modal, Tabs } from 'antd';
import { useEffect, useState } from 'react';
import type { SaleOrder, PaymentRecord } from '@/services/sale.service';
import * as saleService from '@/services/sale.service';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';
import PaymentTab from './PaymentTab';

interface SaleDetailProps {
  visible: boolean;
  order: SaleOrder | null;
  onCancel: () => void;
}

export default function SaleDetail({ visible, order, onCancel }: SaleDetailProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    if (visible && order?.id) {
      saleService.getPayments(order.id).then(res => {
        setPayments(res.items || res || []);
      }).catch(() => setPayments([]));
    }
  }, [visible, order]);

  if (!order) return null;

  const itemColumns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    { title: '饰品编码', dataIndex: ['material', 'code'], width: 120 },
    { title: '饰品名称', dataIndex: ['material', 'name'], width: 150 },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '单价', dataIndex: 'unitPrice', width: 110, render: (v: number) => v?.toFixed(2) },
    { title: '折扣(%)', dataIndex: 'discount', width: 90, render: (v: number) => v },
    { title: '售价', dataIndex: 'actualPrice', width: 110, render: (v: number) => v?.toFixed(2) },
    { title: '小计', dataIndex: 'subtotal', width: 110, render: (v: number) => v?.toFixed(2) },
    { title: '备注', dataIndex: 'remark', width: 150 },
  ];

  const tabItems = [
    {
      key: 'items',
      label: '商品明细',
      children: (
        <Table
          columns={itemColumns}
          dataSource={order.items}
          rowKey="id"
          pagination={false}
          size="small"
          scroll={{ x: 1000 }}
        />
      ),
    },
    {
      key: 'payments',
      label: '收款记录',
      children: (
        <PaymentTab
          saleId={order.id}
          payments={payments}
          onPaymentAdded={() => {
            saleService.getPayments(order.id).then(res => {
              setPayments(res.items || res || []);
            });
          }}
        />
      ),
    },
  ];

  return (
    <Modal
      title="销售单详情"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={900}
    >
      <Descriptions bordered column={2} size="small">
        <Descriptions.Item label="销售单号">{order.orderNo}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <StatusTag status={order.status as StatusType} />
        </Descriptions.Item>
        <Descriptions.Item label="客户">{order.customer?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="出库仓库">{order.warehouse?.name || '-'}</Descriptions.Item>
        <Descriptions.Item label="应收金额">{order.currency} {order.totalAmount?.toFixed(2)}</Descriptions.Item>
        <Descriptions.Item label="折扣金额">{order.currency} {order.discountAmount?.toFixed(2)}</Descriptions.Item>
        <Descriptions.Item label="实收金额">{order.currency} {order.actualAmount?.toFixed(2)}</Descriptions.Item>
        <Descriptions.Item label="支付状态">
          <StatusTag status={order.paymentStatus as StatusType} />
        </Descriptions.Item>
        <Descriptions.Item label="币种">{order.currency}</Descriptions.Item>
        <Descriptions.Item label="汇率">{order.exchangeRate}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{order.createdAt}</Descriptions.Item>
        <Descriptions.Item label="更新时间">{order.updatedAt}</Descriptions.Item>
        <Descriptions.Item label="备注" span={2}>{order.remark || '-'}</Descriptions.Item>
      </Descriptions>

      <div style={{ marginTop: 16 }}>
        <Tabs items={tabItems} />
      </div>
    </Modal>
  );
}
