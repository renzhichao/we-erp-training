import { Card, Tabs, Form, Input, InputNumber, Switch, Select, Button, message, Spin } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { Config } from '@/types/base';
import * as baseService from '@/services/base.service';

const CONFIG_GROUPS = [
  { key: 'company_info', label: '公司信息' },
  { key: 'business_rules', label: '业务规则' },
  { key: 'finance_settings', label: '财务设置' },
  { key: 'print_templates', label: '打印模板' },
  { key: 'label_settings', label: '标签设置' },
  { key: 'system_params', label: '系统参数' },
];

function ConfigForm({ groupName }: { groupName: string }) {
  const [form] = Form.useForm();
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const result = await baseService.getConfigsByGroup(groupName);
      const items = Array.isArray(result) ? result : result.items || [];
      setConfigs(items);
      const values: Record<string, any> = {};
      items.forEach((cfg: Config) => {
        values[cfg.key] = cfg.value;
      });
      form.setFieldsValue(values);
    } finally {
      setLoading(false);
    }
  }, [groupName, form]);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      for (const cfg of configs) {
        const newValue = values[cfg.key];
        if (newValue !== cfg.value) {
          await baseService.updateConfig(cfg.id, { value: newValue });
        }
      }
      message.success('配置保存成功');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>;
  }

  if (configs.length === 0) {
    return <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>暂无配置项</div>;
  }

  return (
    <Form form={form} layout="vertical">
      {configs.map((cfg) => (
        <Form.Item
          key={cfg.key}
          name={cfg.key}
          label={<span>{cfg.label}<span style={{ color: '#999', fontSize: 12, marginLeft: 8 }}>({cfg.key})</span></span>}
          extra={cfg.description}
          valuePropName={cfg.type === 'boolean' ? 'checked' : undefined}
        >
          {cfg.type === 'boolean' ? (
            <Switch />
          ) : cfg.type === 'number' ? (
            <InputNumber style={{ width: '100%' }} />
          ) : cfg.type === 'select' && cfg.options ? (
            <Select
              options={Object.entries(cfg.options).map(([value, label]) => ({
                value,
                label: String(label),
              }))}
            />
          ) : cfg.type === 'textarea' ? (
            <Input.TextArea rows={4} />
          ) : (
            <Input />
          )}
        </Form.Item>
      ))}
      <Form.Item>
        <Button type="primary" onClick={handleSaveAll} loading={saving}>
          保存配置
        </Button>
      </Form.Item>
    </Form>
  );
}

export default function ConfigListPage() {
  const [activeGroup, setActiveGroup] = useState('company_info');

  const tabItems = CONFIG_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    children: <ConfigForm groupName={group.key} />,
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
