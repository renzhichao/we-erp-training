import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Popconfirm, message, Modal, Form, Input, InputNumber, Tag } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { DisposeOrder } from '@/services/outbound.service';
import * as outboundService from '@/services/outbound.service';
import * as baseService from '@/services/base.service';
import type { Warehouse } from '@/types/base';
import { MaterialSearchSelect } from '@/components';

const DISPOSE_TYPE_MAP: Record<string, { text: string; color: string }> = {
  SCRAP: { text: '报废', color: 'error' },
  DISCOUNT: { text: '折价', color: 'warning' },
  DONATE: { text: '捐赠', color: 'processing' },
  LOST: { text: '遗失', color: 'default' },
};

const DISPOSE_STATUS_MAP: Record<string, { text: string; color: string }> = {
  DRAFT: { text: '草稿', color: 'default' },
  CONFIRMED: { text: '已确认', color: 'success' },
};

const DISPOSE_TYPE_OPTIONS = [
  { value: 'SCRAP', label: '报废' },
  { value: 'DISCOUNT', label: '折价' },
  { value: 'DONATE', label: '捐赠' },
  { value: 'LOST', label: '遗失' },
];

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
];

export default function DisposeOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ items: DisposeOrder[]; total: number; page: number; pageSize: number; totalPages: number }>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({ keyword: '', status: '', disposeType: '' });
  const [formVisible, setFormVisible] = useState(false);
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [items, setItems] = useState<Array<{ materialId: string; quantity: number; unitPrice?: number; _key: string }>>([]);
  const [disposeType, setDisposeType] = useState<string>('');

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await outboundService.getDisposeOrders({
          page, pageSize,
          keyword: filters.keyword || undefined,
          status: filters.status || undefined,
          disposeType: filters.disposeType || undefined,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    const loadWarehouses = async () => {
      try {
        const res = await baseService.getWarehouses({ page: 1, pageSize: 100 });
        setWarehouses(res.items || []);
      } catch (error) {
        console.error('Failed to load warehouses:', error);
      }
    };
    loadWarehouses();
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id: string) => {
    await outboundService.deleteDisposeOrder(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const handleConfirm = async (id: string) => {
    Modal.confirm({
      title: '确认处置',
      content: '确认处置后不可撤销，饰品状态将变为"处置"。是否继续？',
      onOk: async () => {
        await outboundService.confirmDispose(id);
        message.success('处置已确认');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const totalAmount = items.reduce((sum, item) => {
    const price = disposeType === 'DISCOUNT' ? (item.unitPrice || 0) : 0;
    return sum + price * item.quantity;
  }, 0);

  const openForm = (record?: DisposeOrder) => {
    if (record) {
      setEditingId(record.id);
      setDisposeType(record.disposeType);
      form.setFieldsValue({
        warehouseId: record.warehouseId,
        disposeType: record.disposeType,
        remark: record.remark,
      });
      setItems((record.items || []).map((item, idx) => ({
        materialId: item.materialId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        _key: `edit-${idx}`,
      })));
    } else {
      setEditingId(null);
      setDisposeType('');
      form.resetFields();
      setItems([{ materialId: '', quantity: 1, _key: `new-${Date.now()}` }]);
    }
    setFormVisible(true);
  };

  const handleFormSubmit = async () => {
    try {
      const values = await form.validateFields();
      setFormLoading(true);
      const payload = {
        warehouseId: values.warehouseId,
        disposeType: values.disposeType,
        remark: values.remark,
        items: items.map(item => ({
          materialId: item.materialId,
          quantity: item.quantity,
          unitPrice: values.disposeType === 'DISCOUNT' ? item.unitPrice : undefined,
        })),
      };
      if (editingId) {
        await outboundService.updateDisposeOrder(editingId, payload);
        message.success('处置单已更新');
      } else {
        await outboundService.createDisposeOrder(payload);
        message.success('处置单已创建');
      }
      setFormVisible(false);
      fetchData(data.page, data.pageSize);
    } catch {
      // validation failed
    } finally {
      setFormLoading(false);
    }
  };

  const addItem = () => {
    setItems(prev => [...prev, { materialId: '', quantity: 1, _key: `new-${Date.now()}` }]);
  };

  const removeItem = (key: string) => {
    setItems(prev => prev.filter(item => item._key !== key));
  };

  const updateItem = (key: string, field: string, value: any) => {
    setItems(prev => prev.map(item => (item._key === key ? { ...item, [field]: value } : item)));
  };

  const columns = [
    { title: '处置单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '仓库', key: 'warehouseName', width: 130,
      render: (_: unknown, record: DisposeOrder) => record.warehouse?.name || '-',
    },
    {
      title: '处置类型', dataIndex: 'disposeType', width: 100,
      render: (type: string) => {
        const cfg = DISPOSE_TYPE_MAP[type] || { text: type, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (status: string) => {
        const cfg = DISPOSE_STATUS_MAP[status] || { text: status, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '总金额', dataIndex: 'totalAmount', width: 120,
      render: (val: number) => `¥${(val || 0).toFixed(2)}`,
    },
    {
      title: '备注', dataIndex: 'remark', width: 150, ellipsis: true,
      render: (val: string) => val || '-',
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 170 },
    {
      title: '操作', key: 'action', width: 240, fixed: 'right' as const,
      render: (_: unknown, record: DisposeOrder) => (
        <Space size={4}>
          {record.status === 'DRAFT' && (
            <>
              <Button type="link" size="small" onClick={() => openForm(record)}>编辑</Button>
              <Button type="link" size="small" onClick={() => handleConfirm(record.id)}>确认处置</Button>
              <Popconfirm title="确定删除此处置单吗？" onConfirm={() => handleDelete(record.id)}>
                <Button danger type="link" size="small">删除</Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="处置管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>
            新增处置单
          </Button>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索处置单号"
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
          <Select
            placeholder="处置类型" allowClear style={{ width: 130 }}
            value={filters.disposeType || undefined}
            onChange={(value) => { setFilters(prev => ({ ...prev, disposeType: value || '' })); setTimeout(() => fetchData(1), 0); }}
            options={DISPOSE_TYPE_OPTIONS}
          />
        </div>

        <Table<DisposeOrder>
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
        title={editingId ? '编辑处置单' : '新增处置单'}
        open={formVisible}
        onOk={handleFormSubmit}
        onCancel={() => setFormVisible(false)}
        confirmLoading={formLoading}
        width={800}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onValuesChange={(changed) => {
          if (changed.disposeType !== undefined) {
            setDisposeType(changed.disposeType);
          }
        }}>
          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="warehouseId" label="仓库" rules={[{ required: true, message: '请选择仓库' }]} style={{ width: 240 }}>
              <Select placeholder="选择仓库" options={warehouses.map(w => ({ value: w.id, label: w.name }))} />
            </Form.Item>
            <Form.Item name="disposeType" label="处置类型" rules={[{ required: true, message: '请选择处置类型' }]} style={{ width: 240 }}>
              <Select placeholder="选择处置类型" options={DISPOSE_TYPE_OPTIONS} />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>

        <h4 style={{ marginBottom: 12 }}>饰品明细</h4>
        <Table
          dataSource={items}
          rowKey="_key"
          pagination={false}
          columns={[
            {
              title: '饰品', dataIndex: 'materialId', width: 320,
              render: (val: string, _: any, idx: number) => (
                <MaterialSearchSelect
                  value={val}
                  onChange={(materialId) => updateItem(items[idx]._key, 'materialId', materialId)}
                />
              ),
            },
            {
              title: '数量', dataIndex: 'quantity', width: 100,
              render: (val: number, _: any, idx: number) => (
                <InputNumber min={1} value={val} onChange={(v) => updateItem(items[idx]._key, 'quantity', v || 1)} style={{ width: '100%' }} />
              ),
            },
            {
              title: '单价', dataIndex: 'unitPrice', width: 120,
              render: (val: number | undefined, _: any, idx: number) => (
                disposeType === 'DISCOUNT' ? (
                  <InputNumber min={0} precision={2} prefix="¥" value={val} onChange={(v) => updateItem(items[idx]._key, 'unitPrice', v)} style={{ width: '100%' }} />
                ) : '-'
              ),
            },
            {
              title: '操作', width: 80,
              render: (_: any, __: any, idx: number) => (
                <Button danger type="link" size="small" disabled={items.length <= 1} onClick={() => removeItem(items[idx]._key)}>删除</Button>
              ),
            },
          ]}
          footer={() => (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button type="dashed" onClick={addItem}>+ 新增行</Button>
              <strong>总金额: ¥{totalAmount.toFixed(2)}</strong>
            </div>
          )}
        />
      </Modal>
    </>
  );
}
