import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, DatePicker, Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { reportService } from '@/services/report.service';
import type { SalesCategoryItem } from '@/services/report.service';

const { RangePicker } = DatePicker;

const COLORS = ['#1890ff', '#52c41a', '#fa8c16', '#722ed1', '#eb2f96', '#13c2c2', '#fadb14', '#fa541c', '#2f54eb', '#a0d911'];

export default function SalesCategoryPage() {
  const [data, setData] = useState<SalesCategoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Record<string, any>>({});

  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportService.getSalesCategory(filters);
      setData(res.data?.items || res.data || []);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    try {
      const res = await reportService.export('sales-category', { ...filters, format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `销售分类_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    }
  };

  const pieOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: ¥{c} ({d}%)',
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
          name: d.category,
          value: d.salesAmount,
          itemStyle: { color: COLORS[i % COLORS.length] },
        })),
      },
    ],
  };

  const barOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const p = params[0];
        const item = data[p.dataIndex];
        return `${p.name}<br/>销售额: ¥${p.value.toLocaleString()}<br/>占比: ${(item.proportion * 100).toFixed(1)}%<br/>同比增长: ${item.growth >= 0 ? '+' : ''}${item.growth}%`;
      },
    },
    grid: {
      left: '3%',
      right: '8%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.category),
      axisLabel: { fontSize: 11, rotate: data.length > 6 ? 30 : 0 },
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
        type: 'bar',
        data: data.map((d, i) => ({
          value: d.salesAmount,
          itemStyle: { color: COLORS[i % COLORS.length] },
        })),
        barMaxWidth: 40,
        label: {
          show: true,
          position: 'top',
          formatter: (p: any) => {
            const item = data[p.dataIndex];
            return item ? `${(item.proportion * 100).toFixed(1)}%` : '';
          },
          fontSize: 10,
        },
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
      <Row gutter={[16, 16]}>
        <Col span={10}>
          <ProCard title="分类占比">
            <ReactEChartsCore option={pieOption} style={{ height: 350 }} showLoading={loading} />
          </ProCard>
        </Col>
        <Col span={14}>
          <ProCard title="分类销售额">
            <ReactEChartsCore option={barOption} style={{ height: 350 }} showLoading={loading} />
          </ProCard>
        </Col>
      </Row>
    </PageContainer>
  );
}
