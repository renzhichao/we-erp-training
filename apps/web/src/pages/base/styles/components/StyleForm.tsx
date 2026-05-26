import { Modal, Form, Input, message, Switch } from 'antd';
import { useEffect } from 'react';
import { CategoryCascade } from '@/components';
import type { Style } from '@/types/base';
import * as baseService from '@/services/base.service';

interface StyleFormProps {
  visible: boolean;
  editingStyle: Style | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function StyleForm({
  visible,
  editingStyle,
  onCancel,
  onSuccess,
}: StyleFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!editingStyle;

  useEffect(() => {
    if (visible) {
      if (editingStyle) {
        form.setFieldsValue({
          name: editingStyle.name,
          code: editingStyle.code,
          categoryId: editingStyle.categoryId ? [editingStyle.categoryId] : [],
          description: editingStyle.description,
          status: editingStyle.status === 'active',
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingStyle, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      status: values.status ? 'active' : 'inactive',
      categoryId: Array.isArray(values.categoryId) ? values.categoryId[values.categoryId.length - 1] : values.categoryId,
    };
    if (isEdit) {
      await baseService.updateStyle(editingStyle!.id, payload);
    } else {
      await baseService.createStyle(payload);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑款式' : '新增款式'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={{ status: true }}>
        <Form.Item
          name="name"
          label="款式名称"
          rules={[{ required: true, message: '请输入款式名称' }]}
        >
          <Input placeholder="请输入款式名称" />
        </Form.Item>
        <Form.Item
          name="code"
          label="款式编码"
          rules={[{ required: true, message: '请输入款式编码' }]}
        >
          <Input placeholder="请输入款式编码" disabled={isEdit} />
        </Form.Item>
        <Form.Item
          name="categoryId"
          label="所属分类"
          rules={[{ required: true, message: '请选择所属分类' }]}
        >
          <CategoryCascade />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} placeholder="请输入描述" />
        </Form.Item>
        <Form.Item name="status" label="状态" valuePropName="checked">
          <Switch checkedChildren="启用" unCheckedChildren="禁用" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
