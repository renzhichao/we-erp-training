import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tag, Space, Input, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import WarehouseForm from './components/WarehouseForm';
import type { Warehouse } from '@/types/base';
import type { PaginatedResult } from '@/types/system';
import * as baseService from '@/services/base.service';
import { useAuthStore } from '@/stores/authStore';

export default function WarehouseListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<Warehouse>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [keyword, setKeyword] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await baseService.getWarehouses({
          page,
          pageSize,
          keyword: keyword || undefined,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [keyword],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await baseService.deleteWarehouse(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 150 },
    { title: '名称', dataIndex: 'name', width: 150 },
    { title: '联系人', dataIndex: 'contactPerson', width: 120 },
    { title: '联系电话', dataIndex: 'phone', width: 130 },
    { title: '地址', dataIndex: 'address', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'red'}>
          {status === 'active' ? '启用' : '禁用'}
        </Tag>
      ),
    },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: Warehouse) => (
        <Space>
          {hasPermission('base:warehouse:update') && (
            <Button type="link" size="small" onClick={() => {
              setEditingWarehouse(record);
              setFormVisible(true);
            }}>
              编辑
            </Button>
          )}
          {hasPermission('base:warehouse:delete') && (
            <Popconfirm title="确定删除此仓库吗？" onConfirm={() => handleDelete(record.id)}>
              <Button danger type="link" size="small">删除</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="仓库管理"
        extra={
          hasPermission('base:warehouse:create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => {
              setEditingWarehouse(null);
              setFormVisible(true);
            }}>
              新增仓库
            </Button>
          )
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Input.Search
            placeholder="搜索仓库名称/编码"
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
        <Table<Warehouse>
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
      <WarehouseForm
        visible={formVisible}
        editingWarehouse={editingWarehouse}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
    </>
  );
}
