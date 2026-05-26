import { Form, Select, Input, InputNumber } from 'antd';
import type { Vendor, Warehouse } from '@/types/base';
import type { WizardData } from '../components/InboundWizard';

interface StepBasicInfoProps {
  data: WizardData;
  vendors: Vendor[];
  warehouses: Warehouse[];
  purchaseOrders: any[];
  onChange: (updates: Partial<WizardData>) => void;
}

const TYPE_OPTIONS = [
  { value: 'purchase', label: '采购入库' },
  { value: 'return', label: '退货入库' },
  { value: 'other', label: '其他入库' },
];

export default function StepBasicInfo({ data, vendors, warehouses, purchaseOrders, onChange }: StepBasicInfoProps) {
  const filteredPOs = data.vendorId
    ? purchaseOrders.filter((po: any) => po.vendorId === data.vendorId || po.vendor?.id === data.vendorId)
    : purchaseOrders;

  return (
    <Form layout="vertical">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        <Form.Item
          label="入库类型"
          required
          tooltip="选择入库类型，采购入库会关联采购单"
        >
          <Select
            options={TYPE_OPTIONS}
            value={data.inboundType}
            onChange={(value) => onChange({ inboundType: value })}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item
          label="供应商"
          required
        >
          <Select
            showSearch
            placeholder="选择供应商"
            optionFilterProp="children"
            value={data.vendorId || undefined}
            onChange={(value) => onChange({ vendorId: value, purchaseOrderId: '' })}
            options={vendors.map(v => ({ value: v.id, label: `${v.code} - ${v.name}` }))}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item
          label="关联采购单"
          tooltip="选择关联的采购单（可选）"
        >
          <Select
            showSearch
            placeholder="选择采购单（可选）"
            optionFilterProp="children"
            value={data.purchaseOrderId || undefined}
            onChange={(value) => onChange({ purchaseOrderId: value })}
            options={[
              { value: '', label: '不关联采购单' },
              ...filteredPOs.map((po: any) => ({
                value: po.id,
                label: `${po.orderNo} - ${po.vendor?.name || po.vendorId} (${po.totalAmount})`,
              })),
            ]}
            style={{ width: '100%' }}
            allowClear
          />
        </Form.Item>

        <Form.Item
          label="入库仓库"
          required
        >
          <Select
            placeholder="选择入库仓库"
            value={data.warehouseId || undefined}
            onChange={(value) => onChange({ warehouseId: value })}
            options={warehouses.map(w => ({ value: w.id, label: w.name }))}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item label="币种">
          <Select
            options={[
              { value: 'CNY', label: 'CNY - 人民币' },
              { value: 'USD', label: 'USD - 美元' },
              { value: 'EUR', label: 'EUR - 欧元' },
            ]}
            value={data.currency}
            onChange={(value) => onChange({ currency: value })}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item label="汇率">
          <InputNumber
            min={0}
            step={0.0001}
            precision={4}
            value={data.exchangeRate}
            onChange={(value) => onChange({ exchangeRate: value || 1 })}
            style={{ width: '100%' }}
            placeholder="默认 1"
          />
        </Form.Item>

        <Form.Item label="备注" style={{ gridColumn: 'span 2' }}>
          <Input.TextArea
            rows={3}
            value={data.remark}
            onChange={(e) => onChange({ remark: e.target.value })}
            placeholder="输入备注信息"
          />
        </Form.Item>
      </div>
    </Form>
  );
}
