import { PageContainer, ProTable, ProCard } from '@ant-design/pro-components';
import { Card, Row, Col, DatePicker, Select, Timeline, Button, Tag, message, Typography } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useState, useRef } from 'react';
import type { ProColumns, ActionType } from '@ant-design/pro-components';
import { reportService } from '@/services/report.service';
import type { FlowRecordItem } from '@/services/report.service';

const { RangePicker } = DatePicker;
const { Text } = Typography;

const columns: ProColumns<FlowRecordItem>[] = [
  { title: '日期', dataIndex: 'date', valueType: 'date', width: 100 },
  { title: '饰品编码', dataIndex: 'code', width: 130 },
  { title: '饰品名称', dataIndex: 'name', width: 120 },
  { title: '操作类型', dataIndex: 'type', width: 100 },
  { title: '操作人', dataIndex: 'operator', width: 90 },
  { title: '来源', dataIndex: 'from', width: 120 },
  { title: '去向', dataIndex: 'to', width: 120 },
  { title: '备注', dataIndex: 'remark', width: 200, ellipsis: true },
];

const typeColors: Record<string, string> = {
  '采购入库': 'blue',
  '销售出库': 'green',
  '借出': 'orange',
  '归还': 'cyan',
  '改款': 'purple',
  '报废': 'red',
  '调拨': 'geekblue',
  '盘点调整': 'gold',
};

export default function FlowRecordsPage() {
  const actionRef = useRef<ActionType>();
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [timelineData, setTimelineData] = useState<FlowRecordItem[]>([]);
  const [exporting, setExporting] = useState(false);

  const loadTimeline = async () => {
    const res = await reportService.getFlowRecords({ ...filters, pageSize: 10 });
    setTimelineData(res.data?.items || res.data || []);
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExporting(true);
    try {
      const res = await reportService.export('flow-records', { ...filters, format });
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `流转记录_${Date.now()}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success(`导出${format === 'excel' ? 'Excel' : 'PDF'}成功`);
    } catch {
      message.error('导出失败');
    } finally {
      setExporting(false);
    }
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
            <Select
              placeholder="操作类型"
              allowClear
              style={{ width: 140 }}
              onChange={(val) => setFilters(prev => ({ ...prev, type: val }))}
            >
              {Object.keys(typeColors).map(t => (
                <Select.Option key={t} value={t}>{t}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={() => handleExport('excel')}
              loading={exporting}
            >
              导出 Excel
            </Button>
          </Col>
          <Col>
            <Button
              icon={<DownloadOutlined />}
              onClick={() => handleExport('pdf')}
              loading={exporting}
            >
              导出 PDF
            </Button>
          </Col>
        </Row>
      </Card>
      <Row gutter={[16, 16]}>
        <Col span={8}>
          <ProCard title="最近流转动态" onClick={loadTimeline}>
            <Timeline
              items={timelineData.slice(0, 8).map(d => ({
                color: typeColors[d.type] || 'gray',
                children: (
                  <div>
                    <div>
                      <Text strong>{d.name}</Text>
                      <Tag color={typeColors[d.type] || 'default'} style={{ marginLeft: 8 }}>
                        {d.type}
                      </Tag>
                    </div>
                    <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
                      {d.from} → {d.to}
                    </div>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>
                      {d.operator} · {d.date}
                    </div>
                  </div>
                ),
              }))}
            />
          </ProCard>
        </Col>
        <Col span={16}>
          <ProCard>
            <ProTable<FlowRecordItem>
              actionRef={actionRef}
              columns={columns}
              request={async (params) => {
                const res = await reportService.getFlowRecords({ ...filters, ...params });
                return { data: res.data?.items || res.data || [], success: true, total: res.data?.total || 0 };
              }}
              rowKey="id"
              search={false}
              pagination={{ pageSize: 20, showSizeChanger: true }}
              scroll={{ x: 1100 }}
              toolBarRender={() => []}
            />
          </ProCard>
        </Col>
      </Row>
    </PageContainer>
  );
}
