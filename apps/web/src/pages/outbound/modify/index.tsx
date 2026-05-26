import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Popconfirm, message, Modal, Form, Input, InputNumber, Tag } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { ModifyOrder } from '@/services/outbound.service';
import * as outboundService from '@/services/outbound.service';
import { MaterialSearchSelect, CategoryCascade } from '@/components';

const MODIFY_STATUS_MAP: Record<string, { text: string; color: string }> = {
  DRAFT: { text: '草稿', color: 'default' },
  PROCESSING: { text: '改款中', color: 'processing' },
  COMPLETED: { text: '已完成', color: 'success' },
  CANCELLED: { text: '已取消', color: 'error' },
};

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'PROCESSING', label: '改款中' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CANCELLED', label: '已取消' },
];

export default function ModifyOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ items: ModifyOrder[]; total: number; page: number; pageSize: number; totalPages: number }>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [filters, setFilters] = useState({ keyword: '', status: '' });
  const [formVisible, setFormVisible] = useState(false);
  const [completeVisible, setCompleteVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<ModifyOrder | null>(null);
  const [form] = Form.useForm();
  const [completeForm] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await outboundService.getModifyOrders({
          page, pageSize,
          keyword: filters.keyword || undefined,
          status: filters.status || undefined,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id: string) => {
    await outboundService.deleteModifyOrder(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const handleStartModify = async (id: string) => {
    Modal.confirm({
      title: '开始改款',
      content: '确认开始此改款操作？开始后饰品状态将变为"改款中"。',
      onOk: async () => {
        await outboundService.startModify(id);
        message.success('改款已开始');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const openForm = (record?: ModifyOrder) => {
    if (record) {
      setEditingId(record.id);
      setSelectedOrder(record);
      form.setFieldsValue({
        materialId: record.materialId,
        remark: record.remark,
      });
    } else {
      setEditingId(null);
      setSelectedOrder(null);
      form.resetFields();
    }
    setFormVisible(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      setFormLoading(true);
      const payload = {
        materialId: values.materialId,
        remark: values.remark,
      };
      if (editingId) {
        await outboundService.updateModifyOrder(editingId, payload);
        message.success('改款单已更新');
      } else {
        await outboundService.createModifyOrder(payload);
        message.success('改款单已创建');
      }
      setFormVisible(false);
      fetchData(data.page, data.pageSize);
    } catch {
      // validation failed
    } finally {
      setFormLoading(false);
    }
  };

  const openComplete = (record: ModifyOrder) => {
    setSelectedOrder(record);
    completeForm.resetFields();
    setCompleteVisible(true);
  };

  const handleCompleteSubmit = async () => {
    try {
      const values = await completeForm.validateFields();
      await outboundService.completeModify(selectedOrder!.id, {
        newName: values.newName,
        newCategoryId: values.newCategoryId?.join('/'),
        cost: values.cost || undefined,
        remark: values.remark,
      });
      message.success('改款已完成');
      setCompleteVisible(false);
      fetchData(data.page, data.pageSize);
    } catch {
      // validation failed
    }
  };

  const columns = [
    { title: '改款单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '原饰品', key: 'originalMaterial', width: 200,
      render: (_: unknown, record: ModifyOrder) => {
        const m = record.material;
        return m ? `${m.code} - ${m.name}` : '-';
      },
    },
    {
      title: '新饰品', key: 'newMaterial', width: 200,
      render: (_: unknown, record: ModifyOrder) => {
        if (record.newMaterial) return `${record.newMaterial.code} - ${record.newMaterial.name}`;
        if (record.newName) return record.newName;
        return '-';
      },
    },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (status: string) => {
        const cfg = MODIFY_STATUS_MAP[status] || { text: status, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '成本', dataIndex: 'cost', width: 100,
      render: (val: number) => val != null ? `¥${val.toFixed(2)}` : '-',
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 170 },
    {
      title: '操作', key: 'action', width: 280, fixed: 'right' as const,
      render: (_: unknown, record: ModifyOrder) => (
        <Space size={4}>
          {record.status === 'DRAFT' && (
            <>
              <Button type="link" size="small" onClick={() => openForm(record)}>编辑</Button>
              <Button type="link" size="small" onClick={() => handleStartModify(record.id)}>开始改款</Button>
              <Popconfirm title="确定删除此改款单吗？" onConfirm={() => handleDelete(record.id)}>
                <Button danger type="link" size="small">删除</Button>
              </Popconfirm>
            </>
          )}
          {record.status === 'PROCESSING' && (
            <Button type="link" size="small" onClick={() => openComplete(record)}>完成改款</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="改款管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>
            新增改款单
          </Button>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索改款单号"
            allowClear style={{ width: 220 }}
            value={filters.keyword}
            onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
            onSearch={() => fetchData(1)}
            enterButton={<SearchOutlined />}
          />
          <Select
            placeholder="状态筛选" allowClear style={{ width: 130 }}
            value={filters.status || undefined}
            onChange={(value) => { setFilters(prev => ({ ...prev, status: value || '' })); setTimeout(() => fetchData(1), 0); }}
            options={STATUS_OPTIONS}
          />
        </div>

        <Table<ModifyOrder>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1100 }}
          pagination={{
            current: data.page,
            pageSize: data.pageSize,
            total: data.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => fetchData(page, pageSize),
          }}
        />
      </Card>

      <Modal
        title={editingId ? '编辑改款单' : '新增改款单'}
        open={formVisible}
        onOk={handleFormSubmit}
        onCancel={() => setFormVisible(false)}
        confirmLoading={formLoading}
        width={600}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="materialId" label="原饰品" rules={[{ required: true, message: '请选择原饰品' }]}>
            <MaterialSearchSelect />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="完成改款"
        open={completeVisible}
        onOk={handleCompleteSubmit}
        onCancel={() => setCompleteVisible(false)}
        width={600}
        destroyOnClose
      >
        <Form form={completeForm} layout="vertical">
          <Form.Item name="newName" label="新饰品名称" rules={[{ required: true, message: '请输入新饰品名称' }]}>
            <Input placeholder="输入改款后的饰品名称" />
          </Form.Item>
          <Form.Item name="newCategoryId" label="新分类">
            <CategoryCascade allowParentOnly />
          </Form.Item>
          <Form.Item name="cost" label="成本">
            <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} placeholder="输入改款成本" />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
