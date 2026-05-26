import { PlusOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tag, Space, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import CategoryForm from './components/CategoryForm';
import type { Category } from '@/types/base';
import * as baseService from '@/services/base.service';
import { useAuthStore } from '@/stores/authStore';

export default function CategoryListPage() {
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [parentCategory, setParentCategory] = useState<Category | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await baseService.getCategories({ page: 1, pageSize: 999 });
      setCategories(result.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await baseService.deleteCategory(id);
    message.success('删除成功');
    fetchData();
  };

  const moveUp = (index: number) => {
    if (index <= 0) return;
    const list = [...categories];
    [list[index - 1], list[index]] = [list[index], list[index - 1]];
    setCategories(list);
  };

  const moveDown = (index: number) => {
    if (index >= categories.length - 1) return;
    const list = [...categories];
    [list[index], list[index + 1]] = [list[index + 1], list[index]];
    setCategories(list);
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 150 },
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '层级',
      dataIndex: 'level',
      width: 80,
      render: (level: number) => (level === 1 ? '大类' : level === 2 ? '小类' : `${level}级`),
    },
    {
      title: '上级分类',
      dataIndex: 'parentId',
      width: 150,
      render: (parentId: string) => {
        if (!parentId) return <Tag>顶级</Tag>;
        const parent = categories.find((c) => c.id === parentId);
        return parent ? parent.name : '-';
      },
    },
    { title: '排序号', dataIndex: 'sortOrder', width: 80 },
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
    {
      title: '操作',
      key: 'action',
      width: 320,
      render: (_: any, record: Category, index: number) => (
        <Space>
          <Button type="link" size="small" onClick={() => moveUp(index)} icon={<ArrowUpOutlined />} />
          <Button type="link" size="small" onClick={() => moveDown(index)} icon={<ArrowDownOutlined />} />
          {hasPermission('base:category:create') && (
            <Button type="link" size="small" onClick={() => {
              setParentCategory(record);
              setEditingCategory(null);
              setFormVisible(true);
            }}>
              新增子分类
            </Button>
          )}
          {hasPermission('base:category:update') && (
            <Button type="link" size="small" onClick={() => {
              setEditingCategory(record);
              setParentCategory(null);
              setFormVisible(true);
            }}>
              编辑
            </Button>
          )}
          {hasPermission('base:category:delete') && (
            <Popconfirm title="确定删除此分类吗？删除后不可恢复。" onConfirm={() => handleDelete(record.id)}>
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
        title="分类管理"
        extra={
          hasPermission('base:category:create') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingCategory(null);
                setParentCategory(null);
                setFormVisible(true);
              }}
            >
              新增分类
            </Button>
          )
        }
      >
        <Table<Category>
          columns={columns}
          dataSource={categories}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      </Card>
      <CategoryForm
        visible={formVisible}
        editingCategory={editingCategory}
        parentCategory={parentCategory}
        categories={categories}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData();
        }}
      />
    </>
  );
}
