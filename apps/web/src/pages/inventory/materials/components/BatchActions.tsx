import { useState } from 'react';
import { Modal, Form, InputNumber, Select, message } from 'antd';
import * as inventoryService from '@/services/inventory.service';
import type { Warehouse } from '@/types/base';

const STATUS_OPTIONS = [
  { value: 'in_stock', label: '在库' },
  { value: 'lent', label: '借出' },
  { value: 'disposed', label: '处置' },
  { value: 'modifying', label: '改款中' },
];

interface BatchActionProps {
  visible: boolean;
  materialIds: string[];
  onCancel: () => void;
  onSuccess: () => void;
}

export function BatchPriceAdjust({ visible, materialIds, onCancel, onSuccess }: BatchActionProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await inventoryService.batchPriceAdjust(materialIds, values.costPrice);
      message.success(`已批量调整 ${materialIds.length} 条饰品价格`);
      onSuccess();
    } catch (error: any) {
      if (error.message) message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="批量调价"
      open={visible}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText="确认调价"
      cancelText="取消"
    >
      <p style={{ marginBottom: 16, color: '#666' }}>将影响 {materialIds.length} 条饰品记录</p>
      <Form form={form} layout="vertical">
        <Form.Item
          name="costPrice"
          label="新成本价"
          rules={[{ required: true, message: '请输入新价格' }]}
        >
          <InputNumber min={0} step={0.01} precision={2} prefix="¥" style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function BatchTransfer({ visible, materialIds, warehouses, onCancel, onSuccess }: BatchActionProps & { warehouses: Warehouse[] }) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await inventoryService.batchTransfer(materialIds, values.warehouseId);
      message.success(`已批量转移 ${materialIds.length} 条饰品`);
      onSuccess();
    } catch (error: any) {
      if (error.message) message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="批量移库"
      open={visible}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText="确认转移"
      cancelText="取消"
    >
      <p style={{ marginBottom: 16, color: '#666' }}>将移动 {materialIds.length} 条饰品到目标仓库</p>
      <Form form={form} layout="vertical">
        <Form.Item
          name="warehouseId"
          label="目标仓库"
          rules={[{ required: true, message: '请选择目标仓库' }]}
        >
          <Select
            placeholder="选择仓库"
            options={warehouses.map(w => ({ value: w.id, label: w.name }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function BatchStatusChange({ visible, materialIds, onCancel, onSuccess }: BatchActionProps) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await inventoryService.batchStatusChange(materialIds, values.status);
      message.success(`已批量更新 ${materialIds.length} 条饰品状态`);
      onSuccess();
    } catch (error: any) {
      if (error.message) message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="批量状态变更"
      open={visible}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText="确认变更"
      cancelText="取消"
    >
      <p style={{ marginBottom: 16, color: '#666' }}>将更新 {materialIds.length} 条饰品状态</p>
      <Form form={form} layout="vertical">
        <Form.Item
          name="status"
          label="目标状态"
          rules={[{ required: true, message: '请选择目标状态' }]}
        >
          <Select
            placeholder="选择状态"
            options={STATUS_OPTIONS}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
