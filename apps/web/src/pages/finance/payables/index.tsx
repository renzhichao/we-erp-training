import { Button, Form, Input, InputNumber, Modal, Tag, message } from 'antd';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import * as financeService from '@/services/finance.service';

const STATUS_MAP: Record<string, { text: string; color: string }> = {
  PENDING: { text: '待付款', color: 'default' },
  PARTIAL: { text: '部分付款', color: 'processing' },
  PAID: { text: '已结清', color: 'success' },
};

export default function PayableListPage() {
  const actionRef = useRef<ActionType>();
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payingRecord, setPayingRecord] = useState<any>(null);
  const [paymentForm] = Form.useForm();

  const handlePay = async () => {
    if (!payingRecord) return;
    const values = await paymentForm.validateFields();
    await financeService.makePayment(payingRecord.id, values);
    message.success('付款成功');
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
    { title: '应付单号', dataIndex: 'payableNo', key: 'payableNo', width: 150 },
    {
      title: '入库单号',
      dataIndex: 'inboundOrderNo',
      key: 'inboundOrderNo',
      width: 150,
      render: (_, record) =>
        record.inboundOrderNo ? (
          <Tag color="blue">{record.inboundOrderNo}</Tag>
        ) : (
          <span style={{ color: '#999' }}>-</span>
        ),
    },
    { title: '客商', dataIndex: 'vendorName', key: 'vendorName', width: 130, ellipsis: true },
    {
      title: '应付金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      render: (_, record) =>
        `¥${record.totalAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
    },
    {
      title: '已付金额',
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      width: 120,
      render: (_, record) =>
        `¥${record.paidAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
    },
    {
      title: '未付金额',
      key: 'unpaidAmount',
      width: 120,
      render: (_, record) => {
        const unpaid = (record.totalAmount || 0) - (record.paidAmount || 0);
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
      render: (_, record) => dayjs(record.dueDate).format('YYYY-MM-DD'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <>
          {record.status !== 'PAID' && (
            <Button type="link" size="small" onClick={() => openPayment(record)}>
              付款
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
          const res = await financeService.getPayables({ page: current, pageSize, ...rest });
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
        title="付款"
        open={paymentModalOpen}
        onOk={handlePay}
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
              应付金额: ¥
              {payingRecord.totalAmount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </div>
            <div>
              未付金额: ¥
              {(
                (payingRecord.totalAmount || 0) - (payingRecord.paidAmount || 0)
              ).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        )}
        <Form form={paymentForm} layout="vertical">
          <Form.Item
            name="amount"
            label="付款金额"
            rules={[
              { required: true, message: '请输入付款金额' },
              {
                validator: (_, value) => {
                  if (!payingRecord) return Promise.resolve();
                  const maxAmount = (payingRecord.totalAmount || 0) - (payingRecord.paidAmount || 0);
                  if (value > maxAmount) {
                    return Promise.reject(new Error(`付款金额不能超过未付金额 ¥${maxAmount.toFixed(2)}`));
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
              placeholder="请输入付款金额"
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
