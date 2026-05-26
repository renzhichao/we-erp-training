import { useState } from 'react';
import { Table, Button, InputNumber, Input, Space, Card, Alert, message } from 'antd';
import { PlusOutlined, DeleteOutlined, ScanOutlined } from '@ant-design/icons';

import type { WizardData } from '../components/InboundWizard';
import { CategoryCascade, BarcodeScanner } from '@/components';

interface StepItemEntryProps {
  data: WizardData;
  purchaseOrders: any[];
  onChange: (updates: Partial<WizardData>) => void;
}

export default function StepItemEntry({ data, purchaseOrders, onChange }: StepItemEntryProps) {
  const [showBarcodeInput, setShowBarcodeInput] = useState(false);

  const selectedPO = purchaseOrders.find((po: any) => po.id === data.purchaseOrderId);
  const poItems = selectedPO?.items || [];

  const addItem = () => {
    const newKey = String(Date.now());
    onChange({
      items: [
        ...data.items,
        {
          key: newKey,
          bigCateId: '',
          smallCateId: '',
          quantity: 1,
          costPrice: 0,
          weight: 0,
        },
      ],
    });
  };

  const addFromPO = () => {
    if (poItems.length === 0) {
      message.warning('当前采购单没有明细');
      return;
    }
    const newItems = poItems.map((item: any, index: number) => ({
      key: String(Date.now() + index),
      purchaseOrderItemId: item.id,
      styleId: item.styleId,
      bigCateId: '',
      smallCateId: '',
      quantity: item.quantity - (item.inboundQuantity || 0),
      costPrice: item.unitPrice,
      weight: 0,
    }));
    onChange({ items: [...data.items, ...newItems] });
    message.success(`已添加 ${newItems.length} 条明细`);
  };

  const removeItem = (key: string) => {
    onChange({ items: data.items.filter(item => item.key !== key) });
  };

  const updateItem = (key: string, field: string, value: any) => {
    onChange({
      items: data.items.map(item => {
        if (item.key === key) {
          return { ...item, [field]: value };
        }
        return item;
      }),
    });
  };

  const handleScan = (barcode: string) => {
    message.info(`扫描到条码: ${barcode}`);
    setShowBarcodeInput(false);
  };

  const getTotalQuantity = () => data.items.reduce((sum, item) => sum + item.quantity, 0);
  const getTotalAmount = () => data.items.reduce((sum, item) => sum + item.quantity * item.costPrice, 0);

  const columns = [
    {
      title: '序号',
      key: 'index',
      width: 60,
      fixed: 'left' as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: '分类',
      key: 'category',
      width: 220,
      render: (_: any, record: any) => (
        <CategoryCascade
          value={[record.bigCateId, record.smallCateId]}
          onChange={(val) => {
            updateItem(record.key, 'bigCateId', val[0] || '');
            updateItem(record.key, 'smallCateId', val[1] || '');
          }}
        />
      ),
    },
    {
      title: '采购单明细',
      dataIndex: 'purchaseOrderItemId',
      key: 'purchaseOrderItemId',
      width: 180,
      render: (value: string) => {
        if (!value || !selectedPO) return '-';
        const item = poItems.find((i: any) => i.id === value);
        return item ? `${item.style?.code || item.styleId} - ${item.quantity}件` : '-';
      },
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (value: number, record: any) => (
        <InputNumber
          min={1}
          style={{ width: '100%' }}
          value={value}
          onChange={(v) => updateItem(record.key, 'quantity', v || 1)}
        />
      ),
    },
    {
      title: '重量(g)',
      dataIndex: 'weight',
      key: 'weight',
      width: 100,
      render: (value: number, record: any) => (
        <InputNumber
          min={0}
          step={0.001}
          precision={3}
          style={{ width: '100%' }}
          value={value}
          onChange={(v) => updateItem(record.key, 'weight', v || 0)}
        />
      ),
    },
    {
      title: '成本价',
      dataIndex: 'costPrice',
      key: 'costPrice',
      width: 150,
      render: (value: number, record: any) => (
        <InputNumber
          min={0}
          step={0.01}
          precision={2}
          prefix="¥"
          style={{ width: '100%' }}
          value={value}
          onChange={(v) => updateItem(record.key, 'costPrice', v || 0)}
        />
      ),
    },
    {
      title: '证书号',
      dataIndex: 'certNo',
      key: 'certNo',
      width: 140,
      render: (value: string, record: any) => (
        <Input
          placeholder="证书号"
          prefix={<ScanOutlined onClick={() => { setShowBarcodeInput(true); }} style={{ cursor: 'pointer' }} />}
          value={value}
          onChange={(e) => updateItem(record.key, 'certNo', e.target.value)}
        />
      ),
    },
    {
      title: '备注',
      dataIndex: 'remark',
      key: 'remark',
      width: 120,
      render: (value: string, record: any) => (
        <Input
          placeholder="备注"
          value={value}
          onChange={(e) => updateItem(record.key, 'remark', e.target.value)}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      fixed: 'right' as const,
      render: (_: any, record: any) => (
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
    <div>
      {selectedPO && poItems.length > 0 && (
        <Alert
          message={
            <Space>
              <span>已选择采购单: <b>{selectedPO.orderNo}</b></span>
              <Button type="link" size="small" onClick={addFromPO}>
                从采购单导入明细
              </Button>
            </Space>
          }
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        size="small"
        title={
          <Space>
            <span>入库明细</span>
            <Button type="link" size="small" icon={<PlusOutlined />} onClick={addItem}>
              添加行
            </Button>
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
        <Table
          columns={columns}
          dataSource={data.items}
          rowKey="key"
          pagination={false}
          size="small"
          scroll={{ x: 1200 }}
          locale={{ emptyText: '暂无明细，请点击"添加行"添加入库明细' }}
          footer={() => (
            <div style={{ textAlign: 'right', paddingRight: 16, fontWeight: 'bold', fontSize: 14 }}>
              合计: {getTotalQuantity()} 件, 金额: {getTotalAmount().toFixed(2)}
            </div>
          )}
        />
      </Card>

      {showBarcodeInput && (
        <div style={{ marginTop: 8 }}>
          <BarcodeScanner onScan={handleScan} />
        </div>
      )}
    </div>
  );
}
