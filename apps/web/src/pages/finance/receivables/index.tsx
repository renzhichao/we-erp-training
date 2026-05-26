import { Button, Form, Input, InputNumber, Modal, Tag, message } from 'antd';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import * as financeService from '@/services/finance.service';

const STATUS_MAP: Record<string, { text: string; color: string }> = {
  PENDING: { text: '待收款', color: 'default' },
  PARTIAL: { text: '部分收款', color: 'processing' },
  PAID: { text: '已结清', color: 'success' },
  OVERDUE: { text: '已逾期', color: 'error' },
};

const AGING_MAP: Record<string, { text: string; color: string }> = {
  '30d': { text: '30天以内', color: 'green' },
  '60d': { text: '30-60天', color: 'orange' },
  '60d+': { text: '60天以上', color: 'red' },
};

export default function ReceivableListPage() {
  const actionRef = useRef<ActionType>();
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payingRecord, setPayingRecord] = useState<any>(null);
  const [paymentForm] = Form.useForm();

  const handleReceive = async () => {
    if (!payingRecord) return;
    const values = await paymentForm.validateFields();
    await financeService.receivePayment(payingRecord.id, values);
    message.success('收款成功');
    setPaymentModalOpen(false);
    setPayingRecord(null);
    paymentForm.resetFields();
    actionRef.current?.reload();
  };

  const openPayment = (record: any) => {
    setPayingRecord(record);
    paymentForm.resetFields();
    setPaymentModalOpen(true);
  };

  const columns: ProColumns[] = [
    { title: '应收单号', dataIndex: 'receivableNo', key: 'receivableNo', width: 150 },
    { title: '客商', dataIndex: 'vendorName', key: 'vendorName', width: 130, ellipsis: true },
    {
      title: '应收金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: (_, record) =>
        `¥${record.totalAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
    },
    {
      title: '已收金额',
      dataIndex: 'receivedAmount',
      key: 'receivedAmount',
      width: 120,
      render: (_, record) =>
        `¥${record.receivedAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
    },
    {
      title: '未收金额',
      key: 'unpaidAmount',
      width: 120,
      render: (_, record) => {
        const unpaid = (record.totalAmount || 0) - (record.receivedAmount || 0);
        return (
          <span style={{ color: unpaid > 0 ? '#f5222d' : '#52c41a', fontWeight: 500 }}>
            ¥{unpaid.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (_, record) => {
        const cfg = STATUS_MAP[record.status] || { text: record.status, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '到期日',
      dataIndex: 'dueDate',
      key: 'dueDate',
      width: 120,
      sorter: true,
      defaultSortOrder: 'ascend',
      render: (_, record) => dayjs(record.dueDate).format('YYYY-MM-DD'),
    },
    {
      title: '逾期天数',
      dataIndex: 'overdueDays',
      key: 'overdueDays',
      width: 100,
      render: (_, record) => {
        if (!record.overdueDays || record.overdueDays <= 0) return <span>-</span>;
        return <span style={{ color: '#f5222d' }}>{record.overdueDays}天</span>;
      },
    },
    {
      title: '账龄分段',
      dataIndex: 'agingBucket',
      key: 'agingBucket',
      width: 120,
      render: (_, record) => {
        const bucket = record.agingBucket || '30d';
        const cfg = AGING_MAP[bucket] || { text: bucket, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <>
          {record.status !== 'PAID' && (
            <Button type="link" size="small" onClick={() => openPayment(record)}>
              收款
            </Button>
          )}
        </>
      ),
    },
  ];

  return (
    <PageContainer>
      <ProTable
        actionRef={actionRef}
        columns={columns}
        rowKey="id"
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const res = await financeService.getReceivables({ page: current, pageSize, ...rest });
          return { data: res.items || res.data || [], success: true, total: res.total || 0 };
        }}
        toolbar={{
          actions: [
            <Button
              key="export"
              onClick={() => {
                message.info('导出功能开发中');
              }}
            >
              导出
            </Button>,
          ],
        }}
        search={{
          labelWidth: 'auto',
          defaultCollapsed: true,
        }}
        pagination={{
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
        }}
      />
      <Modal
        title="收款"
        open={paymentModalOpen}
        onOk={handleReceive}
        onCancel={() => {
          setPaymentModalOpen(false);
          setPayingRecord(null);
          paymentForm.resetFields();
        }}
      >
        {payingRecord && (
          <div style={{ marginBottom: 16 }}>
            <div>
              客商: <strong>{payingRecord.vendorName}</strong>
            </div>
            <div>
              应收金额: ¥
              {payingRecord.totalAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </div>
            <div>
              未收金额: ¥
              {(
                (payingRecord.totalAmount || 0) - (payingRecord.receivedAmount || 0)
              ).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        )}
        <Form form={paymentForm} layout="vertical">
          <Form.Item
            name="amount"
            label="收款金额"
            rules={[
              { required: true, message: '请输入收款金额' },
              {
                validator: (_, value) => {
                  if (!payingRecord) return Promise.resolve();
                  const maxAmount = (payingRecord.totalAmount || 0) - (payingRecord.receivedAmount || 0);
                  if (value > maxAmount) {
                    return Promise.reject(new Error(`收款金额不能超过未收金额 ¥${maxAmount.toFixed(2)}`));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              min={0.01}
              precision={2}
              prefix="¥"
              style={{ width: '100%' }}
              placeholder="请输入收款金额"
            />
          </Form.Item>
          <Form.Item name="description" label="备注">
            <Input.TextArea rows={2} placeholder="请输入备注" />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
