import { useEffect, useState } from 'react';
import { Modal, Form, Input, Select, InputNumber, Table, Button, Space, message, Card } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { SaleOrder } from '@/services/sale.service';
import * as saleService from '@/services/sale.service';
import { BarcodeScanner, PriceInput, MaterialSearchSelect } from '@/components';
import type { MaterialOption } from '@/components/MaterialSearchSelect';
import type { Vendor, Warehouse } from '@/types/base';

interface SaleFormProps {
  visible: boolean;
  editingOrder: SaleOrder | null;
  customers: Vendor[];
  warehouses: Warehouse[];
  onCancel: () => void;
  onSuccess: () => void;
}

interface FormItem {
  key: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  actualPrice: number;
  subtotal: number;
  remark?: string;
}

export default function SaleForm({ visible, editingOrder, customers, warehouses, onCancel, onSuccess }: SaleFormProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<FormItem[]>([]);

  useEffect(() => {
    if (visible) {
      if (editingOrder) {
        form.setFieldsValue({
          customerId: editingOrder.customerId,
          warehouseId: editingOrder.warehouseId,
          currency: editingOrder.currency,
          exchangeRate: editingOrder.exchangeRate,
          remark: editingOrder.remark,
        });
        setItems(
          editingOrder.items.map((item, index) => ({
            key: String(index),
            materialId: item.materialId,
            materialCode: item.material?.code || '',
            materialName: item.material?.name || '',
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            actualPrice: item.actualPrice,
            subtotal: item.subtotal,
            remark: item.remark,
          })),
        );
      } else {
        form.resetFields();
        form.setFieldsValue({ currency: 'CNY', exchangeRate: 1 });
        setItems([]);
      }
    }
  }, [visible, editingOrder, form]);

  const handleScan = (barcode: string) => {
    const newKey = String(Date.now());
    setItems(prev => [
      ...prev,
      {
        key: newKey,
        materialId: barcode,
        materialCode: barcode,
        materialName: '',
        quantity: 1,
        unitPrice: 0,
        discount: 100,
        actualPrice: 0,
        subtotal: 0,
      },
    ]);
  };

  const addItem = () => {
    const newKey = String(Date.now());
    setItems(prev => [
      ...prev,
      {
        key: newKey,
        materialId: '',
        materialCode: '',
        materialName: '',
        quantity: 1,
        unitPrice: 0,
        discount: 100,
        actualPrice: 0,
        subtotal: 0,
      },
    ]);
  };

  const removeItem = (key: string) => {
    setItems(prev => prev.filter(item => item.key !== key));
  };

  const updateItem = (key: string, field: string, value: any) => {
    setItems(prev =>
      prev.map(item => {
        if (item.key === key) {
          const updated = { ...item, [field]: value };
          if (field === 'quantity') {
            updated.subtotal = updated.quantity * updated.actualPrice;
          }
          return updated;
        }
        return item;
      }),
    );
  };

  const handleMaterialSelect = (key: string, _val: string, option?: MaterialOption) => {
    setItems(prev =>
      prev.map(item => {
        if (item.key === key && option) {
          return {
            ...item,
            materialId: option.value,
            materialCode: option.code,
            materialName: option.name,
            unitPrice: option.price || 0,
            actualPrice: option.price || 0,
            subtotal: (option.price || 0) * item.quantity,
          };
        }
        return item;
      }),
    );
  };

  const handlePriceChange = (key: string, values: { originalPrice?: number; discount?: number; actualPrice?: number }) => {
    setItems(prev =>
      prev.map(item => {
        if (item.key === key) {
          const updated = {
            ...item,
            unitPrice: values.originalPrice ?? item.unitPrice,
            discount: values.discount ?? item.discount,
            actualPrice: values.actualPrice ?? item.actualPrice,
          };
          updated.subtotal = updated.actualPrice * updated.quantity;
          return updated;
        }
        return item;
      }),
    );
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();

      if (items.length === 0) {
        message.warning('请至少添加一条明细');
        return;
      }

      const itemsWithValues = items.filter(item => item.materialId && item.quantity > 0);
      if (itemsWithValues.length === 0) {
        message.warning('请完善明细信息');
        return;
      }

      setLoading(true);

      const orderData = {
        ...values,
        items: itemsWithValues.map(item => ({
          materialId: item.materialId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          actualPrice: item.actualPrice,
          remark: item.remark,
        })),
      };

      if (editingOrder) {
        await saleService.createSale(orderData);
        message.success('更新成功');
      } else {
        await saleService.createSale(orderData);
        message.success('创建成功');
      }

      onSuccess();
    } catch (error: any) {
      message.error(error.message || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  const getTotalAmount = () => items.reduce((sum, item) => sum + item.subtotal, 0);

  const columns = [
    {
      title: '饰品',
      dataIndex: 'materialId',
      key: 'materialId',
      width: 280,
      render: (_: any, record: FormItem) => (
        <MaterialSearchSelect
          value={record.materialId || undefined}
          onChange={(val, option) => handleMaterialSelect(record.key, val, option)}
        />
      ),
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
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
      title: '价格/折扣',
      key: 'price',
      width: 380,
      render: (_: any, record: FormItem) => (
        <PriceInput
          originalPrice={record.unitPrice}
          discount={record.discount}
          actualPrice={record.actualPrice}
          onChange={(values) => handlePriceChange(record.key, values)}
        />
      ),
    },
    {
      title: '小计',
      dataIndex: 'subtotal',
      key: 'subtotal',
      width: 110,
      render: (value: number) => (
        <span className="text-right font-semibold">{value?.toFixed(2) || '0.00'}</span>
      ),
    },
    {
      title: '备注',
      dataIndex: 'remark',
      key: 'remark',
      width: 130,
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
      width: 60,
      render: (_: any, record: FormItem) => (
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeItem(record.key)} />
      ),
    },
  ];

  return (
    <Modal
      title={editingOrder ? '编辑销售单' : '新增销售单'}
      open={visible}
      width={1100}
      confirmLoading={loading}
      onOk={handleOk}
      onCancel={onCancel}
      okText="保存"
      cancelText="取消"
    >
      <Form form={form} layout="vertical">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          <Form.Item
            name="customerId"
            label="客户"
            rules={[{ required: true, message: '请选择客户' }]}
          >
            <Select
              showSearch
              placeholder="选择客户"
              optionFilterProp="children"
              options={customers.map(c => ({ value: c.id, label: `${c.code} - ${c.name}` }))}
            />
          </Form.Item>

          <Form.Item
            name="warehouseId"
            label="出库仓库"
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
            <span>销售明细</span>
            <Button type="link" size="small" icon={<PlusOutlined />} onClick={addItem}>
              添加明细
            </Button>
          </Space>
        }
        style={{ marginTop: 16 }}
      >
        <div style={{ marginBottom: 12 }}>
          <BarcodeScanner onScan={handleScan} />
        </div>
        <Table
          columns={columns}
          dataSource={items}
          rowKey="key"
          pagination={false}
          size="small"
          scroll={{ x: 1050 }}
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
