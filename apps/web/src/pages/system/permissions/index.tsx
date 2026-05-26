import { PlusOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tag, Space, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import PermissionForm from './components/PermissionForm';
import type { PermissionNode } from '@/types/system';
import * as systemService from '@/services/system.service';
import { useAuthStore } from '@/stores/authStore';

export default function PermissionListPage() {
  const [loading, setLoading] = useState(false);
  const [treeData, setTreeData] = useState<PermissionNode[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [editingPermission, setEditingPermission] =
    useState<PermissionNode | null>(null);
  const [parentPermission, setParentPermission] =
    useState<PermissionNode | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const nodes = await systemService.getPermissionTree();
      setTreeData(nodes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await systemService.deletePermission(id);
    message.success('删除成功');
    fetchData();
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 200 },
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '模块',
      dataIndex: 'module',
      width: 100,
      render: (_: any, record: PermissionNode) => {
        const labelMap: Record<string, string> = {
          auth: '认证',
          system: '系统',
          base: '基础',
          purchase: '采购',
          sale: '销售',
          inventory: '库存',
          finance: '财务',
        };
        return labelMap[record.module] || record.module;
      },
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 80,
      render: (_: any, record: PermissionNode) => {
        const colorMap: Record<string, string> = {
          menu: 'blue',
          button: 'green',
          api: 'orange',
        };
        const labelMap: Record<string, string> = {
          menu: '菜单',
          button: '按钮',
          api: '接口',
        };
        return (
          <Tag color={colorMap[record.type] || 'default'}>
            {labelMap[record.type] || record.type}
          </Tag>
        );
      },
    },
    {
      title: '排序',
      dataIndex: 'sortOrder',
      width: 60,
    },
    {
      title: '操作',
      key: 'action',
      width: 250,
      render: (_: any, record: PermissionNode) => (
        <Space>
          {hasPermission('system:permission:create') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingPermission(null);
                setParentPermission(record);
                setFormVisible(true);
              }}
            >
              新增子权限
            </Button>
          )}
          {hasPermission('system:permission:update') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingPermission(record);
                setParentPermission(null);
                setFormVisible(true);
              }}
            >
              编辑
            </Button>
          )}
          {hasPermission('system:permission:delete') && (
            <Popconfirm
              title="确定要删除此权限吗？若有子权限将一并删除"
              onConfirm={() => handleDelete(record.id)}
            >
              <Button danger type="link" size="small">
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Card
        title="权限管理"
        extra={
          hasPermission('system:permission:create') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingPermission(null);
                setParentPermission(null);
                setFormVisible(true);
              }}
            >
              新增根权限
            </Button>
          )
        }
      >
        <Table<PermissionNode>
          columns={columns}
          dataSource={treeData}
          rowKey="id"
          loading={loading}
          pagination={false}
          defaultExpandAllRows
        />
      </Card>
      <PermissionForm
        visible={formVisible}
        editingPermission={
          editingPermission as any
        }
        parentId={parentPermission?.id}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData();
        }}
      />
    </>
  );
}
