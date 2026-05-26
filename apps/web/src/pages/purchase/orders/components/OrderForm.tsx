import { useEffect, useState } from 'react';
import { Modal, Form, Input, Select, InputNumber, Table, Button, Space, message, Card } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { PurchaseOrder } from '@/services/purchase.service';
import * as purchaseService from '@/services/purchase.service';
import * as baseService from '@/services/base.service';
import type { Style, Vendor, Warehouse } from '@/types/base';

interface OrderFormProps {
  visible: boolean;
  editingOrder: PurchaseOrder | null;
  vendors: Vendor[];
  warehouses: Warehouse[];
  onCancel: () => void;
  onSuccess: () => void;
}

interface FormItem {
  key: string;
  styleId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  remark?: string;
}

export default function OrderForm({ visible, editingOrder, vendors, warehouses, onCancel, onSuccess }: OrderFormProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<FormItem[]>([]);
  const [styles, setStyles] = useState<Style[]>([]);

  useEffect(() => {
    const loadStyles = async () => {
      try {
        const result = await baseService.getStyles({ page: 1, pageSize: 1000 });
        setStyles(result.items || []);
      } catch (error) {
        console.error('Failed to load styles:', error);
      }
    };
    if (visible) {
      loadStyles();
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      if (editingOrder) {
        form.setFieldsValue({
          vendorId: editingOrder.vendorId,
          warehouseId: editingOrder.warehouseId,
          currency: editingOrder.currency,
          exchangeRate: editingOrder.exchangeRate,
          remark: editingOrder.remark,
        });
        setItems(
          editingOrder.items.map((item, index) => ({
            key: String(index),
            styleId: item.styleId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
            remark: item.remark,
          }))
        );
      } else {
        form.resetFields();
        form.setFieldsValue({
          currency: 'CNY',
          exchangeRate: 1,
        });
        setItems([]);
      }
    }
  }, [visible, editingOrder, form]);

  const addItem = () => {
    const newKey = String(Date.now());
    setItems([
      ...items,
      {
        key: newKey,
        styleId: '',
        quantity: 1,
        unitPrice: 0,
        subtotal: 0,
      },
    ]);
  };

  const removeItem = (key: string) => {
    setItems(items.filter(item => item.key !== key));
  };

  const updateItem = (key: string, field: string, value: any) => {
    setItems(
      items.map(item => {
        if (item.key === key) {
          const updated = { ...item, [field]: value };
          if (field === 'quantity' || field === 'unitPrice') {
            updated.subtotal = updated.quantity * updated.unitPrice;
          }
          return updated;
        }
        return item;
      })
    );
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();

      if (items.length === 0) {
        message.warning('请至少添加一条明细');
        return;
      }

      const itemsWithValues = items.filter(item => item.styleId && item.quantity > 0 && item.unitPrice > 0);
      if (itemsWithValues.length === 0) {
        message.warning('请完善明细信息');
        return;
      }

      setLoading(true);

      const orderData = {
        ...values,
        items: itemsWithValues.map(item => ({
          styleId: item.styleId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          remark: item.remark,
        })),
      };

      if (editingOrder) {
        await purchaseService.updatePurchaseOrder(editingOrder.id, orderData);
        message.success('更新成功');
      } else {
        await purchaseService.createPurchaseOrder(orderData);
        message.success('创建成功');
      }

      onSuccess();
    } catch (error: any) {
      message.error(error.message || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  const getTotalAmount = () => {
    return items.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const columns = [
    {
      title: '款式',
      dataIndex: 'styleId',
      key: 'styleId',
      width: 250,
      render: (_: any, record: FormItem) => (
        <Select
          showSearch
          placeholder="选择款式"
          optionFilterProp="children"
          style={{ width: '100%' }}
          value={record.styleId || undefined}
          onChange={(value) => updateItem(record.key, 'styleId', value)}
          options={styles.map(s => ({ value: s.id, label: `${s.code} - ${s.name}` }))}
        />
      ),
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: (_: any, record: FormItem) => (
        <InputNumber
          min={1}
          style={{ width: '100%' }}
          value={record.quantity}
          onChange={(value) => updateItem(record.key, 'quantity', value || 1)}
        />
      ),
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 180,
      render: (_: any, record: FormItem) => (
          <InputNumber
            min={0}
            step={0.01}
            precision={2}
            prefix="¥"
            style={{ width: '100%' }}
            value={record.unitPrice}
            onChange={(value) => updateItem(record.key, 'unitPrice', value || 0)}
          />
      ),
    },
    {
      title: '小计',
      dataIndex: 'subtotal',
      key: 'subtotal',
      width: 120,
      render: (value: number) => <span className="text-right font-semibold">{value?.toFixed(2) || '0.00'}</span>,
    },
    {
      title: '备注',
      dataIndex: 'remark',
      key: 'remark',
      width: 150,
      render: (_: any, record: FormItem) => (
        <Input
          placeholder="备注"
          value={record.remark}
          onChange={(e) => updateItem(record.key, 'remark', e.target.value)}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_: any, record: FormItem) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => removeItem(record.key)}
        />
      ),
    },
  ];

  return (
    <Modal
      title={editingOrder ? '编辑采购单' : '新增采购单'}
      open={visible}
      width={900}
      confirmLoading={loading}
      onOk={handleOk}
      onCancel={onCancel}
      okText="保存"
      cancelText="取消"
    >
      <Form form={form} layout="vertical">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          <Form.Item
            name="vendorId"
            label="供应商"
            rules={[{ required: true, message: '请选择供应商' }]}
          >
            <Select
              showSearch
              placeholder="选择供应商"
              optionFilterProp="children"
              options={vendors.map(v => ({ value: v.id, label: `${v.code} - ${v.name}` }))}
            />
          </Form.Item>

          <Form.Item
            name="warehouseId"
            label="入库仓库"
            rules={[{ required: true, message: '请选择仓库' }]}
          >
            <Select
              placeholder="选择仓库"
              options={warehouses.map(w => ({ value: w.id, label: w.name }))}
            />
          </Form.Item>

          <Form.Item name="currency" label="币种">
            <Select options={[
              { value: 'CNY', label: 'CNY - 人民币' },
              { value: 'USD', label: 'USD - 美元' },
              { value: 'EUR', label: 'EUR - 欧元' },
              { value: 'GBP', label: 'GBP - 英镑' },
            ]} />
          </Form.Item>

          <Form.Item name="exchangeRate" label="汇率">
            <InputNumber min={0} step={0.0001} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="remark" label="备注" style={{ gridColumn: 'span 2' }}>
            <Input.TextArea rows={1} placeholder="备注" />
          </Form.Item>
        </div>
      </Form>

      <Card
        size="small"
        title={
          <Space>
            <span>采购明细</span>
            <Button type="link" size="small" icon={<PlusOutlined />} onClick={addItem}>
              添加明细
            </Button>
          </Space>
        }
        style={{ marginTop: 16 }}
      >
        <Table
          columns={columns}
          dataSource={items}
          rowKey="key"
          pagination={false}
          size="small"
          scroll={{ x: 900 }}
          footer={() => (
            <div style={{ textAlign: 'right', paddingRight: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 'bold' }}>
                合计: {getTotalAmount().toFixed(2)}
              </span>
            </div>
          )}
        />
      </Card>
    </Modal>
  );
}
