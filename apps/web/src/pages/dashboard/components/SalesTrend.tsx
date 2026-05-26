import { Card } from 'antd';
import ReactEChartsCore from 'echarts-for-react';
import type { DashboardOverview } from '@/services/dashboard.service';

interface SalesTrendProps {
  data: DashboardOverview['salesTrend'];
}

export default function SalesTrend({ data }: SalesTrendProps) {
  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.date.slice(5)),
      axisLabel: { fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        fontSize: 11,
        formatter: (val: number) => val >= 10000 ? `${(val / 10000).toFixed(1)}万` : val.toString(),
      },
    },
    series: [
      {
        type: 'bar',
        data: data.map(d => d.amount),
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#1890ff' },
              { offset: 1, color: '#69c0ff' },
            ],
          },
          borderRadius: [3, 3, 0, 0],
        },
        emphasis: {
          itemStyle: { color: '#096dd9' },
        },
      },
      {
        type: 'line',
        data: data.map(d => d.amount),
        smooth: true,
        lineStyle: { width: 2, color: '#1890ff' },
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#1890ff' },
        label: { show: false },
      },
    ],
  };

  return (
    <Card title="近30日销售趋势" size="small">
      <ReactEChartsCore option={option} style={{ height: 280 }} />
    </Card>
  );
}
