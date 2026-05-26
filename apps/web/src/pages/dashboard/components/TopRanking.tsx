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
      dataIndex: 'rank',
      width: 60,
      render: (rank: number) => (
        <Tag color={rank <= 3 ? ['gold', 'silver', '#cd7f32'][rank - 1] : 'default'}>
          {rank}
        </Tag>
      ),
    },
    { title: '产品', dataIndex: 'name', ellipsis: true },
    {
      title: '销量',
      dataIndex: 'sales',
      width: 100,
      align: 'right' as const,
      render: (val: number) => val.toLocaleString(),
    },
  ];

  const sellerColumns = [
    {
      title: '排名',
      dataIndex: 'rank',
      width: 60,
      render: (rank: number) => (
        <Tag color={rank <= 3 ? ['gold', 'silver', '#cd7f32'][rank - 1] : 'default'}>
          {rank}
        </Tag>
      ),
    },
    { title: '员工', dataIndex: 'name', ellipsis: true },
    {
      title: '销售额',
      dataIndex: 'amount',
      width: 120,
      align: 'right' as const,
      render: (val: number) => `¥${val.toLocaleString()}`,
    },
  ];

  return (
    <Row gutter={16}>
      <Col span={12}>
        <Card title="热销产品 Top5" size="small">
          <Table
            columns={productColumns}
            dataSource={topProducts}
            rowKey="rank"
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
            rowKey="rank"
            pagination={false}
            size="small"
            showHeader={false}
          />
        </Card>
      </Col>
    </Row>
  );
}
