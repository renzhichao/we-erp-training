import {
  ShoppingCartOutlined,
  DollarOutlined,
  DatabaseOutlined,
  CreditCardOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Card, Row, Col, Progress } from 'antd';
import type { DashboardOverview } from '@/services/dashboard.service';

interface KpiCardsProps {
  data: DashboardOverview;
}

export default function KpiCards({ data }: KpiCardsProps) {
  const kpi = data.kpi;

  const cards = [
    {
      title: '今日销售额',
      value: `¥${kpi.todaySales.toLocaleString()}`,
      change: kpi.monthSalesGrowth,
      icon: <ShoppingCartOutlined style={{ fontSize: 28, color: '#1890ff' }} />,
    },
    {
      title: '本月销售额',
      value: `¥${kpi.monthSales.toLocaleString()}`,
      icon: <DollarOutlined style={{ fontSize: 28, color: '#52c41a' }} />,
    },
    {
      title: '库存总量',
      value: kpi.inventoryTotal.toLocaleString(),
      icon: <DatabaseOutlined style={{ fontSize: 28, color: '#722ed1' }} />,
    },
    {
      title: '应收账款',
      value: `¥${kpi.receivableAmount.toLocaleString()}`,
      icon: <CreditCardOutlined style={{ fontSize: 28, color: '#fa8c16' }} />,
    },
    {
      title: '待处理订单',
      value: kpi.pendingOrders.toLocaleString(),
      icon: <FileTextOutlined style={{ fontSize: 28, color: '#eb2f96' }} />,
    },
  ];

  return (
    <Row gutter={[16, 16]}>
      {cards.map((card, index) => (
        <Col xs={24} sm={12} lg={index === 1 ? 6 : 4} key={card.title}>
          <Card size="small" styles={{ body: { padding: 16 } }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 13, color: '#8c8c8c', marginBottom: 4 }}>{card.title}</div>
                <div style={{ fontSize: 22, fontWeight: 600, color: '#262626' }}>{card.value}</div>
                {'change' in card && typeof card.change === 'number' && (
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    <span style={{ color: card.change >= 0 ? '#52c41a' : '#ff4d4f' }}>
                      {card.change >= 0 ? '↑' : '↓'} {Math.abs(card.change).toFixed(1)}%
                    </span>
                    <span style={{ color: '#8c8c8c', marginLeft: 4 }}>vs 去年同期</span>
                  </div>
                )}
              </div>
              <div>{card.icon}</div>
            </div>
          </Card>
        </Col>
      ))}
    </Row>
  );
}
