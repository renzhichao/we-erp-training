import { PlusOutlined, SearchOutlined, EyeOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Card, Table, Button, Space, Input, Select, Popconfirm, message, Modal } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import InboundWizard from './components/InboundWizard';
import InboundDetail from './components/InboundDetail';
import type { InboundOrder } from '@/services/purchase.service';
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
  { value: 'closed', label: '已关闭' },
];

const TYPE_OPTIONS = [
  { value: 'purchase', label: '采购入库' },
  { value: 'return', label: '退货入库' },
  { value: 'other', label: '其他入库' },
];

const TYPE_TEXT_MAP: Record<string, string> = {
  purchase: '采购入库',
  return: '退货入库',
  other: '其他入库',
};

export default function InboundOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<InboundOrder>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    orderNo: '',
    status: '',
    vendorId: '',
    warehouseId: '',
    purchaseOrderId: '',
    inboundType: '',
  });
  const [wizardVisible, setWizardVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<InboundOrder | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await purchaseService.getInboundOrders({
          page,
          pageSize,
          orderNo: filters.orderNo || undefined,
          status: filters.status || undefined,
          vendorId: filters.vendorId || undefined,
          warehouseId: filters.warehouseId || undefined,
          purchaseOrderId: filters.purchaseOrderId || undefined,
          inboundType: filters.inboundType || undefined,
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
        const [vendorsRes, warehousesRes, poRes] = await Promise.all([
          baseService.getVendors({ page: 1, pageSize: 1000 }),
          baseService.getWarehouses({ page: 1, pageSize: 100 }),
          purchaseService.getPurchaseOrders({ page: 1, pageSize: 100, status: 'confirmed' }),
        ]);
        setVendors(vendorsRes.items || []);
        setWarehouses(warehousesRes.items || []);
        setPurchaseOrders(poRes.items || []);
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
      title: '确认入库单',
      content: '确认后将创建物料和库存记录，此操作不可撤销。是否继续？',
      onOk: async () => {
        await purchaseService.confirmInboundOrder(id);
        message.success('入库单已确认');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const handleDelete = async (id: string) => {
    await purchaseService.deleteInboundOrder(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '入库单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '类型',
      dataIndex: 'inboundType',
      width: 100,
      render: (type: string) => TYPE_TEXT_MAP[type] || type,
    },
    {
      title: '关联采购单',
      dataIndex: ['purchaseOrder', 'orderNo'],
      width: 160,
      render: (val: string) => val || '-',
    },
    {
      title: '供应商',
      dataIndex: ['vendor', 'name'],
      width: 130,
    },
    {
      title: '仓库',
      dataIndex: ['warehouse', 'name'],
      width: 130,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: string) => (
        <StatusTag status={status as StatusType} />
      ),
    },
    { title: '总数量', dataIndex: 'totalQuantity', width: 80 },
    {
      title: '总金额',
      dataIndex: 'totalAmount',
      width: 120,
      render: (amount: number, record: InboundOrder) => (
        <span>
          {record.currency} {amount?.toFixed(2) || '0.00'}
        </span>
      ),
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 220,
      fixed: 'right' as const,
      render: (_: any, record: InboundOrder) => (
        <Space size={4}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => {
            setSelectedOrder(record);
            setDetailVisible(true);
          }}>
            详情
          </Button>
          {record.status === 'draft' && (
            <>
              {hasPermission('purchase:inbound:confirm') && (
                <Button type="link" size="small" icon={<CheckCircleOutlined />} onClick={() => handleConfirm(record.id)}>
                  确认入库
                </Button>
              )}
              {hasPermission('purchase:inbound:delete') && (
                <Popconfirm title="确定删除此入库单吗？" onConfirm={() => handleDelete(record.id)}>
                  <Button danger type="link" size="small">删除</Button>
                </Popconfirm>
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
        title="入库单管理"
        extra={
          hasPermission('purchase:inbound:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => {
              setSelectedOrder(null);
              setWizardVisible(true);
            }}>
              新增入库单
            </Button>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索入库单号"
            allowClear
            style={{ width: 200 }}
            value={filters.orderNo}
            onChange={(e) => setFilters(prev => ({ ...prev, orderNo: e.target.value }))}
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
            placeholder="入库类型"
            allowClear
            style={{ width: 120 }}
            value={filters.inboundType || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, inboundType: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={TYPE_OPTIONS}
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
            options={vendors.map(v => ({ value: v.id, label: v.name }))}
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

        <Table<InboundOrder>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1400 }}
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

      <InboundWizard
        visible={wizardVisible}
        vendors={vendors}
        warehouses={warehouses}
        purchaseOrders={purchaseOrders}
        onCancel={() => setWizardVisible(false)}
        onSuccess={() => {
          setWizardVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />

      <InboundDetail
        visible={detailVisible}
        order={selectedOrder}
        onCancel={() => setDetailVisible(false)}
      />
    </>
  );
}
