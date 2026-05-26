import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tabs, Tag, Space, Input, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import VendorForm from './components/VendorForm';
import type { Vendor } from '@/types/base';
import type { PaginatedResult } from '@/types/system';
import * as baseService from '@/services/base.service';
import { useAuthStore } from '@/stores/authStore';

const VENDOR_TYPE_MAP: Record<string, string> = {
  customer: '客户',
  supplier: '供应商',
};

const statusColorMap: Record<string, string> = {
  active: 'green',
  inactive: 'red',
};

const statusTextMap: Record<string, string> = {
  active: '启用',
  inactive: '禁用',
};

export default function VendorListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<Vendor>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [keyword, setKeyword] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [formVisible, setFormVisible] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await baseService.getVendors({
          page,
          pageSize,
          keyword: keyword || undefined,
          type: activeTab === 'all' ? undefined : activeTab,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [keyword, activeTab],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await baseService.deleteVendor(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 130 },
    { title: '名称', dataIndex: 'name', width: 130 },
    {
      title: '类型',
      dataIndex: 'type',
      width: 80,
      render: (type: string) => {
        const colorMap: Record<string, string> = { customer: 'blue', supplier: 'orange' };
        return <Tag color={colorMap[type]}>{VENDOR_TYPE_MAP[type] || type}</Tag>;
      },
    },
    { title: '联系人', dataIndex: 'contactPerson', width: 100 },
    { title: '电话', dataIndex: 'phone', width: 130 },
    { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (status: string) => (
        <Tag color={statusColorMap[status]}>{statusTextMap[status]}</Tag>
      ),
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: Vendor) => (
        <Space>
          {hasPermission('base:vendor:update') && (
            <Button type="link" size="small" onClick={() => {
              setEditingVendor(record);
              setFormVisible(true);
            }}>
              编辑
            </Button>
          )}
          {hasPermission('base:vendor:delete') && (
            <Popconfirm title="确定删除此客商吗？" onConfirm={() => handleDelete(record.id)}>
              <Button danger type="link" size="small">删除</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const tabItems = [
    { key: 'all', label: '全部' },
    { key: 'customer', label: '客户' },
    { key: 'supplier', label: '供应商' },
  ];

  return (
    <>
      <Card
        title="客商管理"
        extra={
          hasPermission('base:vendor:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => {
              setEditingVendor(null);
              setFormVisible(true);
            }}>
              新增客商
            </Button>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input.Search
            placeholder="搜索客商名称/编码/电话"
            allowClear
            style={{ width: 280 }}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(value) => {
              setKeyword(value);
              fetchData(1);
            }}
            enterButton={<SearchOutlined />}
          />
        </div>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            setActiveTab(key);
            fetchData(1);
          }}
          items={tabItems}
        />
        <Table<Vendor>
          columns={columns}
          dataSource={data.items}
          rowKey="id"
          loading={loading}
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
      <VendorForm
        visible={formVisible}
        editingVendor={editingVendor}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
    </>
  );
}
