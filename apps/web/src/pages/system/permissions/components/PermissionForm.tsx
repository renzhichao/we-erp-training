import { Modal, Form, Input, Select, TreeSelect, InputNumber, message } from 'antd';
import { useEffect, useState } from 'react';
import type { Permission } from '@/types/system';
import * as systemService from '@/services/system.service';

interface PermissionFormProps {
  visible: boolean;
  editingPermission: Permission | null;
  parentId?: string;
  onCancel: () => void;
  onSuccess: () => void;
}

const MODULES = [
  { label: '系统管理', value: 'system' },
  { label: '基础设置', value: 'base' },
  { label: '采购管理', value: 'purchase' },
  { label: '销售管理', value: 'sale' },
  { label: '库存管理', value: 'inventory' },
  { label: '财务管理', value: 'finance' },
];

const TYPES = [
  { label: '菜单', value: 'menu' },
  { label: '按钮', value: 'button' },
  { label: '接口', value: 'api' },
];

function toTreeSelectData(
  nodes: any[],
): { title: string; value: string; key: string; children?: any[] }[] {
  return nodes.map((node: any) => ({
    title: node.name,
    value: node.id,
    key: node.id,
    children: node.children ? toTreeSelectData(node.children) : [],
  }));
}

export default function PermissionForm({
  visible,
  editingPermission,
  parentId,
  onCancel,
  onSuccess,
}: PermissionFormProps) {
  const [form] = Form.useForm();
  const [treeData, setTreeData] = useState<any[]>([]);
  const isEdit = !!editingPermission;

  useEffect(() => {
    if (visible) {
      systemService.getPermissionTree().then((nodes) => {
        setTreeData(toTreeSelectData(nodes));
      });
      if (editingPermission) {
        form.setFieldsValue(editingPermission);
      } else {
        form.resetFields();
        if (parentId) {
          form.setFieldValue('parentId', parentId);
        }
      }
    }
  }, [visible, editingPermission, parentId, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    if (isEdit) {
      await systemService.updatePermission(editingPermission!.id, values);
    } else {
      await systemService.createPermission(values);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Modal
      title={isEdit ? '编辑权限' : parentId ? '新增子权限' : '新增根权限'}
      open={visible}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="code"
          label="权限编码"
          rules={[{ required: true, message: '请输入权限编码' }]}
        >
          <Input placeholder="例如: system:user:create" />
        </Form.Item>
        <Form.Item
          name="name"
          label="权限名称"
          rules={[{ required: true, message: '请输入权限名称' }]}
        >
          <Input placeholder="请输入权限名称" />
        </Form.Item>
        <Form.Item
          name="module"
          label="所属模块"
          rules={[{ required: true, message: '请选择模块' }]}
        >
          <Select placeholder="请选择模块" options={MODULES} />
        </Form.Item>
        <Form.Item
          name="type"
          label="权限类型"
          rules={[{ required: true, message: '请选择权限类型' }]}
        >
          <Select placeholder="请选择权限类型" options={TYPES} />
        </Form.Item>
        <Form.Item name="parentId" label="父级权限">
          <TreeSelect
            placeholder="请选择父级权限"
            treeData={treeData}
            allowClear
            treeDefaultExpandAll
          />
        </Form.Item>
        <Form.Item name="sortOrder" label="排序">
          <InputNumber min={0} style={{ width: '100%' }} placeholder="排序数字" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
