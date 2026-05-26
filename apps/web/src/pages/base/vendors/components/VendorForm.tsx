import {
  Drawer,
  Form,
  Input,
  Select,
  InputNumber,
  Space,
  Collapse,
  message,
  Button,
} from 'antd';
import { useEffect } from 'react';
import type { Vendor } from '@/types/base';
import * as baseService from '@/services/base.service';

const VENDOR_TYPES = [
  { value: 'customer', label: '客户' },
  { value: 'supplier', label: '供应商' },
];

const VENDOR_LEVELS = [
  { value: 'important', label: '重要' },
  { value: 'normal', label: '普通' },
  { value: 'pending', label: '待定' },
];

interface VendorFormProps {
  visible: boolean;
  editingVendor: Vendor | null;
  onCancel: () => void;
  onSuccess: () => void;
}

export default function VendorForm({
  visible,
  editingVendor,
  onCancel,
  onSuccess,
}: VendorFormProps) {
  const [form] = Form.useForm();
  const isEdit = !!editingVendor;

  useEffect(() => {
    if (visible) {
      if (editingVendor) {
        form.setFieldsValue({
          name: editingVendor.name,
          code: editingVendor.code,
          type: editingVendor.type,
          contactPerson: editingVendor.contactPerson,
          phone: editingVendor.phone,
          email: editingVendor.email,
          address: editingVendor.address,
          idCard: editingVendor.idCard,
          level: editingVendor.level,
          status: editingVendor.status,
          remark: editingVendor.remark,
          ringSize: editingVendor.bodyData?.ringSize,
          earDistance: editingVendor.bodyData?.earDistance,
          neckSize: editingVendor.bodyData?.neckSize,
          wristSize: editingVendor.bodyData?.wristSize,
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingVendor, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const { ringSize, earDistance, neckSize, wristSize, ...rest } = values;
    const payload = {
      ...rest,
      bodyData: {
        ...(ringSize && { ringSize }),
        ...(earDistance && { earDistance }),
        ...(neckSize && { neckSize }),
        ...(wristSize && { wristSize }),
      },
    };
    if (isEdit) {
      await baseService.updateVendor(editingVendor!.id, payload);
    } else {
      await baseService.createVendor(payload);
    }
    message.success(isEdit ? '更新成功' : '创建成功');
    onSuccess();
  };

  return (
    <Drawer
      title={isEdit ? '编辑客商' : '新增客商'}
      open={visible}
      onClose={onCancel}
      width={560}
      destroyOnClose
      extra={
        <Space>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" onClick={handleOk}>
            保存
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical" initialValues={{ type: 'customer', status: 'active' }}>
        <Form.Item
          name="name"
          label="名称"
          rules={[{ required: true, message: '请输入名称' }]}
        >
          <Input placeholder="请输入名称" />
        </Form.Item>
        <Form.Item
          name="code"
          label="编码"
          rules={[{ required: true, message: '请输入编码' }]}
        >
          <Input placeholder="请输入编码" disabled={isEdit} />
        </Form.Item>
        <Form.Item
          name="type"
          label="类型"
          rules={[{ required: true, message: '请选择类型' }]}
        >
          <Select options={VENDOR_TYPES} />
        </Form.Item>
        <Form.Item name="contactPerson" label="联系人">
          <Input placeholder="请输入联系人" />
        </Form.Item>
        <Form.Item name="phone" label="电话">
          <Input placeholder="请输入电话" />
        </Form.Item>
        <Form.Item name="email" label="邮箱">
          <Input placeholder="请输入邮箱" />
        </Form.Item>
        <Form.Item name="address" label="地址">
          <Input placeholder="请输入地址" />
        </Form.Item>
        <Form.Item name="idCard" label="身份证号">
          <Input placeholder="请输入身份证号" />
        </Form.Item>
        <Form.Item name="level" label="等级">
          <Select allowClear placeholder="请选择等级" options={VENDOR_LEVELS} />
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select
            options={[
              { value: 'active', label: '启用' },
              { value: 'inactive', label: '禁用' },
            ]}
          />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={3} placeholder="请输入备注" />
        </Form.Item>

        <Collapse
          items={[
            {
              key: 'bodyData',
              label: '身体数据',
              children: (
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Form.Item name="ringSize" label="手寸 (指圈号)">
                    <InputNumber style={{ width: '100%' }} placeholder="如: 12, 15" />
                  </Form.Item>
                  <Form.Item name="earDistance" label="耳距 (mm)">
                    <InputNumber style={{ width: '100%' }} placeholder="如: 10, 15" />
                  </Form.Item>
                  <Form.Item name="neckSize" label="脖围 (cm)">
                    <InputNumber style={{ width: '100%' }} placeholder="如: 40" />
                  </Form.Item>
                  <Form.Item name="wristSize" label="腕围 (cm)">
                    <InputNumber style={{ width: '100%' }} placeholder="如: 16" />
                  </Form.Item>
                </Space>
              ),
            },
          ]}
        />
      </Form>
    </Drawer>
  );
}
