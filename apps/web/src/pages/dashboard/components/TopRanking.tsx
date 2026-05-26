import { Card, Row, Col, Table, Tag } from 'antd';
import type { DashboardOverview } from '@/services/dashboard.service';

interface TopRankingProps {
  topProducts: DashboardOverview['topProducts'];
  topSellers: DashboardOverview['topSellers'];
}

export default function TopRanking({ topProducts, topSellers }: TopRankingProps) {
  const productColumns = [
    {
      title: '排名',
      width: 60,
      render: (_: unknown, __: unknown, index: number) => (
        <Tag color={index < 3 ? ['gold', 'silver', '#cd7f32'][index] : 'default'}>
          {index + 1}
        </Tag>
      ),
    },
    {
      title: '产品',
      dataIndex: 'name',
      ellipsis: true,
      render: (name: string, record: DashboardOverview['topProducts'][0]) =>
        name || record.materialCode,
    },
    {
      title: '销量',
      dataIndex: 'saleCount',
      width: 100,
      align: 'right' as const,
      render: (val: number) => val.toLocaleString(),
    },
  ];

  const sellerColumns = [
    {
      title: '排名',
      width: 60,
      render: (_: unknown, __: unknown, index: number) => (
        <Tag color={index < 3 ? ['gold', 'silver', '#cd7f32'][index] : 'default'}>
          {index + 1}
        </Tag>
      ),
    },
    { title: '员工', dataIndex: 'operatorName', ellipsis: true },
    {
      title: '操作次数',
      dataIndex: 'saleCount',
      width: 120,
      align: 'right' as const,
      render: (val: number) => val.toLocaleString(),
    },
  ];

  return (
    <Row gutter={16}>
      <Col span={12}>
        <Card title="热销产品 Top5" size="small">
          <Table
            columns={productColumns}
            dataSource={topProducts}
            rowKey="materialId"
            pagination={false}
            size="small"
            showHeader={false}
          />
        </Card>
      </Col>
      <Col span={12}>
        <Card title="销售之星 Top5" size="small">
          <Table
            columns={sellerColumns}
            dataSource={topSellers}
            rowKey="operatorId"
            pagination={false}
            size="small"
            showHeader={false}
          />
        </Card>
      </Col>
    </Row>
  );
}
