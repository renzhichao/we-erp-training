import { Modal, Form, Input, Switch, message } from 'antd';
import { useEffect } from 'react';
import type { Role } from '@/types/system';
import * as systemService from '@/services/system.service';

interface RoleFormProps {
  visible: boolean;
  editingRole: Role | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function RoleForm({
  visible,
  editingRole,
  onCancel,
  onSuccess,
}: RoleFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!editingRole;

  useEffect(() => {
    if (visible) {
      if (editingRole) {
        form.setFieldsValue({
          name: editingRole.name,
          code: editingRole.code,
          description: editingRole.description,
          status: editingRole.status === 'active',
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingRole, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      status: values.status ? 'active' : 'inactive',
    };
    if (isEdit) {
      await systemService.updateRole(editingRole!.id, payload);
    } else {
      await systemService.createRole(payload);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑角色' : '新增角色'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={{ status: true }}>
        <Form.Item
          name="name"
          label="角色名称"
          rules={[{ required: true, message: '请输入角色名称' }]}
        >
          <Input placeholder="请输入角色名称" />
        </Form.Item>
        <Form.Item
          name="code"
          label="角色编码"
          rules={[{ required: true, message: '请输入角色编码' }]}
        >
          <Input placeholder="请输入角色编码" disabled={isEdit} />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} placeholder="请输入描述" />
        </Form.Item>
        <Form.Item
          name="status"
          label="状态"
          valuePropName="checked"
        >
          <Switch checkedChildren="启用" unCheckedChildren="禁用" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
