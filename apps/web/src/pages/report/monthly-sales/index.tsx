import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, Select, Statistic } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { reportService } from '@/services/report.service';
import type { MonthlySalesItem, MonthlySalesSummary } from '@/services/report.service';

const currentYear = dayjs().year();
const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

export default function MonthlySalesPage() {
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<MonthlySalesItem[]>([]);
  const [summary, setSummary] = useState<MonthlySalesSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [year]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportService.getMonthlySales({ year });
      const items: MonthlySalesItem[] = res.data?.items || res.data || [];
      setData(items);
      setSummary(res.data?.summary || null);
    } finally {
      setLoading(false);
    }
  };

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    grid: {
      left: '3%',
      right: '8%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.month),
      axisLabel: { fontSize: 11 },
    },
    yAxis: [
      {
        type: 'value',
        name: '销售额',
        axisLabel: {
          fontSize: 11,
          formatter: (val: number) => val >= 10000 ? `${(val / 10000).toFixed(0)}万` : val.toString(),
        },
      },
      {
        type: 'value',
        name: '同比增长率',
        min: -100,
        max: 100,
        axisLabel: {
          fontSize: 11,
          formatter: (val: number) => `${val}%`,
        },
      },
    ],
    series: [
      {
        name: '销售额',
        type: 'bar',
        data: data.map(d => d.salesAmount),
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
      },
      {
        name: '同比增长率',
        type: 'line',
        yAxisIndex: 1,
        data: data.map(d => d.yoyGrowth),
        smooth: true,
        lineStyle: { width: 2, color: '#f5222d' },
        symbol: 'diamond',
        symbolSize: 8,
        itemStyle: { color: '#f5222d' },
        label: {
          show: true,
          formatter: (p: any) => `${p.value}%`,
          fontSize: 10,
        },
      },
    ],
    legend: {
      data: ['销售额', '同比增长率'],
      top: 0,
    },
  };

  return (
    <PageContainer>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col>
            <span style={{ marginRight: 8, fontWeight: 500 }}>年份:</span>
            <Select
              value={year}
              onChange={setYear}
              options={years.map(y => ({ label: `${y}年`, value: y }))}
              style={{ width: 120 }}
            />
          </Col>
        </Row>
      </Card>
      {summary && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="年累计销售额"
                value={summary.annualTotal}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="同比增长率"
                value={summary.yoyGrowth}
                suffix="%"
                valueStyle={{ color: summary.yoyGrowth >= 0 ? '#52c41a' : '#ff4d4f' }}
                prefix={summary.yoyGrowth >= 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="月均销售额"
                value={summary.monthlyAvg}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="总订单数" value={summary.totalOrders} />
            </Card>
          </Col>
        </Row>
      )}
      <ProCard>
        <ReactEChartsCore option={option} style={{ height: 400 }} showLoading={loading} />
      </ProCard>
    </PageContainer>
  );
}
