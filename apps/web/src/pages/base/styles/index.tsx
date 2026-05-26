import { PlusOutlined, SearchOutlined, DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tag, Space, Input, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import { CategoryCascade } from '@/components';
import StyleForm from './components/StyleForm';
import type { Style, Category } from '@/types/base';
import type { PaginatedResult } from '@/types/system';
import * as baseService from '@/services/base.service';
import { useAuthStore } from '@/stores/authStore';

export default function StyleListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<Style>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [keyword, setKeyword] = useState('');
  const [categoryId, setCategoryId] = useState<string[] | undefined>();
  const [formVisible, setFormVisible] = useState(false);
  const [editingStyle, setEditingStyle] = useState<Style | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await baseService.getStyles({
          page,
          pageSize,
          keyword: keyword || undefined,
          categoryId: categoryId ? categoryId[categoryId.length - 1] : undefined,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [keyword, categoryId],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await baseService.deleteStyle(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 150 },
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '分类',
      dataIndex: 'category',
      render: (category: Category) => category?.name || '-',
    },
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
      width: 280,
      render: (_: any, record: Style) => (
        <Space>
          {hasPermission('base:style:update') && (
            <Button type="link" size="small" onClick={() => {
              setEditingStyle(record);
              setFormVisible(true);
            }}>
              编辑
            </Button>
          )}
          {hasPermission('base:style:delete') && (
            <Popconfirm title="确定删除此款式吗？" onConfirm={() => handleDelete(record.id)}>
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
        title="款式管理"
        extra={
          <Space>
            {hasPermission('base:style:import') && (
              <Button icon={<UploadOutlined />} onClick={() => message.info('Excel导入功能将在 Phase 2 实现')}>
                导入
              </Button>
            )}
            {hasPermission('base:style:export') && (
              <Button icon={<DownloadOutlined />} onClick={() => message.info('Excel导出功能将在 Phase 2 实现')}>
                导出
              </Button>
            )}
            {hasPermission('base:style:create') && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                setEditingStyle(null);
                setFormVisible(true);
              }}>
                新增款式
              </Button>
            )}
          </Space>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Input.Search
            placeholder="搜索款式名称/编码"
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
          <div style={{ width: 240 }}>
            <CategoryCascade
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                fetchData(1);
              }}
              placeholder="选择分类筛选"
              allowParentOnly
            />
          </div>
        </div>
        <Table<Style>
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
      <StyleForm
        visible={formVisible}
        editingStyle={editingStyle}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
    </>
  );
}
