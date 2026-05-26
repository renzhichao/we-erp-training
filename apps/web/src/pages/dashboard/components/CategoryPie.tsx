import { Card } from 'antd';
import ReactEChartsCore from 'echarts-for-react';
import type { DashboardOverview } from '@/services/dashboard.service';

interface CategoryPieProps {
  data: DashboardOverview['categoryDistribution'];
}

const COLORS = ['#1890ff', '#52c41a', '#fa8c16', '#722ed1', '#eb2f96', '#13c2c2', '#fadb14', '#fa541c'];

export default function CategoryPie({ data }: CategoryPieProps) {
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
    },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: true,
          formatter: '{b}\n{d}%',
          fontSize: 11,
        },
        labelLine: { show: true },
        data: data.map((d, i) => ({
          ...d,
          itemStyle: { color: COLORS[i % COLORS.length] },
        })),
      },
    ],
  };

  return (
    <Card title="品类分布" size="small">
      <ReactEChartsCore option={option} style={{ height: 280 }} />
    </Card>
  );
}
