import { useEffect, useState } from 'react';
import { Descriptions, Divider, Table, Modal, Progress, Tag, message, Alert } from 'antd';
import * as purchaseService from '@/services/purchase.service';

interface InboundSummaryProps {
  visible: boolean;
  orderId: string | undefined;
  onCancel: () => void;
}

interface SummaryItem {
  id: string;
  styleId: string;
  style: { id: string; name: string; code: string } | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  inboundQuantity: number;
  pendingQuantity: number;
  inboundPercentage: number;
}

export default function InboundSummary({ visible, orderId, onCancel }: InboundSummaryProps) {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<{
    orderNo: string;
    status: string;
    items: SummaryItem[];
    summary: {
      totalQuantity: number;
      totalInbound: number;
      totalPending: number;
    };
  } | null>(null);

  useEffect(() => {
    if (visible && orderId) {
      loadSummary();
    }
  }, [visible, orderId]);

  const loadSummary = async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const data = await purchaseService.getPurchaseOrderInboundSummary(orderId);
      const items = data.items?.map((item: any) => ({
        ...item,
        inboundPercentage: item.quantity > 0 ? Math.round((item.inboundQuantity / item.quantity) * 100) : 0,
      })) || [];
      setSummary({ ...data, items });
    } catch (error: any) {
      message.error(error.message || '加载入库汇总失败');
    } finally {
      setLoading(false);
    }
  };

  if (!summary) return null;

  const totalPercentage = summary.summary.totalQuantity > 0
    ? Math.round((summary.summary.totalInbound / summary.summary.totalQuantity) * 100)
    : 0;

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    { title: '款式编码', dataIndex: ['style', 'code'], width: 120, render: (v: string) => v || '-' },
    { title: '款式名称', dataIndex: ['style', 'name'], width: 150, render: (v: string) => v || '-' },
    { title: '采购数量', dataIndex: 'quantity', width: 100 },
    { title: '已入库数量', dataIndex: 'inboundQuantity', width: 100 },
    {
      title: '待入库数量',
      dataIndex: 'pendingQuantity',
      width: 100,
      render: (v: number) => (
        <Tag color={v > 0 ? 'orange' : 'green'}>
          {v > 0 ? `${v} 件` : '已完成'}
        </Tag>
      ),
    },
    {
      title: '入库进度',
      key: 'progress',
      width: 200,
      render: (_: any, record: SummaryItem) => (
        <Progress
          percent={record.inboundPercentage}
          size="small"
          status={record.inboundPercentage === 100 ? 'success' : 'active'}
          format={(percent) => `${percent}%`}
        />
      ),
    },
    { title: '单价', dataIndex: 'unitPrice', width: 100, render: (v: number) => v?.toFixed(2) },
    { title: '小计', dataIndex: 'subtotal', width: 100, render: (v: number) => v?.toFixed(2) },
  ];

  return (
    <Modal
      title="入库汇总"
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={1000}
    >
      <Alert
        message={
          <span>
            总入库进度:
            <Progress
              percent={totalPercentage}
              size="small"
              style={{ width: 200, marginLeft: 12 }}
              status={totalPercentage === 100 ? 'success' : 'active'}
            />
            <span style={{ marginLeft: 8, fontWeight: 'bold' }}>
              {summary.summary.totalInbound} / {summary.summary.totalQuantity} 件
              {totalPercentage === 100 && ' (已完成)'}
            </span>
          </span>
        }
        type={totalPercentage === 100 ? 'success' : 'info'}
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Descriptions bordered column={4} size="small">
        <Descriptions.Item label="采购单号">{summary.orderNo}</Descriptions.Item>
        <Descriptions.Item label="订单状态">{summary.status}</Descriptions.Item>
        <Descriptions.Item label="总采购数量">{summary.summary.totalQuantity} 件</Descriptions.Item>
        <Descriptions.Item label="待入库数量">
          <Tag color={summary.summary.totalPending > 0 ? 'orange' : 'green'}>
            {summary.summary.totalPending} 件
          </Tag>
        </Descriptions.Item>
      </Descriptions>

      <Divider orientation="left">明细分项</Divider>

      <Table
        columns={columns}
        dataSource={summary.items}
        rowKey="id"
        loading={loading}
        pagination={false}
        size="small"
        scroll={{ x: 1100 }}
      />
    </Modal>
  );
}
