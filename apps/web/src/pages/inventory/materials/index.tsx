import { SearchOutlined, DollarOutlined, SwapOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons';
import { Card, Table, Button, Select, Space, Input } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { PaginatedResult } from '@/types/system';
import * as inventoryService from '@/services/inventory.service';
import * as baseService from '@/services/base.service';
import type { Category, Warehouse } from '@/types/base';
import type { Material } from '@/services/inventory.service';
import { StatusTag } from '@/components';
import type { StatusType } from '@/components/StatusTag';
import { useAuthStore } from '@/stores/authStore';
import MaterialDetail from './components/MaterialDetail';
import { BatchPriceAdjust, BatchTransfer, BatchStatusChange } from './components/BatchActions';

const STATUS_OPTIONS = [
  { value: 'in_stock', label: '在库' },
  { value: 'lent', label: '借出' },
  { value: 'sold', label: '已售' },
  { value: 'disposed', label: '处置' },
  { value: 'modifying', label: '改款中' },
];

export default function MaterialListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<Material>>({
    items: [], total: 0, page: 1, pageSize: 10, totalPages: 0,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [filters, setFilters] = useState({
    keyword: '', bigCateId: '', smallCateId: '', warehouseId: '', status: '',
  });
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [batchPriceVisible, setBatchPriceVisible] = useState(false);
  const [batchTransferVisible, setBatchTransferVisible] = useState(false);
  const [batchStatusVisible, setBatchStatusVisible] = useState(false);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await inventoryService.getMaterials({
          page, pageSize,
          keyword: filters.keyword || undefined,
          bigCateId: filters.bigCateId || undefined,
          smallCateId: filters.smallCateId || undefined,
          warehouseId: filters.warehouseId || undefined,
          status: filters.status || undefined,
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
        const [catesRes, whRes] = await Promise.all([
          baseService.getCategories({ page: 1, pageSize: 100 }),
          baseService.getWarehouses({ page: 1, pageSize: 100 }),
        ]);
        setCategories(catesRes.items || []);
        setWarehouses(whRes.items || []);
      } catch (error) {
        console.error('Failed to load options:', error);
      }
    };
    loadOptions();
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const bigCates = categories.filter(c => c.level === 1);
  const smallCates = categories.filter(c =>
    c.level === 2 && c.parentId === filters.bigCateId,
  );

  const columns = [
    { title: '饰品编码', dataIndex: 'code', width: 150 },
    { title: '饰品名称', dataIndex: 'name', width: 150 },
    { title: '条码', dataIndex: 'barcode', width: 130 },
    {
      title: '大类',
      key: 'bigCate',
      width: 100,
      render: (_: unknown, record: Material) => record.bigCate?.name || '-',
    },
    {
      title: '小类',
      key: 'smallCate',
      width: 100,
      render: (_: unknown, record: Material) => record.smallCate?.name || '-',
    },
    {
      title: '款式',
      key: 'styleName',
      width: 120,
      render: (_: unknown, record: Material) => record.style?.name || '-',
    },
    {
      title: '仓库',
      key: 'warehouseName',
      width: 120,
      render: (_: unknown, record: Material) => record.warehouse?.name || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (status: string) => <StatusTag status={status as StatusType} />,
    },
    {
      title: '成本价',
      dataIndex: 'costPrice',
      width: 110,
      render: (v: number) => v?.toFixed(2),
    },
    {
      title: '销售价',
      dataIndex: 'salePrice',
      width: 110,
      render: (v: number) => v?.toFixed(2),
    },
    { title: '重量(g)', dataIndex: 'weight', width: 100, render: (v: number) => v?.toFixed(3) },
    { title: '证书号', dataIndex: 'certNo', width: 140 },
    {
      title: '供应商',
      key: 'supplierName',
      width: 120,
      render: (_: unknown, record: Material) => record.supplier?.name || '-',
    },
    { title: '入库时间', dataIndex: 'inboundAt', width: 170 },
    { title: '创建时间', dataIndex: 'createdAt', width: 170 },
    {
      title: '操作',
      key: 'action',
      width: 80,
      fixed: 'right' as const,
      render: (_: unknown, record: Material) => (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => {
          setDetailId(record.id);
          setDetailVisible(true);
        }}>
          详情
        </Button>
      ),
    },
  ];

  const handleBatchSuccess = () => {
    setBatchPriceVisible(false);
    setBatchTransferVisible(false);
    setBatchStatusVisible(false);
    setSelectedRowKeys([]);
    fetchData(data.page, data.pageSize);
  };

  return (
    <>
      <Card
        title="饰品管理"
        extra={
          hasPermission('inventory:material:list') && (
            <Space>
              <Button icon={<DollarOutlined />} disabled={selectedRowKeys.length === 0} onClick={() => setBatchPriceVisible(true)}>
                批量调价
              </Button>
              <Button icon={<SwapOutlined />} disabled={selectedRowKeys.length === 0} onClick={() => setBatchTransferVisible(true)}>
                批量移库
              </Button>
              <Button icon={<EditOutlined />} disabled={selectedRowKeys.length === 0} onClick={() => setBatchStatusVisible(true)}>
                批量状态
              </Button>
            </Space>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索编码/名称/条码"
            allowClear
            style={{ width: 240 }}
            value={filters.keyword}
            onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
            onSearch={() => fetchData(1)}
            enterButton={<SearchOutlined />}
          />
          <Select
            placeholder="大类"
            allowClear
            style={{ width: 120 }}
            value={filters.bigCateId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, bigCateId: value || '', smallCateId: '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={bigCates.map(c => ({ value: c.id, label: c.name }))}
          />
          <Select
            placeholder="小类"
            allowClear
            style={{ width: 120 }}
            value={filters.smallCateId || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, smallCateId: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={smallCates.map(c => ({ value: c.id, label: c.name }))}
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
          <Select
            placeholder="状态"
            allowClear
            style={{ width: 100 }}
            value={filters.status || undefined}
            onChange={(value) => {
              setFilters(prev => ({ ...prev, status: value || '' }));
              setTimeout(() => fetchData(1), 0);
            }}
            options={STATUS_OPTIONS}
          />
        </div>

        <Table<Material>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 2200 }}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys as string[]),
          }}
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

      <MaterialDetail
        visible={detailVisible}
        materialId={detailId}
        onCancel={() => { setDetailVisible(false); setDetailId(null); }}
      />

      <BatchPriceAdjust
        visible={batchPriceVisible}
        materialIds={selectedRowKeys}
        onCancel={() => setBatchPriceVisible(false)}
        onSuccess={handleBatchSuccess}
      />

      <BatchTransfer
        visible={batchTransferVisible}
        materialIds={selectedRowKeys}
        warehouses={warehouses}
        onCancel={() => setBatchTransferVisible(false)}
        onSuccess={handleBatchSuccess}
      />

      <BatchStatusChange
        visible={batchStatusVisible}
        materialIds={selectedRowKeys}
        onCancel={() => setBatchStatusVisible(false)}
        onSuccess={handleBatchSuccess}
      />
    </>
  );
}
