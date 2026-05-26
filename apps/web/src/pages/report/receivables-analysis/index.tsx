import { PageContainer, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, Statistic, Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { reportService } from '@/services/report.service';
import type { ReceivablesAnalysisItem, ReceivablesSummary } from '@/services/report.service';

const BAR_COLORS = ['#52c41a', '#faad14', '#ff4d4f'];

export default function ReceivablesAnalysisPage() {
  const [data, setData] = useState<ReceivablesAnalysisItem[]>([]);
  const [summary, setSummary] = useState<ReceivablesSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await reportService.getReceivablesAnalysis();
      const items: ReceivablesAnalysisItem[] = res.data?.items || res.data || [];
      setData(items);
      setSummary(res.data?.summary || null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    try {
      const res = await reportService.export('receivables-analysis', { format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `应收分析_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    }
  };

  const top10 = data.slice(0, 10);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        let html = `<strong>${params[0].name}</strong><br/>`;
        const labels = ['30天内', '30-60天', '60天以上'];
        params.forEach((p: any, i: number) => {
          html += `${labels[i]}: ¥${p.value.toLocaleString()}<br/>`;
        });
        html += `合计: ¥${data.find(d => d.customer === params[0].name)?.total?.toLocaleString() || 0}`;
        return html;
      },
    },
    legend: {
      data: ['30天内', '30-60天', '60天以上'],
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
      data: top10.map(d => d.customer),
      axisLabel: { fontSize: 11, rotate: top10.length > 5 ? 30 : 0 },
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
        name: '30天内',
        type: 'bar',
        stack: 'total',
        data: top10.map(d => d.within30),
        itemStyle: { color: BAR_COLORS[0] },
      },
      {
        name: '30-60天',
        type: 'bar',
        stack: 'total',
        data: top10.map(d => d.between30And60),
        itemStyle: { color: BAR_COLORS[1] },
      },
      {
        name: '60天以上',
        type: 'bar',
        stack: 'total',
        data: top10.map(d => d.over60),
        itemStyle: { color: BAR_COLORS[2] },
      },
    ],
  };

  return (
    <PageContainer>
      {summary && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="应收账款总额"
                value={summary.totalReceivable}
                prefix="¥"
                precision={2}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="30天内"
                value={summary.totalWithin30}
                prefix="¥"
                precision={2}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="30-60天"
                value={summary.totalBetween30And60}
                prefix="¥"
                precision={2}
                valueStyle={{ color: '#faad14' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="60天以上"
                value={summary.totalOver60}
                prefix="¥"
                precision={2}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
        </Row>
      )}
      <ProCard
        title="客户账龄分析（Top 10）"
        extra={
          <div>
            <Button icon={<DownloadOutlined />} onClick={() => handleExport('excel')} style={{ marginRight: 8 }}>导出 Excel</Button>
            <Button icon={<DownloadOutlined />} onClick={() => handleExport('pdf')}>导出 PDF</Button>
          </div>
        }
      >
        <ReactEChartsCore option={option} style={{ height: 400 }} showLoading={loading} />
      </ProCard>
    </PageContainer>
  );
}
