import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, Statistic, Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { reportService } from '@/services/report.service';
import type { StockSummaryItem, StockSummaryTotal } from '@/services/report.service';

export default function StockSummaryPage() {
  const [data, setData] = useState<StockSummaryItem[]>([]);
  const [total, setTotal] = useState<StockSummaryTotal | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportService.getStockSummary();
      const items: StockSummaryItem[] = res.data?.items || res.data || [];
      setData(items);
      setTotal(res.data?.total || null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    try {
      const res = await reportService.export('stock-summary', { format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `库存汇总_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    }
  };

  const warehouses = [...new Set(data.map(d => d.warehouse))];
  const categories = [...new Set(data.map(d => d.category))];

  const heatmapData = data.map(d => {
    const x = warehouses.indexOf(d.warehouse);
    const y = categories.indexOf(d.category);
    return [x, y, d.totalAmount || 0];
  });

  const maxAmount = Math.max(...data.map(d => d.totalAmount), 1);

  const option = {
    tooltip: {
      position: 'top',
      formatter: (params: any) => {
        const warehouse = warehouses[params.value[0]];
        const category = categories[params.value[1]];
        const item = data.find(d => d.warehouse === warehouse && d.category === category);
        return `${warehouse} - ${category}<br/>库存金额: ¥${item?.totalAmount?.toLocaleString() || 0}<br/>库存数量: ${item?.totalQty || 0}`;
      },
    },
    grid: {
      left: '10%',
      right: '4%',
      bottom: '10%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: warehouses,
      splitArea: { show: true },
      axisLabel: { fontSize: 11, rotate: warehouses.length > 6 ? 30 : 0 },
    },
    yAxis: {
      type: 'category',
      data: categories,
      splitArea: { show: true },
      axisLabel: { fontSize: 11 },
    },
    visualMap: {
      min: 0,
      max: maxAmount,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      inRange: {
        color: ['#e6f7ff', '#91d5ff', '#40a9ff', '#1890ff', '#096dd9', '#0050b3'],
      },
      formatter: (val: number) => val >= 10000 ? `${(val / 10000).toFixed(0)}万` : val.toString(),
    },
    series: [
      {
        type: 'heatmap',
        data: heatmapData,
        label: {
          show: true,
          formatter: (p: any) => {
            const val = p.value[2];
            if (val === 0) return '';
            return val >= 10000 ? `${(val / 10000).toFixed(1)}万` : val.toString();
          },
          fontSize: 10,
        },
        emphasis: {
          itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.15)' },
        },
      },
    ],
  };

  return (
    <PageContainer>
      {total && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic title="库存总数量" value={total.totalQty} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="库存总金额"
                value={total.totalAmount}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="品类数" value={total.totalCategories} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="仓库数" value={total.totalWarehouses} />
            </Card>
          </Col>
        </Row>
      )}
      <ProCard title="库存热力图 (分类 × 仓库)" extra={
        <div>
          <Button icon={<DownloadOutlined />} onClick={() => handleExport('excel')} style={{ marginRight: 8 }}>导出 Excel</Button>
          <Button icon={<DownloadOutlined />} onClick={() => handleExport('pdf')}>导出 PDF</Button>
        </div>
      }>
        <ReactEChartsCore option={option} style={{ height: 400 }} showLoading={loading} />
      </ProCard>
    </PageContainer>
  );
}
