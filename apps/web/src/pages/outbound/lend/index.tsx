import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Popconfirm, message, Modal, Form, Input, DatePicker, InputNumber, Tag } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { LendOrder } from '@/services/outbound.service';
import * as outboundService from '@/services/outbound.service';
import * as baseService from '@/services/base.service';
import type { Vendor, Warehouse } from '@/types/base';
import { MaterialSearchSelect } from '@/components';
import dayjs from 'dayjs';

const LEND_STATUS_MAP: Record<string, { text: string; color: string }> = {
  DRAFT: { text: '草稿', color: 'default' },
  LENT: { text: '已借出', color: 'processing' },
  PARTIALLY_RETURNED: { text: '部分归还', color: 'warning' },
  RETURNED: { text: '已归还', color: 'success' },
};

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'LENT', label: '已借出' },
  { value: 'PARTIALLY_RETURNED', label: '部分归还' },
  { value: 'RETURNED', label: '已归还' },
];

export default function LendOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ items: LendOrder[]; total: number; page: number; pageSize: number; totalPages: number }>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [customers, setCustomers] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({ keyword: '', status: '', customerId: '' });
  const [formVisible, setFormVisible] = useState(false);
  const [returnVisible, setReturnVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<LendOrder | null>(null);
  const [form] = Form.useForm();
  const [returnForm] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [items, setItems] = useState<Array<{ materialId: string; quantity: number; _key: string }>>([]);

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await outboundService.getLendOrders({
          page, pageSize,
          keyword: filters.keyword || undefined,
          status: filters.status || undefined,
          customerId: filters.customerId || undefined,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [customersRes, warehousesRes] = await Promise.all([
          baseService.getVendors({ page: 1, pageSize: 1000 }),
          baseService.getWarehouses({ page: 1, pageSize: 100 }),
        ]);
        setCustomers(customersRes.items || []);
        setWarehouses(warehousesRes.items || []);
      } catch (error) {
        console.error('Failed to load options:', error);
      }
    };
    loadOptions();
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id: string) => {
    await outboundService.deleteLendOrder(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const handleLendOut = async (id: string) => {
    Modal.confirm({
      title: '执行借出',
      content: '确认执行此借出操作？执行后饰品状态将变为"借出"。',
      onOk: async () => {
        await outboundService.lendOut(id);
        message.success('借出操作已执行');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const openForm = (record?: LendOrder) => {
    if (record) {
      setEditingId(record.id);
      setSelectedOrder(record);
      form.setFieldsValue({
        customerId: record.customerId,
        warehouseId: record.warehouseId,
        expectedReturnDate: record.expectedReturnDate ? dayjs(record.expectedReturnDate) : undefined,
        remark: record.remark,
      });
      setItems((record.items || []).map((item, idx) => ({
        materialId: item.materialId,
        quantity: item.quantity,
        _key: `edit-${idx}`,
      })));
    } else {
      setEditingId(null);
      setSelectedOrder(null);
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
        customerId: values.customerId,
        warehouseId: values.warehouseId,
        expectedReturnDate: values.expectedReturnDate?.format('YYYY-MM-DD'),
        remark: values.remark,
        items: items.map(item => ({
          materialId: item.materialId,
          quantity: item.quantity,
        })),
      };
      if (editingId) {
        await outboundService.updateLendOrder(editingId, payload);
        message.success('借出单已更新');
      } else {
        await outboundService.createLendOrder(payload);
        message.success('借出单已创建');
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

  const openReturn = (record: LendOrder) => {
    setSelectedOrder(record);
    const returnItemsData = (record.items || []).map((item, idx) => ({
      orderItemId: item.id,
      materialId: item.materialId,
      materialCode: item.material?.code || '',
      materialName: item.material?.name || '',
      originalQuantity: item.quantity,
      alreadyReturned: item.returnedQuantity || 0,
      returnQuantity: 0,
      sellQuantity: 0,
      saleOrderId: undefined,
      _key: `ret-${idx}`,
    }));
    returnForm.setFieldsValue({ items: returnItemsData });
    setReturnVisible(true);
  };

  const handleReturnSubmit = async () => {
    try {
      const values = await returnForm.validateFields();
      const payload = {
        items: (values.items || [])
          .filter((item: any) => (item.returnQuantity || 0) + (item.sellQuantity || 0) > 0)
          .map((item: any) => ({
            orderItemId: item.orderItemId,
            returnQuantity: item.returnQuantity || 0,
            sellQuantity: item.sellQuantity || 0,
            saleOrderId: item.saleOrderId || undefined,
          })),
      };
      if (payload.items.length === 0) {
        message.warning('请至少选择一条明细进行归还或销售');
        return;
      }
      await outboundService.returnItems(selectedOrder!.id, payload);
      message.success('归还操作成功');
      setReturnVisible(false);
      fetchData(data.page, data.pageSize);
    } catch {
      // validation failed
    }
  };

  const columns = [
    { title: '借出单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '客户', key: 'customerName', width: 130,
      render: (_: unknown, record: LendOrder) => record.customer?.name || '-',
    },
    {
      title: '仓库', key: 'warehouseName', width: 130,
      render: (_: unknown, record: LendOrder) => record.warehouse?.name || '-',
    },
    { title: '总数量', dataIndex: 'totalQuantity', width: 80 },
    { title: '已归还', dataIndex: 'returnedQuantity', width: 80 },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (status: string) => {
        const cfg = LEND_STATUS_MAP[status] || { text: status, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '预计归还日期', dataIndex: 'expectedReturnDate', width: 120,
      render: (val: string) => val ? dayjs(val).format('YYYY-MM-DD') : '-',
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 170 },
    {
      title: '操作', key: 'action', width: 300, fixed: 'right' as const,
      render: (_: unknown, record: LendOrder) => (
        <Space size={4}>
          {record.status === 'DRAFT' && (
            <>
              <Button type="link" size="small" onClick={() => openForm(record)}>编辑</Button>
              <Button type="link" size="small" onClick={() => handleLendOut(record.id)}>执行借出</Button>
              <Popconfirm title="确定删除此借出单吗？" onConfirm={() => handleDelete(record.id)}>
                <Button danger type="link" size="small">删除</Button>
              </Popconfirm>
            </>
          )}
          {(record.status === 'LENT' || record.status === 'PARTIALLY_RETURNED') && (
            <Button type="link" size="small" onClick={() => openReturn(record)}>归还</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="借出归还管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>
            新增借出单
          </Button>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索借出单号"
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
            placeholder="客户筛选" allowClear showSearch optionFilterProp="children" style={{ width: 160 }}
            value={filters.customerId || undefined}
            onChange={(value) => { setFilters(prev => ({ ...prev, customerId: value || '' })); setTimeout(() => fetchData(1), 0); }}
            options={customers.map(v => ({ value: v.id, label: `${v.code} - ${v.name}` }))}
          />
        </div>

        <Table<LendOrder>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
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
        title={editingId ? '编辑借出单' : '新增借出单'}
        open={formVisible}
        onOk={handleFormSubmit}
        onCancel={() => setFormVisible(false)}
        confirmLoading={formLoading}
        width={800}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Space style={{ width: '100%' }} size={16} wrap>
            <Form.Item name="customerId" label="客户" rules={[{ required: true, message: '请选择客户' }]} style={{ width: 240 }}>
              <Select showSearch optionFilterProp="children" placeholder="选择客户" options={customers.map(v => ({ value: v.id, label: `${v.code} - ${v.name}` }))} />
            </Form.Item>
            <Form.Item name="warehouseId" label="仓库" rules={[{ required: true, message: '请选择仓库' }]} style={{ width: 240 }}>
              <Select placeholder="选择仓库" options={warehouses.map(w => ({ value: w.id, label: w.name }))} />
            </Form.Item>
            <Form.Item name="expectedReturnDate" label="预计归还日期" style={{ width: 240 }}>
              <DatePicker style={{ width: '100%' }} />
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
              title: '数量', dataIndex: 'quantity', width: 120,
              render: (val: number, _: any, idx: number) => (
                <InputNumber min={1} value={val} onChange={(v) => updateItem(items[idx]._key, 'quantity', v || 1)} style={{ width: '100%' }} />
              ),
            },
            {
              title: '操作', width: 80,
              render: (_: any, __: any, idx: number) => (
                <Button danger type="link" size="small" disabled={items.length <= 1} onClick={() => removeItem(items[idx]._key)}>删除</Button>
              ),
            },
          ]}
          footer={() => <Button type="dashed" onClick={addItem} block>+ 新增行</Button>}
        />
      </Modal>

      <Modal
        title="归还"
        open={returnVisible}
        onOk={handleReturnSubmit}
        onCancel={() => setReturnVisible(false)}
        width={900}
        destroyOnClose
      >
        <Form form={returnForm} layout="vertical">
          <Form.List name="items">
            {(fields) => (
              <Table
                dataSource={fields.map((field, idx) => ({ ...field, idx }))}
                rowKey="name"
                pagination={false}
                columns={[
                  { title: '饰品编码', width: 120, render: (_: any, __: any, idx: number) => {
                    const vals = returnForm.getFieldValue('items') || [];
                    return vals[idx]?.materialCode || '-';
                  }},
                  { title: '饰品名称', width: 120, render: (_: any, __: any, idx: number) => {
                    const vals = returnForm.getFieldValue('items') || [];
                    return vals[idx]?.materialName || '-';
                  }},
                  { title: '原借出数量', width: 100, render: (_: any, __: any, idx: number) => {
                    const vals = returnForm.getFieldValue('items') || [];
                    return vals[idx]?.originalQuantity || 0;
                  }},
                  { title: '已归还', width: 80, render: (_: any, __: any, idx: number) => {
                    const vals = returnForm.getFieldValue('items') || [];
                    return vals[idx]?.alreadyReturned || 0;
                  }},
                  { title: '本次归还', width: 110, render: (_: any, __: any, idx: number) => (
                    <Form.Item {...fields[idx]} name={[fields[idx].name, 'returnQuantity']} noStyle>
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  )},
                  { title: '本次销售', width: 110, render: (_: any, __: any, idx: number) => (
                    <Form.Item {...fields[idx]} name={[fields[idx].name, 'sellQuantity']} noStyle>
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  )},
                  { title: '关联销售单', width: 150, render: (_: any, __: any, idx: number) => (
                    <Form.Item {...fields[idx]} name={[fields[idx].name, 'saleOrderId']} noStyle>
                      <Input placeholder="销售单号" style={{ width: '100%' }} />
                    </Form.Item>
                  )},
                ]}
              />
            )}
          </Form.List>
        </Form>
      </Modal>
    </>
  );
}
