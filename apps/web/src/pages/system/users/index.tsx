import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Select,
  Input,
  Popconfirm,
  message,
  Modal,
} from 'antd';
import { useState, useEffect, useCallback } from 'react';
import UserForm from './components/UserForm';
import type { User, Role, PaginatedResult } from '@/types/system';
import * as systemService from '@/services/system.service';
import { useAuthStore } from '@/stores/authStore';

export default function UserListPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PaginatedResult<User>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  });
  const [roles, setRoles] = useState<Role[]>([]);
  const [keyword, setKeyword] = useState('');
  const [roleId, setRoleId] = useState<string | undefined>();
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [formVisible, setFormVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const { hasPermission } = useAuthStore();

  const fetchData = useCallback(
    async (page = 1, pageSize = 10) => {
      setLoading(true);
      try {
        const result = await systemService.getUsers({
          page,
          pageSize,
          keyword: keyword || undefined,
          roleId,
          status: statusFilter,
        });
        setData(result);
      } finally {
        setLoading(false);
      }
    },
    [keyword, roleId, statusFilter],
  );

  useEffect(() => {
    systemService
      .getRoles({ page: 1, pageSize: 999 })
      .then((res) => setRoles(res.items));
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id: string) => {
    await systemService.deleteUser(id);
    message.success('删除成功');
    fetchData(data.page, data.pageSize);
  };

  const handleToggleStatus = async (id: string) => {
    const user = await systemService.toggleUserStatus(id);
    message.success(
      user.status === 'active' ? '用户已启用' : '用户已禁用',
    );
    fetchData(data.page, data.pageSize);
  };

  const handleResetPassword = async (id: string, name: string) => {
    const result = await systemService.resetPassword(id);
    Modal.info({
      title: `密码已重置 - ${name}`,
      content: (
        <div>
          <p>临时密码:</p>
          <p
            style={{
              fontSize: 20,
              fontWeight: 'bold',
              textAlign: 'center',
              color: '#1890ff',
              letterSpacing: 2,
            }}
          >
            {result.tempPassword}
          </p>
          <p style={{ color: '#999', fontSize: 12 }}>
            请提醒用户尽快修改密码
          </p>
        </div>
      ),
    });
    fetchData(data.page, data.pageSize);
  };

  const columns = [
    { title: '用户名', dataIndex: 'username', width: 120 },
    { title: '姓名', dataIndex: 'realName', width: 100 },
    { title: '手机号', dataIndex: 'phone', width: 130 },
    { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
    {
      title: '角色',
      dataIndex: 'roles',
      width: 180,
      render: (_: any, record: User) => (
        <Space size={4} wrap>
          {record.roles.map((role) => (
            <Tag key={role.id}>{role.name}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (_: any, record: User) => (
        <Tag color={record.status === 'active' ? 'green' : 'red'}>
          {record.status === 'active' ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '最后登录',
      dataIndex: 'lastLoginAt',
      width: 180,
    },
    {
      title: '操作',
      key: 'action',
      width: 300,
      render: (_: any, record: User) => (
        <Space>
          {hasPermission('system:user:update') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditingUser(record);
                setFormVisible(true);
              }}
            >
              编辑
            </Button>
          )}
          {hasPermission('system:user:reset-password') && (
            <Popconfirm
              title="确定要重置此用户的密码吗？"
              onConfirm={() =>
                handleResetPassword(record.id, record.realName || record.username)
              }
            >
              <Button type="link" size="small">
                重置密码
              </Button>
            </Popconfirm>
          )}
          {hasPermission('system:user:update') && (
            <Popconfirm
              title={`确定要${record.status === 'active' ? '禁用' : '启用'}此用户吗？`}
              onConfirm={() => handleToggleStatus(record.id)}
            >
              <Button type="link" size="small">
                {record.status === 'active' ? '禁用' : '启用'}
              </Button>
            </Popconfirm>
          )}
          {hasPermission('system:user:delete') && (
            <Popconfirm
              title="确定要删除此用户吗？"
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
        title="用户管理"
        extra={
          hasPermission('system:user:create') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingUser(null);
                setFormVisible(true);
              }}
            >
              新增用户
            </Button>
          )
        }
      >
        <div
          style={{
            marginBottom: 16,
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <Input.Search
            placeholder="搜索用户名/姓名/手机/邮箱"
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
          <Select
            placeholder="选择角色"
            allowClear
            style={{ width: 150 }}
            value={roleId}
            onChange={(value) => {
              setRoleId(value);
              fetchData(1);
            }}
            options={roles.map((r) => ({ label: r.name, value: r.id }))}
          />
          <Select
            placeholder="选择状态"
            allowClear
            style={{ width: 120 }}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              fetchData(1);
            }}
            options={[
              { label: '启用', value: 'active' },
              { label: '禁用', value: 'inactive' },
            ]}
          />
        </div>
        <Table<User>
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
      <UserForm
        visible={formVisible}
        editingUser={editingUser}
        onCancel={() => setFormVisible(false)}
        onSuccess={() => {
          setFormVisible(false);
          fetchData(data.page, data.pageSize);
        }}
      />
    </>
  );
}
