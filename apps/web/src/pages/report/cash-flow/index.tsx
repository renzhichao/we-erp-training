import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, DatePicker, Statistic, Button, message } from 'antd';
import { DownloadOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { reportService } from '@/services/report.service';
import type { CashFlowItem, CashFlowSummary } from '@/services/report.service';

const { RangePicker } = DatePicker;

export default function CashFlowPage() {
  const [data, setData] = useState<CashFlowItem[]>([]);
  const [summary, setSummary] = useState<CashFlowSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, any>>({});

  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportService.getCashFlow(filters);
      const items: CashFlowItem[] = res.data?.items || res.data || [];
      setData(items);
      setSummary(res.data?.summary || null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    try {
      const res = await reportService.export('cash-flow', { ...filters, format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `现金流量_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    }
  };

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    legend: {
      data: ['收入', '支出', '净流量'],
      top: 0,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.date),
      axisLabel: { fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        fontSize: 11,
        formatter: (val: number) => val >= 10000 ? `${(val / 10000).toFixed(0)}万` : val.toString(),
      },
    },
    series: [
      {
        name: '收入',
        type: 'line',
        data: data.map(d => d.income),
        smooth: true,
        lineStyle: { width: 2, color: '#52c41a' },
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#52c41a' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(82,196,26,0.25)' },
              { offset: 1, color: 'rgba(82,196,26,0.02)' },
            ],
          },
        },
      },
      {
        name: '支出',
        type: 'line',
        data: data.map(d => d.expense),
        smooth: true,
        lineStyle: { width: 2, color: '#ff4d4f' },
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#ff4d4f' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(255,77,79,0.25)' },
              { offset: 1, color: 'rgba(255,77,79,0.02)' },
            ],
          },
        },
      },
      {
        name: '净流量',
        type: 'line',
        data: data.map(d => d.netFlow),
        smooth: true,
        lineStyle: { width: 2, color: '#1890ff', type: 'dashed' },
        symbol: 'diamond',
        symbolSize: 6,
        itemStyle: { color: '#1890ff' },
      },
    ],
  };

  return (
    <PageContainer>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          <Col>
            <RangePicker
              onChange={(dates) => setFilters(prev => ({
                ...prev,
                startDate: dates?.[0]?.format('YYYY-MM-DD'),
                endDate: dates?.[1]?.format('YYYY-MM-DD'),
              }))}
            />
          </Col>
          <Col>
            <Button icon={<DownloadOutlined />} onClick={() => handleExport('excel')}>导出 Excel</Button>
          </Col>
          <Col>
            <Button icon={<DownloadOutlined />} onClick={() => handleExport('pdf')}>导出 PDF</Button>
          </Col>
        </Row>
      </Card>
      {summary && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={8}>
            <Card>
              <Statistic
                title="总收入"
                value={summary.totalIncome}
                prefix={<><ArrowUpOutlined /> ¥</>}
                precision={2}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="总支出"
                value={summary.totalExpense}
                prefix={<><ArrowDownOutlined /> ¥</>}
                precision={2}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="净流量"
                value={summary.totalNetFlow}
                prefix="¥"
                precision={2}
                valueStyle={{ color: summary.totalNetFlow >= 0 ? '#1890ff' : '#ff4d4f' }}
              />
            </Card>
          </Col>
        </Row>
      )}
      <ProCard title="现金流趋势">
        <ReactEChartsCore option={option} style={{ height: 400 }} showLoading={loading} />
      </ProCard>
    </PageContainer>
  );
}
