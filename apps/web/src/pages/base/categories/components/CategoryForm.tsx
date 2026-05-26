import { Modal, Form, Input, InputNumber, Switch, Select, message } from 'antd';
import { useEffect } from 'react';
import type { Category } from '@/types/base';
import * as baseService from '@/services/base.service';

interface CategoryFormProps {
  visible: boolean;
  editingCategory: Category | null;
  parentCategory: Category | null;
  categories: Category[];
  onCancel: () => void;
  onSuccess: () => void;
}

export default function CategoryForm({
  visible,
  editingCategory,
  parentCategory,
  categories,
  onCancel,
  onSuccess,
}: CategoryFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!editingCategory;

  useEffect(() => {
    if (visible) {
      if (editingCategory) {
        form.setFieldsValue({
          name: editingCategory.name,
          code: editingCategory.code,
          parentId: editingCategory.parentId,
          sortOrder: editingCategory.sortOrder,
          status: editingCategory.status === 'active',
        });
      } else {
        form.resetFields();
        if (parentCategory) {
          form.setFieldValue('parentId', parentCategory.id);
        }
      }
    }
  }, [visible, editingCategory, parentCategory, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      status: values.status ? 'active' : 'inactive',
      parentId: values.parentId || null,
    };
    if (isEdit) {
      await baseService.updateCategory(editingCategory!.id, payload);
    } else {
      await baseService.createCategory(payload);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑分类' : '新增分类'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical" initialValues={{ status: true, sortOrder: 0 }}>
        <Form.Item
          name="name"
          label="分类名称"
          rules={[{ required: true, message: '请输入分类名称' }]}
        >
          <Input placeholder="请输入分类名称" />
        </Form.Item>
        <Form.Item
          name="code"
          label="分类编码"
          rules={[{ required: true, message: '请输入分类编码' }]}
        >
          <Input placeholder="请输入分类编码" disabled={isEdit} />
        </Form.Item>
        <Form.Item name="parentId" label="上级分类">
          <Select
            allowClear
            placeholder="不选则为顶级分类"
            options={categories
              .filter((c) => !editingCategory || c.id !== editingCategory.id)
              .map((c) => ({ label: `${c.name} (${c.code})`, value: c.id }))}
          />
        </Form.Item>
        <Form.Item name="sortOrder" label="排序号">
          <InputNumber style={{ width: '100%' }} placeholder="请输入排序号" />
        </Form.Item>
        <Form.Item name="status" label="状态" valuePropName="checked">
          <Switch checkedChildren="启用" unCheckedChildren="禁用" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
