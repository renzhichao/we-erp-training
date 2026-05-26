import { PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, InputNumber, Modal, Select, Tag, message, Popconfirm } from 'antd';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import * as financeService from '@/services/finance.service';

const CHARGE_TYPE_MAP: Record<string, string> = {
  rent: '租金',
  utility: '水电',
  salary: '工资',
  logistics: '物流',
  office: '办公',
  other: '其他',
};

const STATUS_MAP: Record<string, { text: string; color: string }> = {
  DRAFT: { text: '草稿', color: 'default' },
  APPROVED: { text: '已审批', color: 'success' },
  REJECTED: { text: '已驳回', color: 'error' },
};

const CHARGE_TYPE_OPTIONS = Object.entries(CHARGE_TYPE_MAP).map(([value, label]) => ({ value, label }));

export default function ChargeListPage() {
  const actionRef = useRef<ActionType>();
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editingId) {
      await financeService.updateCharge(editingId, values);
      message.success('更新成功');
    } else {
      await financeService.createCharge(values);
      message.success('创建成功');
    }
    setModalOpen(false);
    form.resetFields();
    actionRef.current?.reload();
  };

  const handleDelete = async (id: string) => {
    await financeService.deleteCharge(id);
    message.success('删除成功');
    actionRef.current?.reload();
  };

  const handleApprove = async (id: string) => {
    await financeService.approveCharge(id);
    message.success('审批通过');
    actionRef.current?.reload();
  };

  const handleReject = async () => {
    if (!rejectingId || !rejectReason) return;
    await financeService.rejectCharge(rejectingId, rejectReason);
    message.success('已驳回');
    setRejectModalOpen(false);
    setRejectReason('');
    setRejectingId(null);
    actionRef.current?.reload();
  };

  const openEdit = (record: any) => {
    setEditingId(record.id);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditingId(null);
    form.resetFields();
    setModalOpen(true);
  };

  const columns: ProColumns[] = [
    { title: '费用单号', dataIndex: 'chargeNo', key: 'chargeNo', width: 150 },
    { title: '客商', dataIndex: 'vendorName', key: 'vendorName', width: 130, ellipsis: true },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (_, record) => <Tag>{CHARGE_TYPE_MAP[record.type] || record.type}</Tag>,
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      render: (_, record) => `¥${record.amount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (_, record) => {
        const cfg = STATUS_MAP[record.status] || { text: record.status, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (_, record) => dayjs(record.createdAt).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_, record) => (
        <>
          {record.status === 'DRAFT' && (
            <>
              <Button type="link" size="small" onClick={() => openEdit(record)}>
                编辑
              </Button>
              <Popconfirm title="确定删除此费用单吗？" onConfirm={() => handleDelete(record.id)}>
                <Button danger type="link" size="small">
                  删除
                </Button>
              </Popconfirm>
              <Button type="link" size="small" onClick={() => handleApprove(record.id)}>
                审批
              </Button>
              <Button
                type="link"
                size="small"
                onClick={() => {
                  setRejectingId(record.id);
                  setRejectReason('');
                  setRejectModalOpen(true);
                }}
              >
                驳回
              </Button>
            </>
          )}
        </>
      ),
    },
  ];

  return (
    <PageContainer>
      <ProTable
        actionRef={actionRef}
        columns={columns}
        rowKey="id"
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const res = await financeService.getCharges({ page: current, pageSize, ...rest });
          return { data: res.items || res.data || [], success: true, total: res.total || 0 };
        }}
        toolbar={{
          actions: [
            <Button key="add" type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增费用单
            </Button>,
          ],
        }}
        search={{
          labelWidth: 'auto',
          defaultCollapsed: true,
        }}
        pagination={{
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
        }}
      />
      <Modal
        title={editingId ? '编辑费用单' : '新增费用单'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="vendorId" label="客商" rules={[{ required: true, message: '请选择客商' }]}>
            <Select showSearch placeholder="请选择客商" optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
            <Select placeholder="请选择类型" options={CHARGE_TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="amount" label="金额" rules={[{ required: true, message: '请输入金额' }]}>
            <InputNumber min={0} precision={2} prefix="¥" style={{ width: '100%' }} placeholder="请输入金额" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="请输入描述" />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title="驳回原因"
        open={rejectModalOpen}
        onOk={handleReject}
        onCancel={() => {
          setRejectModalOpen(false);
          setRejectReason('');
          setRejectingId(null);
        }}
        okButtonProps={{ disabled: !rejectReason }}
      >
        <Input.TextArea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="请输入驳回原因"
        />
      </Modal>
    </PageContainer>
  );
}
