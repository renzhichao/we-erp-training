import { Modal, Form, Input, Switch, message } from 'antd';
import { useEffect } from 'react';
import type { Warehouse } from '@/types/base';
import * as baseService from '@/services/base.service';

interface WarehouseFormProps {
  visible: boolean;
  editingWarehouse: Warehouse | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function WarehouseForm({
  visible,
  editingWarehouse,
  onCancel,
  onSuccess,
}: WarehouseFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!editingWarehouse;

  useEffect(() => {
    if (visible) {
      if (editingWarehouse) {
        form.setFieldsValue({
          name: editingWarehouse.name,
          code: editingWarehouse.code,
          address: editingWarehouse.address,
          contactPerson: editingWarehouse.contactPerson,
          phone: editingWarehouse.phone,
          status: editingWarehouse.status === 'active',
          remark: editingWarehouse.remark,
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingWarehouse, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      status: values.status ? 'active' : 'inactive',
    };
    if (isEdit) {
      await baseService.updateWarehouse(editingWarehouse!.id, payload);
    } else {
      await baseService.createWarehouse(payload);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑仓库' : '新增仓库'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={{ status: true }}>
        <Form.Item
          name="name"
          label="仓库名称"
          rules={[{ required: true, message: '请输入仓库名称' }]}
        >
          <Input placeholder="请输入仓库名称" />
        </Form.Item>
        <Form.Item
          name="code"
          label="仓库编码"
          rules={[{ required: true, message: '请输入仓库编码' }]}
        >
          <Input placeholder="请输入仓库编码" disabled={isEdit} />
        </Form.Item>
        <Form.Item name="address" label="地址">
          <Input placeholder="请输入地址" />
        </Form.Item>
        <Form.Item name="contactPerson" label="联系人">
          <Input placeholder="请输入联系人" />
        </Form.Item>
        <Form.Item name="phone" label="联系电话">
          <Input placeholder="请输入联系电话" />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={3} placeholder="请输入备注" />
        </Form.Item>
        <Form.Item name="status" label="状态" valuePropName="checked">
          <Switch checkedChildren="启用" unCheckedChildren="禁用" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
