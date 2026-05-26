import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import { Tag, Button, message } from 'antd';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import { useRef } from 'react';
import dayjs from 'dayjs';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import * as financeService from '@/services/finance.service';

const TYPE_MAP: Record<string, { text: string; color: string }> = {
  INCOME: { text: '收入', color: 'success' },
  EXPENSE: { text: '支出', color: 'error' },
};

const DIRECTION_MAP: Record<string, { text: string; icon: React.ReactNode }> = {
  IN: { text: '收款', icon: <ArrowDownOutlined style={{ color: '#52c41a' }} /> },
  OUT: { text: '付款', icon: <ArrowUpOutlined style={{ color: '#f5222d' }} /> },
};

export default function TransactionListPage() {
  const actionRef = useRef<ActionType>();

  const columns: ProColumns[] = [
    { title: '流水号', dataIndex: 'transactionNo', key: 'transactionNo', width: 150 },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 90,
      render: (_, record) => {
        const cfg = TYPE_MAP[record.type] || { text: record.type, color: 'default' };
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: '方向',
      dataIndex: 'direction',
      key: 'direction',
      width: 90,
      render: (_, record) => {
        const cfg = DIRECTION_MAP[record.direction] || { text: record.direction, icon: null };
        return (
          <span>
            {cfg.icon}
            <span style={{ marginLeft: 4 }}>{cfg.text}</span>
          </span>
        );
      },
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      render: (_, record) => {
        const color = record.direction === 'IN' ? '#52c41a' : '#f5222d';
        const prefix = record.direction === 'IN' ? '+' : '-';
        return (
          <span style={{ color, fontWeight: 500 }}>
            {prefix}¥{record.amount?.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
          </span>
        );
      },
    },
    { title: '客商', dataIndex: 'vendorName', key: 'vendorName', width: 130, ellipsis: true },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (_, record) => record.description || <span style={{ color: '#999' }}>-</span>,
    },
    {
      title: '交易日期',
      dataIndex: 'transactionDate',
      key: 'transactionDate',
      width: 180,
      sorter: true,
      defaultSortOrder: 'descend',
      render: (_, record) => dayjs(record.transactionDate).format('YYYY-MM-DD HH:mm'),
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
          const res = await financeService.getTransactions({ page: current, pageSize, ...rest });
          return { data: res.items || res.data || [], success: true, total: res.total || 0 };
        }}
        toolbar={{
          actions: [
            <Button
              key="export"
              onClick={() => {
                message.info('导出功能开发中');
              }}
            >
              导出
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
    </PageContainer>
  );
}
