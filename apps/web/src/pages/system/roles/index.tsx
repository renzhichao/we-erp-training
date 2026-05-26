import { PlusOutlined } from '@ant-design/icons';
import { Card, Table, Button, Tag, Space, Popconfirm, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import PermissionAssign from './components/PermissionAssign';
import RoleForm from './components/RoleForm';
import type { Role, PaginatedResult } from '@/types/system';
import * as systemService from '@/services/system.service';
import { useAuthStore } from '@/stores/authStore';

export default function RoleListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<Role>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [roleFormVisible, setRoleFormVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [permAssignVisible, setPermAssignVisible] = useState(false);
  const [permAssignRole, setPermAssignRole] = useState<Role | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const result = await systemService.getRoles({ page, pageSize });
      setData(result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await systemService.deleteRole(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '编码', dataIndex: 'code', width: 150 },
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (_: any, record: Role) => (
        <Tag color={record.status === 'active' ? 'green' : 'red'}>
          {record.status === 'active' ? '启用' : '禁用'}
        </Tag>
      ),
    },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    { title: '创建时间', dataIndex: 'createdAt', width: 180 },
    {
      title: '操作',
      key: 'action',
      width: 280,
      render: (_: any, record: Role) => (
        <Space>
          {hasPermission('system:role:update') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingRole(record);
                setRoleFormVisible(true);
              }}
            >
              编辑
            </Button>
          )}
          {hasPermission('system:role:assign-permission') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setPermAssignRole(record);
                setPermAssignVisible(true);
              }}
            >
              权限分配
            </Button>
          )}
          {hasPermission('system:role:delete') && (
            <Popconfirm
              title="确定要删除此角色吗？"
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
        title="角色管理"
        extra={
          hasPermission('system:role:create') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingRole(null);
                setRoleFormVisible(true);
              }}
            >
              新增角色
            </Button>
          )
        }
      >
        <Table<Role>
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
      <RoleForm
        visible={roleFormVisible}
        editingRole={editingRole}
        onCancel={() => setRoleFormVisible(false)}
        onSuccess={() => {
          setRoleFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
      <PermissionAssign
        visible={permAssignVisible}
        role={permAssignRole}
        onCancel={() => setPermAssignVisible(false)}
        onSuccess={() => {
          setPermAssignVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
    </>
  );
}
