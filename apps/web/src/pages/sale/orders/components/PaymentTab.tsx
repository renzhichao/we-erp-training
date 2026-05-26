import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { PaymentRecord } from '@/services/sale.service';
import * as saleService from '@/services/sale.service';

interface PaymentTabProps {
  saleId: string;
  payments: PaymentRecord[];
  onPaymentAdded: () => void;
}

const PAYMENT_METHODS = [
  { value: 'cash', label: '现金' },
  { value: 'wechat', label: '微信' },
  { value: 'alipay', label: '支付宝' },
  { value: 'bank_transfer', label: '银行转账' },
  { value: 'card', label: '刷卡' },
  { value: 'other', label: '其他' },
];

export default function PaymentTab({ saleId, payments, onPaymentAdded }: PaymentTabProps) {
  const [visible, setVisible] = useState(false);
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await saleService.addPayment(saleId, values);
      message.success('收款记录添加成功');
      setVisible(false);
      form.resetFields();
      onPaymentAdded();
    } catch (error: any) {
      if (error.message) message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_: any, __: any, index: number) => index + 1 },
    { title: '方式', dataIndex: 'method', width: 100 },
    { title: '金额', dataIndex: 'amount', width: 120, render: (v: number) => v?.toFixed(2) },
    { title: '参考号', dataIndex: 'referenceNo', width: 140 },
    { title: '支付时间', dataIndex: 'paidAt', width: 170 },
    { title: '备注', dataIndex: 'remark', width: 150 },
    { title: '创建时间', dataIndex: 'createdAt', width: 170 },
  ];

  return (
    <div>
      <div style={{ marginBottom: 12, textAlign: 'right' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setVisible(true)}>
          添加收款
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={payments}
        rowKey="id"
        pagination={false}
        size="small"
        scroll={{ x: 900 }}
      />

      <Modal
        title="添加收款"
        open={visible}
        onCancel={() => setVisible(false)}
        onOk={handleAdd}
        confirmLoading={loading}
        okText="确认收款"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="method"
            label="收款方式"
            rules={[{ required: true, message: '请选择收款方式' }]}
          >
            <Select
              placeholder="选择收款方式"
              options={PAYMENT_METHODS}
            />
          </Form.Item>

          <Form.Item
            name="amount"
            label="收款金额"
            rules={[{ required: true, message: '请输入收款金额' }]}
          >
            <InputNumber min={0} step={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="referenceNo" label="参考号">
            <Input placeholder="如微信流水号、银行交易号" />
          </Form.Item>

          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} placeholder="备注" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
