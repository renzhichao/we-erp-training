import { PlusOutlined, SearchOutlined, EyeOutlined, CheckCircleOutlined, StopOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Input, Popconfirm, message, Modal } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import OrderForm from './components/OrderForm';
import OrderDetail from './components/OrderDetail';
import InboundSummary from './components/InboundSummary';
import type { PurchaseOrder } from '@/services/purchase.service';
import type { PaginatedResult } from '@/types/system';
import * as purchaseService from '@/services/purchase.service';
import * as baseService from '@/services/base.service';
import type { Vendor, Warehouse } from '@/types/base';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';
import { useAuthStore } from '@/stores/authStore';

const STATUS_OPTIONS = [
  { value: 'draft', label: '草稿' },
  { value: 'confirmed', label: '已确认' },
  { value: 'inbound', label: '入库中' },
  { value: 'closed', label: '已关闭' },
];

export default function PurchaseOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<PurchaseOrder>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({
    keyword: '',
    status: '',
    vendorId: '',
    warehouseId: '',
  });
  const [formVisible, setFormVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [summaryVisible, setSummaryVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await purchaseService.getPurchaseOrders({
          page,
          pageSize,
          keyword: filters.keyword || undefined,
          status: filters.status || undefined,
          vendorId: filters.vendorId || undefined,
          warehouseId: filters.warehouseId || undefined,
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
        const [vendorsRes, warehousesRes] = await Promise.all([
          baseService.getVendors({ page: 1, pageSize: 1000, type: 'supplier' }),
          baseService.getWarehouses({ page: 1, pageSize: 100 }),
        ]);
        setVendors(vendorsRes.items || []);
        setWarehouses(warehousesRes.items || []);
      } catch (error) {
        console.error('Failed to load options:', error);
      }
    };
    loadOptions();
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConfirm = async (id: string) => {
    Modal.confirm({
      title: '确认采购单',
      content: '确认后采购单状态将变为"已确认"，此操作不可撤销。是否继续？',
      onOk: async () => {
        await purchaseService.confirmPurchaseOrder(id);
        message.success('采购单已确认');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const handleClose = async (id: string) => {
    Modal.confirm({
      title: '关闭采购单',
      content: '确认关闭此采购单吗？此操作不可撤销。',
      onOk: async () => {
        await purchaseService.closePurchaseOrder(id);
        message.success('采购单已关闭');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const handleDelete = async (id: string) => {
    await purchaseService.deletePurchaseOrder(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '采购单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '供应商',
      key: 'vendorName',
      width: 130,
      render: (_: unknown, record: PurchaseOrder) => record.vendor?.name || '-',
    },
    {
      title: '仓库',
      key: 'warehouseName',
      width: 130,
      render: (_: unknown, record: PurchaseOrder) => record.warehouse?.name || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: string) => (
        <StatusTag status={status as StatusType} />
      ),
    },
    {
      title: '金额',
      key: 'amount',
      width: 120,
      render: (_: unknown, record: PurchaseOrder) => (
        <span>
          {record.currency} {record.totalAmount?.toFixed(2) || '0.00'}
        </span>
      ),
    },
    { title: '币种', dataIndex: 'currency', width: 80 },
    { title: '汇率', dataIndex: 'exchangeRate', width: 80 },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 280,
      fixed: 'right' as const,
      render: (_: unknown, record: PurchaseOrder) => (
        <Space size={4}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => {
            setSelectedOrder(record);
            setDetailVisible(true);
          }}>
            详情
          </Button>
          {record.status !== 'closed' && (
            <Button type="link" size="small" onClick={() => {
              setSelectedOrder(record);
              setSummaryVisible(true);
            }}>
              入库汇总
            </Button>
          )}
          {record.status === 'draft' && (
            <>
              {hasPermission('purchase:order:update') && (
                <Button type="link" size="small" onClick={() => {
                  setSelectedOrder(record);
                  setFormVisible(true);
                }}>
                  编辑
                </Button>
              )}
              {hasPermission('purchase:order:confirm') && (
                <Button type="link" size="small" icon={<CheckCircleOutlined />} onClick={() => handleConfirm(record.id)}>
                  确认
                </Button>
              )}
              {hasPermission('purchase:order:delete') && (
                <Popconfirm title="确定删除此采购单吗？" onConfirm={() => handleDelete(record.id)}>
                  <Button danger type="link" size="small">删除</Button>
                </Popconfirm>
              )}
            </>
          )}
          {(record.status === 'confirmed' || record.status === 'inbound') && (
            <>
              {hasPermission('purchase:order:close') && (
                <Button type="link" size="small" icon={<StopOutlined />} onClick={() => handleClose(record.id)}>
                  关闭
                </Button>
              )}
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="采购单管理"
        extra={
          hasPermission('purchase:order:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => {
              setSelectedOrder(null);
              setFormVisible(true);
            }}>
              新增采购单
            </Button>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索采购单号/供应商"
            allowClear
            style={{ width: 240 }}
            value={filters.keyword}
            onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
            onSearch={() => fetchData(1)}
            enterButton={<SearchOutlined />}
          />
          <Select
            placeholder="状态筛选"
            allowClear
            style={{ width: 120 }}
            value={filters.status || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, status: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={STATUS_OPTIONS}
          />
          <Select
            placeholder="供应商筛选"
            allowClear
            showSearch
            optionFilterProp="children"
            style={{ width: 150 }}
            value={filters.vendorId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, vendorId: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={vendors.map(v => ({ value: v.id, label: `${v.code} - ${v.name}` }))}
          />
          <Select
            placeholder="仓库筛选"
            allowClear
            style={{ width: 130 }}
            value={filters.warehouseId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, warehouseId: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={warehouses.map(w => ({ value: w.id, label: w.name }))}
          />
        </div>

        <Table<PurchaseOrder>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1300 }}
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

      <OrderForm
        visible={formVisible}
        editingOrder={selectedOrder}
        vendors={vendors}
        warehouses={warehouses}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />

      <OrderDetail
        visible={detailVisible}
        order={selectedOrder}
        onCancel={() => setDetailVisible(false)}
      />

      <InboundSummary
        visible={summaryVisible}
        orderId={selectedOrder?.id}
        onCancel={() => setSummaryVisible(false)}
      />
    </>
  );
}
