import { Row, Col, Spin, Button, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import AlertList from './components/AlertList';
import CategoryPie from './components/CategoryPie';
import KpiCards from './components/KpiCards';
import RecentActivity from './components/RecentActivity';
import SalesTrend from './components/SalesTrend';
import TopRanking from './components/TopRanking';
import type { DashboardOverview } from '@/services/dashboard.service';
import { getDashboardOverview } from '@/services/dashboard.service';

const EMPTY_DATA: DashboardOverview = {
  todaySales: { amount: 0, changePercent: 0 },
  monthSales: { amount: 0, target: 0 },
  inventoryTotal: 0,
  receivableAmount: 0,
  pendingOrders: 0,
  salesTrend: [],
  categoryDistribution: [],
  topProducts: [],
  topSellers: [],
  alerts: [],
  recentActivities: [],
};

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardOverview>(EMPTY_DATA);

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await getDashboardOverview();
      setData(result ?? EMPTY_DATA);
    } catch {
      message.error('加载仪表盘数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>工作台</h2>
        <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading}>
          刷新
        </Button>
      </div>
      <Spin spinning={loading}>
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <KpiCards data={data} />
          </Col>
          <Col xs={24} lg={16}>
            <SalesTrend data={data.salesTrend} />
          </Col>
          <Col xs={24} lg={8}>
            <CategoryPie data={data.categoryDistribution} />
          </Col>
          <Col xs={24} lg={12}>
            <TopRanking topProducts={data.topProducts} topSellers={data.topSellers} />
          </Col>
          <Col xs={24} lg={12}>
            <Row gutter={[16, 16]}>
              <Col span={24}>
                <AlertList data={data.alerts} />
              </Col>
              <Col span={24}>
                <RecentActivity data={data.recentActivities} />
              </Col>
            </Row>
          </Col>
        </Row>
      </Spin>
    </div>
  );
}
