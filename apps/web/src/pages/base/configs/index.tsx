import {
  Card,
  Tabs,
  Table,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Popconfirm,
  Tag,
  message,
  Spin,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { useState, useEffect, useCallback } from 'react';
import type { Config } from '@/types/base';
import * as baseService from '@/services/base.service';
import { useAuthStore } from '@/stores/authStore';

const CONFIG_GROUPS = [
  { key: 'company_info', label: '公司信息' },
  { key: 'business_rules', label: '业务规则' },
  { key: 'finance_settings', label: '财务设置' },
  { key: 'print_templates', label: '打印模板' },
  { key: 'label_settings', label: '标签设置' },
  { key: 'system_params', label: '系统参数' },
];

const CONFIG_TYPES = [
  { label: '文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '布尔', value: 'boolean' },
  { label: '下拉选择', value: 'select' },
  { label: '多行文本', value: 'textarea' },
  { label: 'JSON', value: 'json' },
];

const TYPE_TAG_COLORS: Record<string, string> = {
  text: 'blue',
  number: 'green',
  boolean: 'orange',
  select: 'purple',
  textarea: 'cyan',
  json: 'geekblue',
};

const TYPE_LABELS: Record<string, string> = {
  text: '文本',
  number: '数字',
  boolean: '布尔',
  select: '选择',
  textarea: '多行文本',
  json: 'JSON',
};

function renderValuePreview(cfg: Config) {
  if (cfg.type === 'boolean') {
    return cfg.value === 'true' || cfg.value === true ? '是' : '否';
  }
  if (cfg.value === '' || cfg.value === null || cfg.value === undefined) {
    return <span style={{ color: '#ccc' }}>未设置</span>;
  }
  const str = String(cfg.value);
  return str.length > 40 ? str.slice(0, 40) + '...' : str;
}

function ConfigFormDrawer({
  visible,
  editingConfig,
  groupName,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  editingConfig: Config | null;
  groupName: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const isEdit = !!editingConfig;

  useEffect(() => {
    if (visible) {
      if (editingConfig) {
        form.setFieldsValue({
          key: editingConfig.key,
          label: editingConfig.label,
          value: editingConfig.value,
          type: editingConfig.type,
          sortOrder: editingConfig.sortOrder,
          remark: editingConfig.remark || '',
        });
      } else {
        form.resetFields();
        form.setFieldsValue({ groupName, sortOrder: 0, type: 'text', status: 'active' });
      }
    }
  }, [visible, editingConfig, form, groupName]);

  const handleSave = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      const payload = {
        ...values,
        groupName,
        value: values.value ?? '',
      };
      if (isEdit) {
        await baseService.updateConfig(editingConfig!.id, payload);
        message.success('更新成功');
      } else {
        await baseService.createConfig(payload);
        message.success('创建成功');
      }
      onSuccess();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={isEdit ? '编辑配置项' : '新增配置项'}
      open={visible}
      onClose={onClose}
      width={480}
      extra={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={handleSave} loading={saving}>
            保存
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical" autoComplete="off">
        <Form.Item name="key" label="配置键 (key)" rules={[{ required: true, message: '请输入配置键' }, { max: 100 }]}>
          <Input placeholder="如: company_name" disabled={isEdit} />
        </Form.Item>
        <Form.Item name="label" label="显示名称" rules={[{ required: true, message: '请输入显示名称' }, { max: 100 }]}>
          <Input placeholder="如: 公司名称" />
        </Form.Item>
        <Form.Item name="type" label="值类型" rules={[{ required: true }]}>
          <Select options={CONFIG_TYPES} />
        </Form.Item>
        <Form.Item name="value" label="配置值">
          <Input.TextArea rows={3} placeholder="输入配置值" />
        </Form.Item>
        <Form.Item name="sortOrder" label="排序">
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} placeholder="配置项说明（可选）" />
        </Form.Item>
      </Form>
    </Drawer>
  );
}

function ConfigGroupTab({ groupName }: { groupName: string }) {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<Config | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const result = await baseService.getConfigsByGroup(groupName);
      const items = Array.isArray(result) ? result : result.items || [];
      setConfigs(items);
    } finally {
      setLoading(false);
    }
  }, [groupName]);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const handleEdit = (record: Config) => {
    setEditingConfig(record);
    setDrawerVisible(true);
  };

  const handleAdd = () => {
    setEditingConfig(null);
    setDrawerVisible(true);
  };

  const handleDelete = async (id: string) => {
    await baseService.deleteConfig(id);
    message.success('删除成功');
    fetchConfigs();
  };

  const handleQuickToggle = async (record: Config) => {
    const newVal = record.value === 'true' ? 'false' : 'true';
    await baseService.updateConfig(record.id, { value: newVal });
    message.success('更新成功');
    fetchConfigs();
  };

  const columns = [
    {
      title: '配置名称',
      dataIndex: 'label',
      width: 200,
      render: (label: string, record: Config) => (
        <div>
          <div>{label}</div>
          <div style={{ fontSize: 12, color: '#999' }}>{record.key}</div>
        </div>
      ),
    },
    {
      title: '配置值',
      dataIndex: 'value',
      render: (_: any, record: Config) => {
        if (record.type === 'boolean') {
          return (
            <Switch
              checked={record.value === 'true' || record.value === true}
              onChange={() => handleQuickToggle(record)}
              disabled={!hasPermission('base:config:update')}
            />
          );
        }
        return renderValuePreview(record);
      },
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 90,
      render: (type: string) => (
        <Tag color={TYPE_TAG_COLORS[type] || 'default'}>{TYPE_LABELS[type] || type}</Tag>
      ),
    },
    {
      title: '排序',
      dataIndex: 'sortOrder',
      width: 70,
    },
    {
      title: '操作',
      key: 'action',
      width: 140,
      render: (_: any, record: Config) => (
        <Space>
          {hasPermission('base:config:update') && (
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
              编辑
            </Button>
          )}
          {hasPermission('base:config:delete') && (
            <Popconfirm title="确定删除此配置项？" onConfirm={() => handleDelete(record.id)}>
              <Button danger type="link" size="small" icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Spin spinning={loading}>
      {hasPermission('base:config:create') && (
        <div style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增配置
          </Button>
        </div>
      )}
      <Table
        dataSource={configs}
        columns={columns}
        rowKey="id"
        size="small"
        pagination={false}
        locale={{ emptyText: '暂无配置项' }}
      />
      <ConfigFormDrawer
        visible={drawerVisible}
        editingConfig={editingConfig}
        groupName={groupName}
        onClose={() => setDrawerVisible(false)}
        onSuccess={() => {
          setDrawerVisible(false);
          fetchConfigs();
        }}
      />
    </Spin>
  );
}

export default function ConfigListPage() {
  const [activeGroup, setActiveGroup] = useState('company_info');

  const tabItems = CONFIG_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    children: <ConfigGroupTab groupName={group.key} />,
  }));

  return (
    <Card title="系统配置">
      <Tabs
        activeKey={activeGroup}
        onChange={setActiveGroup}
        items={tabItems}
        tabPosition="left"
      />
    </Card>
  );
}
