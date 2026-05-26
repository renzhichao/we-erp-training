import { PlusOutlined, SearchOutlined, EyeOutlined, CheckCircleOutlined, StopOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Input, message, Modal } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { PaginatedResult } from '@/types/system';
import * as saleService from '@/services/sale.service';
import * as baseService from '@/services/base.service';
import type { SaleOrder } from '@/services/sale.service';
import type { Vendor, Warehouse } from '@/types/base';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';
import { useAuthStore } from '@/stores/authStore';
import SaleForm from './components/SaleForm';
import SaleDetail from './components/SaleDetail';

const STATUS_OPTIONS = [
  { value: 'draft', label: '草稿' },
  { value: 'confirmed', label: '已确认' },
  { value: 'cancelled', label: '已取消' },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: 'unpaid', label: '未支付' },
  { value: 'partial', label: '部分支付' },
  { value: 'paid', label: '已支付' },
];

export default function SaleOrderListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<SaleOrder>>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [customers, setCustomers] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({
    keyword: '', status: '', paymentStatus: '', customerId: '', warehouseId: '',
  });
  const [formVisible, setFormVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SaleOrder | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await saleService.getSales({
          page, pageSize,
          keyword: filters.keyword || undefined,
          status: filters.status || undefined,
          paymentStatus: filters.paymentStatus || undefined,
          customerId: filters.customerId || undefined,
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
        const [customersRes, warehousesRes] = await Promise.all([
          baseService.getVendors({ page: 1, pageSize: 1000, type: 'customer' }),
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

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConfirm = (id: string) => {
    Modal.confirm({
      title: '确认销售单',
      content: '确认后销售单状态将变为"已确认"，此操作不可撤销。是否继续？',
      onOk: async () => {
        await saleService.confirmSale(id);
        message.success('销售单已确认');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const handleCancel = (id: string) => {
    Modal.confirm({
      title: '取消销售单',
      content: '确认取消此销售单吗？',
      onOk: async () => {
        await saleService.cancelSale(id);
        message.success('销售单已取消');
        fetchData(data.page, data.pageSize);
      },
    });
  };

  const columns = [
    { title: '销售单号', dataIndex: 'orderNo', width: 160 },
    {
      title: '客户',
      key: 'customerName',
      width: 130,
      render: (_: unknown, record: SaleOrder) => record.customer?.name || '-',
    },
    {
      title: '仓库',
      key: 'warehouseName',
      width: 130,
      render: (_: unknown, record: SaleOrder) => record.warehouse?.name || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: string) => <StatusTag status={status as StatusType} />,
    },
    {
      title: '支付状态',
      dataIndex: 'paymentStatus',
      width: 100,
      render: (ps: string) => <StatusTag status={ps as StatusType} />,
    },
    {
      title: '金额',
      key: 'amount',
      width: 120,
      render: (_: unknown, record: SaleOrder) => (
        <span>{record.currency} {record.actualAmount?.toFixed(2) || '0.00'}</span>
      ),
    },
    { title: '币种', dataIndex: 'currency', width: 80 },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 260,
      fixed: 'right' as const,
      render: (_: unknown, record: SaleOrder) => (
        <Space size={4}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => {
            setSelectedOrder(record);
            setDetailVisible(true);
          }}>
            详情
          </Button>
          {record.status === 'draft' && (
            <>
              {hasPermission('sale:order:update') && (
                <Button type="link" size="small" onClick={() => {
                  setSelectedOrder(record);
                  setFormVisible(true);
                }}>
                  编辑
                </Button>
              )}
              {hasPermission('sale:order:confirm') && (
                <Button type="link" size="small" icon={<CheckCircleOutlined />} onClick={() => handleConfirm(record.id)}>
                  确认
                </Button>
              )}
            </>
          )}
          {record.status !== 'cancelled' && record.status !== 'draft' && (
            hasPermission('sale:order:cancel') && (
              <Button type="link" size="small" icon={<StopOutlined />} onClick={() => handleCancel(record.id)}>
                取消
              </Button>
            )
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="销售单管理"
        extra={
          hasPermission('sale:order:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => {
              setSelectedOrder(null);
              setFormVisible(true);
            }}>
              新增销售单
            </Button>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索销售单号/客户"
            allowClear
            style={{ width: 240 }}
            value={filters.keyword}
            onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
            onSearch={() => fetchData(1)}
            enterButton={<SearchOutlined />}
          />
          <Select
            placeholder="状态"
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
            placeholder="支付状态"
            allowClear
            style={{ width: 120 }}
            value={filters.paymentStatus || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, paymentStatus: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={PAYMENT_STATUS_OPTIONS}
          />
          <Select
            placeholder="客户"
            allowClear
            showSearch
            optionFilterProp="children"
            style={{ width: 150 }}
            value={filters.customerId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, customerId: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={customers.map(c => ({ value: c.id, label: `${c.code} - ${c.name}` }))}
          />
          <Select
            placeholder="仓库"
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

        <Table<SaleOrder>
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

      <SaleForm
        visible={formVisible}
        editingOrder={selectedOrder}
        customers={customers}
        warehouses={warehouses}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />

      <SaleDetail
        visible={detailVisible}
        order={selectedOrder}
        onCancel={() => setDetailVisible(false)}
      />
    </>
  );
}
