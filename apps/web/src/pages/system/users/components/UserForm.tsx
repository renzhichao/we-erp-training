import { Modal, Form, Input, Select, message } from 'antd';
import { useEffect, useState } from 'react';
import type { Role, User } from '@/types/system';
import * as systemService from '@/services/system.service';

interface UserFormProps {
  visible: boolean;
  editingUser: User | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function UserForm({
  visible,
  editingUser,
  onCancel,
  onSuccess,
}: UserFormProps) {
  const [form] = Form.useForm();
  const [roles, setRoles] = useState<Role[]>([]);
  const isEdit = !!editingUser;

  useEffect(() => {
    if (visible) {
      systemService
        .getRoles({ page: 1, pageSize: 999 })
        .then((res) => setRoles(res.items));
      if (editingUser) {
        form.setFieldsValue({
          username: editingUser.username,
          realName: editingUser.realName,
          phone: editingUser.phone,
          email: editingUser.email,
          roleIds: editingUser.roles.map((r) => r.id),
          status: editingUser.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingUser, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    if (isEdit) {
      await systemService.updateUser(editingUser!.id, values);
    } else {
      await systemService.createUser(values);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑用户' : '新增用户'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="username"
          label="用户名"
          rules={[{ required: true, message: '请输入用户名' }]}
        >
          <Input placeholder="请输入用户名" disabled={isEdit} />
        </Form.Item>
        <Form.Item
          name="realName"
          label="姓名"
          rules={[{ required: true, message: '请输入姓名' }]}
        >
          <Input placeholder="请输入姓名" />
        </Form.Item>
        <Form.Item
          name="phone"
          label="手机号"
          rules={[{ required: true, message: '请输入手机号' }]}
        >
          <Input placeholder="请输入手机号" />
        </Form.Item>
        <Form.Item
          name="email"
          label="邮箱"
          rules={[{ required: true, message: '请输入邮箱' }]}
        >
          <Input placeholder="请输入邮箱" />
        </Form.Item>
        <Form.Item
          name="roleIds"
          label="角色"
          rules={[{ required: true, message: '请选择角色' }]}
        >
          <Select
            mode="multiple"
            placeholder="请选择角色"
            options={roles.map((r) => ({ label: r.name, value: r.id }))}
          />
        </Form.Item>
        {!isEdit && (
          <Form.Item name="password" label="密码">
            <Input.Password
              placeholder="不填则自动生成"
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
